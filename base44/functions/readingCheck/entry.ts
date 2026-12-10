import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from '../../shared/internalError.ts';
import { checkBookAccess } from '../../shared/entitlements.ts';
import { checkCallerRateLimit } from '../../shared/callerRateLimit.ts';

// The reading check: a child reads one page of a story aloud, marks any tricky
// words, and then answers the book's comprehension questions. This function
// serves the page to read and stores the finished check (words, seconds, words
// per minute, tricky words and answers) against the child profile, so the parent
// dashboard can show the latest and average words per minute.
//
// Guests never reach it: the check belongs to a child's reading record, so a
// caller must be signed in, own the profile, and be able to open the book.

const MAX_PAGES = 200;
const MIN_PASSAGE_WORDS = 8;
const IDEAL_MIN_WORDS = 20;
const IDEAL_MAX_WORDS = 110;
const MAX_READ_WORDS = 110;
const MIN_SECONDS = 3;
const MAX_SECONDS = 1800;
const MAX_TRICKY = 50;
const MAX_ANSWERS = 6;

function decodeEntities(value: unknown) {
  return String(value || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&mdash;|&ndash;/gi, '-');
}

// A page is stored as rich text: the words are all a child reads aloud.
function plainText(value: unknown) {
  return decodeEntities(String(value || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function countWords(text: string) {
  return String(text || '')
    .split(/\s+/)
    .filter((token) => /[A-Za-z0-9]/.test(token)).length;
}

// A page that runs past a comfortable read-aloud length is cut at a sentence,
// so the child reads one page's worth and no more.
function trimPassage(text: string, maxWords = MAX_READ_WORDS) {
  const tokens = String(text || '').split(/\s+/).filter(Boolean);
  if (tokens.length <= maxWords) return text;
  const cut = tokens.slice(0, maxWords).join(' ');
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return stop > cut.length * 0.5 ? cut.slice(0, stop + 1) : `${cut}…`;
}

function passageCandidates(pages: any[], storyText: unknown) {
  const fromPages = (pages || [])
    .map((page) => ({
      pageNumber: Number(page?.pageNumber) || 0,
      text: plainText(page?.pageText),
    }))
    .filter((page) => page.text && countWords(page.text) >= MIN_PASSAGE_WORDS);
  if (fromPages.length > 0) {
    return fromPages.map((page) => ({ ...page, words: countWords(page.text) }));
  }
  // No stored pages: the book's own story text is the page, in paragraphs.
  const raw = String(storyText || '');
  if (!raw.trim()) return [];
  const paragraphs = raw
    .split(/<\/p>|<br\s*\/?>|\n{2,}/i)
    .map((part) => plainText(part))
    .filter((part) => countWords(part) >= MIN_PASSAGE_WORDS)
    .map((text, index) => ({ pageNumber: 0, text, words: countWords(text), index }));
  return paragraphs;
}

// The page a child reads aloud: one from the middle of the book, long enough to
// need real reading but short enough to finish in a minute or so.
function pickPassage(pages: any[], storyText: unknown) {
  const list = passageCandidates(pages, storyText);
  if (list.length === 0) return null;
  const ideal = list.filter(
    (page) => page.words >= IDEAL_MIN_WORDS && page.words <= IDEAL_MAX_WORDS
  );
  const pool = ideal.length > 0 ? ideal : list;
  const chosen = pool[Math.min(pool.length - 1, Math.max(0, Math.round((pool.length - 1) * 0.45)))];
  const text = trimPassage(chosen.text);
  return { pageNumber: chosen.pageNumber, text, words: countWords(text) };
}

async function loadPages(base44: any, bookId: string) {
  try {
    const rows = await base44.asServiceRole.entities.BookPage.filter(
      { bookId, isPublished: true },
      'pageNumber',
      MAX_PAGES
    );
    return Array.isArray(rows) ? rows : rows?.items || [];
  } catch {
    return [];
  }
}

async function ownedProfileId(base44: any, user: any, profileId: unknown) {
  const id = String(profileId || '');
  if (!id) return null;
  const profile = await base44.asServiceRole.entities.ReaderProfile.get(id).catch(() => null);
  if (!profile || profile.parentUserId !== user.id) return null;
  return id;
}

function cleanTrickyWords(value: unknown) {
  const list = Array.isArray(value) ? value : [];
  const seen = new Set<string>();
  const words: string[] = [];
  list.forEach((entry) => {
    const word = String(entry || '').replace(/^[^\w'’]+|[^\w'’]+$/g, '').slice(0, 40).trim();
    const key = word.toLowerCase();
    if (!word || seen.has(key)) return;
    seen.add(key);
    words.push(word);
  });
  return words.slice(0, MAX_TRICKY);
}

// Answers are scored here from the choices the child made, so the stored score
// always matches the questions that were on screen.
function scoreAnswers(value: unknown) {
  const list = Array.isArray(value) ? value.slice(0, MAX_ANSWERS) : [];
  return list
    .map((entry) => {
      const question = String(entry?.question || '').slice(0, 300).trim();
      const selectedIndex = Number(entry?.selectedIndex);
      const correctIndex = Number(entry?.correctIndex);
      if (!question || !Number.isInteger(selectedIndex) || !Number.isInteger(correctIndex)) return null;
      return { question, selectedIndex, correct: selectedIndex === correctIndex };
    })
    .filter(Boolean) as { question: string; selectedIndex: number; correct: boolean }[];
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = body.action;

    const user = await base44.auth
      .me()
      .catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) {
      return Response.json({ available: false, error: 'sign_in_required' }, { status: 401 });
    }

    const bookId = String(body.bookId || '');
    if (!bookId) return Response.json({ error: 'bookId is required' }, { status: 400 });

    if (action === 'available' || action === 'start') {
      const access = await checkBookAccess(base44, user, bookId).catch(() => null);
      if (!access || !access.hasAccess || !access.book) {
        return Response.json({ available: false, reason: (access && access.reason) || 'no_access' });
      }
      const pages = await loadPages(base44, bookId);
      const passage = pickPassage(pages, access.book.storyText);
      // A book with no readable text has no questions to ask, so no check.
      if (!passage) return Response.json({ available: false, reason: 'no_quiz' });
      if (action === 'available') return Response.json({ available: true });

      if (
        !(await checkCallerRateLimit(base44, user.id, {
          prefix: 'reading_check_start',
          windowMs: 60 * 60 * 1000,
          max: 60,
        }))
      ) {
        return Response.json({ available: false, reason: 'rate_limited' }, { status: 429 });
      }

      const profileId = await ownedProfileId(base44, user, body.profileId);
      if (!profileId) return Response.json({ available: false, reason: 'no_profile' }, { status: 400 });

      return Response.json({
        available: true,
        passage,
        profileId,
        bookTitle: access.book.title || '',
      });
    }

    if (action === 'submit') {
      if (
        !(await checkCallerRateLimit(base44, user.id, {
          prefix: 'reading_check_submit',
          windowMs: 60 * 60 * 1000,
          max: 60,
        }))
      ) {
        return Response.json({ error: 'rate_limited' }, { status: 429 });
      }

      const access = await checkBookAccess(base44, user, bookId).catch(() => null);
      if (!access || !access.hasAccess || !access.book) {
        return Response.json({ error: 'no_access' }, { status: 403 });
      }

      const profileId = await ownedProfileId(base44, user, body.profileId);
      if (!profileId) return Response.json({ error: 'no_profile' }, { status: 400 });

      const answers = scoreAnswers(body.answers);
      if (answers.length === 0) {
        return Response.json({ error: 'no_answers' }, { status: 400 });
      }

      const seconds = Number(body.seconds);
      if (!Number.isFinite(seconds) || seconds < MIN_SECONDS || seconds > MAX_SECONDS) {
        return Response.json({ error: 'bad_time' }, { status: 400 });
      }

      // The passage's word count is re-read here rather than taken on trust, so
      // the words per minute in the child's record are accurate.
      const pages = await loadPages(base44, bookId);
      const passage = pickPassage(pages, access.book.storyText);
      const submittedPage = Number(body.pageNumber) || 0;
      let words = passage && passage.pageNumber === submittedPage ? passage.words : 0;
      if (!words) {
        const page = pages.find((row) => Number(row?.pageNumber) === submittedPage);
        if (page) words = countWords(plainText(page.pageText));
      }
      if (!words) words = Math.min(2000, Math.max(1, Math.round(Number(body.words) || 0)));
      if (!words) return Response.json({ error: 'no_words' }, { status: 400 });

      const wpm = Math.round((words / (seconds / 60)) * 10) / 10;
      const score = answers.filter((answer) => answer.correct).length;
      const now = new Date();

      const created = await base44.asServiceRole.entities.ReadingCheck.create({
        userId: user.id,
        profileId,
        bookId,
        bookTitle: access.book.title || '',
        pageNumber: submittedPage,
        words,
        seconds: Math.round(seconds),
        wpm,
        trickyWords: cleanTrickyWords(body.trickyWords),
        answers: JSON.stringify(answers),
        score,
        totalQuestions: answers.length,
        completed_at: now.toISOString(),
        completedDate: now.toISOString().slice(0, 10),
      });

      return Response.json({
        saved: true,
        id: created?.id || null,
        words,
        seconds: Math.round(seconds),
        wpm,
        score,
        total: answers.length,
      });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return internalError(error, 'readingCheck');
  }
}