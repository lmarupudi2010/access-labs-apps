import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { PROFILE_VALUES, VALUE_BADGE_THRESHOLD } from '../../shared/childProfile.ts';

// Awards a child profile's badges from real records and stores them ONLY on
// ProfileBadge (never on a public page, never shared). Idempotent: the rule set
// is recomputed and a badge is written only when that profile does not already
// hold it, so re-running never duplicates.
//
// Rules
//   first_book            1 finished book
//   books_5/10/25         finished-book count reaches the threshold
//   series_complete       every book of an existing Series record is finished
//   value                 VALUE_BADGE_THRESHOLD finished books carrying that
//                         value, where the value string exists in Book.theme_tags
const MILESTONES = [
  { badgeKey: 'first_book', threshold: 1, label: 'First book' },
  { badgeKey: 'books_5', threshold: 5, label: '5 books' },
  { badgeKey: 'books_10', threshold: 10, label: '10 books' },
  { badgeKey: 'books_25', threshold: 25, label: '25 books' },
];

const titleCase = (value) =>
  String(value)
    .split(/[-\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const profileId = String(body.profileId || '');
    if (!profileId) return Response.json({ error: 'profileId is required' }, { status: 400 });

    const svc = base44.asServiceRole.entities;
    const profile = await svc.ReaderProfile.get(profileId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!profile || (profile.parentUserId !== user.id && user.role !== 'admin')) {
      return Response.json({ error: 'Profile not found' }, { status: 404 });
    }

    const finishedPage = await svc.FinishedBook.filter({ profileId }, { limit: 500 });
    const finished = (finishedPage && finishedPage.items ? finishedPage.items : finishedPage) || [];
    const finishedIds = new Set(finished.map((f) => f.bookId));

    const bookPage = await svc.Book.list('-created_date', 500);
    const books = bookPage && bookPage.items ? bookPage.items : bookPage || [];
    const booksById = new Map(books.map((b) => [b.id, b]));
    const finishedBooks = [...finishedIds].map((id) => booksById.get(id)).filter(Boolean);

    const earned = [];

    for (const m of MILESTONES) {
      if (finishedIds.size >= m.threshold) {
        earned.push({
          badgeKey: m.badgeKey,
          label: m.label,
          value: null,
          criteriaSnapshot: JSON.stringify({ finishedBooks: finishedIds.size, threshold: m.threshold }),
        });
      }
    }

    // A series badge needs every book belonging to that Series record.
    const seriesPage = await svc.Series.list('-created_date', 100);
    const seriesList = seriesPage && seriesPage.items ? seriesPage.items : seriesPage || [];
    for (const series of seriesList) {
      const declared = Array.isArray(series.books) ? series.books.filter(Boolean) : [];
      const members =
        declared.length > 0
          ? declared
          : books
              .filter((b) => b.series === series.id || (series.slug && b.series === series.slug))
              .map((b) => b.id);
      if (members.length === 0) continue;
      if (members.every((id) => finishedIds.has(id))) {
        earned.push({
          badgeKey: 'series_complete',
          label: `${series.name} complete`,
          value: series.slug || series.id,
          criteriaSnapshot: JSON.stringify({ series: series.name, books: members.length }),
        });
      }
    }

    // Value badges: only strings that exist in the catalogue's own theme_tags.
    for (const value of PROFILE_VALUES) {
      const count = finishedBooks.filter((b) => (b.theme_tags || []).includes(value)).length;
      if (count >= VALUE_BADGE_THRESHOLD) {
        earned.push({
          badgeKey: 'value',
          label: titleCase(value),
          value,
          criteriaSnapshot: JSON.stringify({ value, stories: count }),
        });
      }
    }

    const held = await svc.ProfileBadge.filter({ profileId });
    const heldKeys = new Set((held || []).map((b) => `${b.badgeKey}|${b.value || ''}`));

    const created = [];
    for (const badge of earned) {
      const key = `${badge.badgeKey}|${badge.value || ''}`;
      if (heldKeys.has(key)) continue;
      try {
        const record = await svc.ProfileBadge.create({
          profileId,
          badgeKey: badge.badgeKey,
          label: badge.label,
          value: badge.value,
          earnedAt: new Date().toISOString(),
          criteriaSnapshot: badge.criteriaSnapshot,
        });
        created.push(record);
        heldKeys.add(key);
      } catch (error) {
        console.log('profile badge write failed:', badge.badgeKey, error.message);
      }
    }

    const all = await svc.ProfileBadge.filter({ profileId });
    return Response.json({
      ok: true,
      newlyEarned: created,
      badges: (all || []).sort((a, b) => String(a.earnedAt).localeCompare(String(b.earnedAt))),
    });
  } catch (error) {
    console.log('awardProfileBadges failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}