import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isCurrentPlan, loadCurrentPlanNames } from '../../shared/currentPlans.js';
import { isLiveMembershipRow } from '../../shared/membershipLifecycle.js';

// "Up next" for one child profile: the three books the catalogue says to read
// next. Chosen from real records only — the child's reading level, age band,
// themes of the books they finished or answered a check for, whether the next
// book in a series they started comes next, and what they have not read yet.
// Books the parent has not unlocked are left out unless a plan covers them.
// A parent's pin lifts a book to the front; a hidden book never appears.

const BOOK_LIMIT = 500;
const toRows = (page) => (Array.isArray(page) ? page : (page && page.items) || []);

function bandRange(band) {
  const m = String(band || '').match(/(\d+)\s*[-\u2013]\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

function bookAgeRange(book) {
  const min = Number(book.age_min);
  const max = Number(book.age_max);
  if (Number.isFinite(min) && Number.isFinite(max) && max > 0) return [min, max];
  const m = String(book.ageRange || '').match(/(\d+)\s*[-\u2013]\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

// How well a book suits the profile's age band: a range that sits wholly inside
// the band beats one that only clips its edge, and a miss scores below zero.
function ageScore(book, band) {
  const want = bandRange(band);
  const have = bookAgeRange(book);
  if (!want || !have) return 0;
  if (have[0] > want[1] || have[1] < want[0]) return -30;
  return have[0] >= want[0] && have[1] <= want[1] ? 36 : 20;
}

function levelOf(book) {
  const n = Number(book.reading_level);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// What this parent may open right now: a plan that covers the catalogue, or the
// books bought individually. Read with the service role because a purchase made
// before signing in is invisible through the buyer's own row-level security.
async function accessFor(base44, user) {
  const svc = base44.asServiceRole.entities;
  if (user.role === 'admin') return { all: true, ids: new Set() };

  const email = String(user.email || '').toLowerCase();
  const [club, subs, entitlements, legacy, purchases, plans] = await Promise.all([
    svc.ClubMember.filter({ user_email: user.email, status: 'active' }).catch(() => []),
    svc.UserSubscription.filter({ userId: user.id, status: 'active' }).catch(() => []),
    svc.BookEntitlement.filter({ userId: user.id, status: 'active' }).catch(() => []),
    svc.BookPurchase.filter({ user_email: user.email, status: 'active' }).catch(() => []),
    svc.Base44Purchase.filter({ status: 'paid' }, { limit: 200 }).catch(() => []),
    loadCurrentPlanNames(base44.asServiceRole),
  ]);

  const ids = new Set();
  let all = toRows(club).some((c) => isLiveMembershipRow(c) && isCurrentPlan(c.plan, plans));
  const now = Date.now();
  if (toRows(subs).some((s) => (!s.currentPeriodEnd || new Date(s.currentPeriodEnd).getTime() >= now) && isCurrentPlan(s.planName, plans))) all = true;
  toRows(entitlements).forEach((e) => {
    if (!e.accessExpiration || new Date(e.accessExpiration).getTime() >= now) ids.add(e.bookId);
  });
  toRows(legacy).forEach((p) => { if (p.book_id) ids.add(p.book_id); });
  toRows(purchases).forEach((p) => {
    const productId = String(p.productId || '');
    if (!productId.startsWith('book:')) return;
    const owns = p.appUserId === user.id || (!!email && String(p.buyerEmail || '').toLowerCase() === email);
    if (owns) ids.add(productId.slice(5));
  });
  return { all, ids };
}

function unlocked(book, access) {
  if (book.isFree) return true;
  if (access.ids.has(book.id)) return true;
  if (!access.all) return false;
  return book.subscriptionEligible !== false;
}

async function buildPath(base44, user, profile) {
  const svc = base44.asServiceRole.entities;
  const [bookPage, finishedPage, progressPage, quizPage, seriesPage] = await Promise.all([
    svc.Book.filter({ isPublished: true }, { limit: BOOK_LIMIT }),
    svc.FinishedBook.filter({ profileId: profile.id }, { limit: 500 }),
    svc.ReadingProgress.filter({ profileId: profile.id }, { limit: 500 }),
    svc.QuizResult.filter({ child_profile_id: profile.id }, { limit: 30 }),
    svc.Series.list('-created_date', 100).catch(() => []),
  ]);

  const books = toRows(bookPage).filter((b) => b.readAlongEnabled !== false);
  const byId = new Map(books.map((b) => [b.id, b]));
  const finished = toRows(finishedPage);
  const started = toRows(progressPage);
  const seriesList = toRows(seriesPage);
  const quizzes = toRows(quizPage).sort(
    (a, b) =>
      new Date(b.completed_at || b.completedDate || b.created_date || 0) -
      new Date(a.completed_at || a.completedDate || a.created_date || 0)
  );

  const pinned = new Set(profile.upNextPinned || []);
  const hidden = new Set(profile.upNextHidden || []);
  const finishedIds = new Set(finished.map((f) => f.bookId).filter(Boolean));
  const startedIds = new Set(started.map((p) => p.bookId).filter(Boolean));
  const quizBookIds = new Set(quizzes.map((q) => q.bookId).filter(Boolean));

  const level = Number(profile.reading_level) > 0 ? Number(profile.reading_level) : null;

  // Themes this child has actually spent time with: books finished, and books
  // they answered the end-of-story check for.
  const themeHistory = new Set();
  [...new Set([...finishedIds, ...quizBookIds])].forEach((id) => {
    const book = byId.get(id);
    if (book) (book.theme_tags || []).forEach((t) => themeHistory.add(t));
  });

  // Series continuity: the highest book number this child has finished in each
  // series they started, so only the true next title is promoted.
  const seriesNames = new Map();
  seriesList.forEach((s) => {
    if (s.name) seriesNames.set(s.id, s.name);
    if (s.name && s.slug) seriesNames.set(s.slug, s.name);
  });
  const reached = new Map();
  finished.forEach((f) => {
    const book = byId.get(f.bookId);
    if (!book || !book.series) return;
    reached.set(book.series, Math.max(reached.get(book.series) || 0, Number(book.series_number) || 0));
  });

  const access = await accessFor(base44, user);
  const candidates = books.filter(
    (b) => unlocked(b, access) && !finishedIds.has(b.id) && !startedIds.has(b.id) && !hidden.has(b.id)
  );

  const nextNumber = new Map();
  candidates.forEach((b) => {
    if (!b.series) return;
    const base = reached.get(b.series);
    if (base === undefined) return;
    const n = Number(b.series_number);
    if (!Number.isFinite(n) || n <= base) return;
    const current = nextNumber.get(b.series);
    if (current === undefined || n < current) nextNumber.set(b.series, n);
  });
  const isSeriesNext = (book) =>
    !!book.series && nextNumber.get(book.series) === Number(book.series_number);

  // The last two end-of-story checks (three questions each): all right twice
  // earns one book a level up, mostly missed twice keeps the same level.
  const trend = quizzes.filter((q) => Number(q.totalQuestions) === 3).slice(0, 2);
  const challengeAllowed = trend.length === 2 && trend.every((q) => Number(q.score) === 3);
  const steadyOnly = trend.length === 2 && trend.every((q) => Number(q.score) <= 1);

  const score = (book) => {
    let s = 0;
    const bookLevel = levelOf(book);
    if (level && bookLevel) {
      const delta = bookLevel - level;
      if (delta === 0) s += 45;
      else if (delta === 1) s += 34;
      else if (delta === -1) s += 24;
      else if (Math.abs(delta) === 2) s += 4;
      else s -= 45;
    }
    if (profile.ageBand) s += ageScore(book, profile.ageBand);
    const overlap = (book.theme_tags || []).filter((t) => themeHistory.has(t)).length;
    s += Math.min(overlap, 3) * 9;
    if (isSeriesNext(book)) s += 200;
    if (pinned.has(book.id)) s += 1000;
    if (steadyOnly && level && bookLevel && bookLevel > level) s -= 30;
    return s;
  };

  const ranked = candidates
    .map((book) => ({ book, score: score(book) }))
    .sort((a, b) => b.score - a.score || String(a.book.title).localeCompare(String(b.book.title)));

  const picks = [];
  const take = (item) => {
    if (!item) return;
    if (picks.some((p) => p.book.id === item.book.id)) return;
    picks.push(item);
  };

  if (challengeAllowed && level) {
    // A pinned book or the next book in a series a child started is never held
    // back for the challenge slot.
    for (const item of ranked) {
      if (picks.length >= 2) break;
      if (pinned.has(item.book.id) || isSeriesNext(item.book) || levelOf(item.book) !== level + 1) take(item);
    }
    const challenge = ranked.find(
      (i) =>
        levelOf(i.book) === level + 1 &&
        !pinned.has(i.book.id) &&
        !isSeriesNext(i.book) &&
        !picks.some((p) => p.book.id === i.book.id)
    );
    if (challenge) {
      challenge.challenge = true;
      take(challenge);
    }
  }
  for (const item of ranked) {
    if (picks.length >= 3) break;
    take(item);
  }

  const result = picks.slice(0, 3).map(({ book, challenge }) => {
    let label = '';
    if (challenge) label = 'A little challenge';
    else if (pinned.has(book.id)) label = 'Picked by your parent';
    else if (isSeriesNext(book)) label = `Next in ${seriesNames.get(book.series) || 'this series'}`;
    return {
      id: book.id,
      title: book.title,
      slug: book.slug || null,
      coverImageUrl: book.coverImageUrl || null,
      ageRange: book.ageRange || null,
      reading_level: levelOf(book),
      theme_tags: book.theme_tags || [],
      category: book.category || null,
      label,
      challenge: !!challenge,
      pinned: pinned.has(book.id),
    };
  });

  return {
    profile: {
      id: profile.id,
      nickname: profile.nickname,
      readingLevel: level,
      ageBand: profile.ageBand || null,
    },
    picks: result,
    pinnedIds: [...pinned],
    hiddenIds: [...hidden],
    hiddenBooks: [...hidden]
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((b) => ({ id: b.id, title: b.title })),
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'get');
    const profileId = String(body.profileId || '');
    if (!profileId) return Response.json({ error: 'profileId is required' }, { status: 400 });

    const svc = base44.asServiceRole.entities;
    const profile = await svc.ReaderProfile.get(profileId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!profile || (profile.parentUserId !== user.id && user.role !== 'admin')) {
      return Response.json({ error: 'Profile not found' }, { status: 404 });
    }

    if (action === 'pin' || action === 'hide' || action === 'show') {
      const bookId = String(body.bookId || '');
      if (!bookId) return Response.json({ error: 'bookId is required' }, { status: 400 });
      const pinned = new Set(profile.upNextPinned || []);
      const hidden = new Set(profile.upNextHidden || []);
      if (action === 'pin') {
        if (pinned.has(bookId)) pinned.delete(bookId);
        else pinned.add(bookId);
      }
      if (action === 'hide') {
        hidden.add(bookId);
        pinned.delete(bookId);
      }
      if (action === 'show') hidden.delete(bookId);
      const updated = await svc.ReaderProfile.update(profileId, {
        upNextPinned: [...pinned],
        upNextHidden: [...hidden],
      });
      return Response.json(await buildPath(base44, user, updated || profile));
    }

    if (action !== 'get') return Response.json({ error: 'Unknown action' }, { status: 400 });
    return Response.json(await buildPath(base44, user, profile));
  } catch (error) {
    console.log('upNext failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}