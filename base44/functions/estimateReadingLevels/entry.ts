import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { capLevelForAge, computeMetrics, levelFromAge } from '../../shared/readingLevel.ts';

// Estimates a book's reading level from its own page text, for the admin
// "Estimate levels" action on Admin > Reading levels.
//
// Admin-only: it writes reading_level on Book records, so a caller is checked
// before anything is read or written. The browser sends a bounded batch of book
// ids (the admin page walks the catalogue in batches and shows progress); every
// estimate is saved with level_source = "estimated" so a level an admin has read
// and marked reviewed is never overwritten by a later estimate pass by accident:
// a book already marked "reviewed" is reported back untouched.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') {
      return Response.json({ error: 'Admins only.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const bookIds = Array.isArray(body.bookIds)
      ? body.bookIds.filter((id) => typeof id === 'string' && id.trim())
      : [];
    if (!bookIds.length) {
      return Response.json({ error: 'bookIds is required.' }, { status: 400 });
    }
    if (bookIds.length > 12) {
      return Response.json({ error: 'Send at most 12 books per call.' }, { status: 400 });
    }

    const Book = base44.asServiceRole.entities.Book;
    const BookPage = base44.asServiceRole.entities.BookPage;

    const found = await Book.filter({ id: { $in: bookIds } });
    const books = (Array.isArray(found) ? found : found?.items || []).filter(Boolean);

    const rows = [];

    // Pages per book, a few books at a time (the worker holds 6 connections).
    for (let i = 0; i < books.length; i += 6) {
      const slice = books.slice(i, i + 6);
      const settled = await Promise.allSettled(
        slice.map((book) =>
          BookPage.filter({ bookId: book.id }, { sort: 'pageNumber', limit: 300 })
        )
      );

      for (let j = 0; j < slice.length; j++) {
        const book = slice[j];
        const settledPages = settled[j];
        const page = settledPages.status === 'fulfilled' ? settledPages.value : null;
        const pages = Array.isArray(page) ? page : page?.items || [];
        const pageText = pages.map((p) => p.pageText || '').join('\n');

        if (book.level_source === 'reviewed') {
          rows.push({
            id: book.id,
            title: book.title,
            level: book.reading_level ?? null,
            source: 'reviewed',
            skipped: true,
          });
          continue;
        }

        let metrics = computeMetrics(pageText);
        let source = 'pages';
        if (!metrics) {
          metrics = computeMetrics(book.storyText || '') || computeMetrics(book.description || '');
          source = 'text';
        }

        const patch = {
          level_source: 'estimated',
        };

        if (metrics) {
          // The text gives a level; the book's own age range sets its ceiling.
          patch.reading_level = capLevelForAge(metrics.level, book.age_min, book.age_max);
          patch.word_count = metrics.wordCount;
          patch.avg_sentence_length = metrics.avgSentenceLength;
          patch.unique_word_ratio = metrics.uniqueWordRatio;
        } else {
          // No readable text on the record: the age range is the only signal
          // left. The admin table marks these so they get a human read.
          patch.reading_level = levelFromAge(book.age_min, book.age_max);
          patch.word_count = 0;
          source = 'age';
        }

        await Book.update(book.id, patch);
        rows.push({
          id: book.id,
          title: book.title,
          level: patch.reading_level,
          wordCount: patch.word_count,
          avgSentenceLength: patch.avg_sentence_length ?? null,
          uniqueWordRatio: patch.unique_word_ratio ?? null,
          source,
        });
      }
    }

    return Response.json({ ok: true, rows });
  } catch (error) {
    console.log('estimateReadingLevels failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}