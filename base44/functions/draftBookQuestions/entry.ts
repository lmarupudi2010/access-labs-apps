import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import {
  QUIZ_RESPONSE_SCHEMA,
  buildQuizPrompt,
  chooseQuizQuestions,
  cleanText,
  hasLetsTalk,
  letsTalkSourceOf,
  validQuestion,
} from '../../shared/letsTalkQuiz.js';

// Drafts a book's Let's Talk quiz: 3-5 questions written from its Let's Talk
// content (the "Talk about this story" prompts, thinking questions, what we
// learn and the parents' note) and checked against its own page text, with at
// least one recall, one inference and one feeling question. Everything it writes
// is a draft, so nothing reaches a child until an admin reads it on
// Admin > Book Questions and approves it. Admins only.

const MAX_PAGES = 200;
const MAX_TEXT_CHARS = 12000;
const DEFAULT_BATCH = 5;
const MAX_BATCH = 20;

const asRows = (result) => (Array.isArray(result) ? result : result?.items || []);

async function draftForBook(base44, book) {
  const pages = asRows(
    await base44.asServiceRole.entities.BookPage.filter({ bookId: book.id }, 'pageNumber', MAX_PAGES)
  );
  const storyText = pages
    .map((page) => cleanText(page.pageText || page.readerHtml || ''))
    .filter(Boolean)
    .join('\n')
    .slice(0, MAX_TEXT_CHARS);
  // The answers have to come from the story itself, so a book with no page text
  // is left for later even when it has Let's Talk prompts.
  if (storyText.length < 60) {
    return { skipped: 'No page text to read yet' };
  }

  const source = letsTalkSourceOf(book);
  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt: buildQuizPrompt(book, source, storyText),
    response_json_schema: QUIZ_RESPONSE_SCHEMA,
  });

  const chosen = chooseQuizQuestions(
    (result?.questions || []).map((question) => validQuestion(question, source))
  );
  if (chosen.length === 0) {
    return { skipped: 'The draft did not come back complete' };
  }

  // Only drafts are replaced — an approved question is never touched.
  const existing = asRows(
    await base44.asServiceRole.entities.BookQuestion.filter({ book_id: book.id }, 'order', 20)
  );
  await Promise.all(
    existing
      .filter((question) => question.status !== 'approved')
      .map((question) => base44.asServiceRole.entities.BookQuestion.delete(question.id))
  );

  await base44.asServiceRole.entities.BookQuestion.bulkCreate(
    chosen.map((question, index) => ({
      ...question,
      book_id: book.id,
      order: index + 1,
      status: 'draft',
    }))
  );

  return { created: chosen.length, fromLetsTalk: hasLetsTalk(source) };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const bookId = String(body.bookId || '');
    const batch = Math.min(Math.max(Number(body.limit) || DEFAULT_BATCH, 1), MAX_BATCH);

    let targets = [];
    if (bookId) {
      const book = await base44.asServiceRole.entities.Book.get(bookId).catch((error) =>
        error.status === 404 ? null : Promise.reject(error)
      );
      if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });
      const existing = asRows(
        await base44.asServiceRole.entities.BookQuestion.filter({ book_id: book.id }, 'order', 20)
      );
      if (existing.some((question) => question.status === 'approved')) {
        return Response.json(
          { error: 'This book already has approved questions. Remove them first to draft again.' },
          { status: 409 }
        );
      }
      targets = [book];
    } else {
      const books = asRows(
        await base44.asServiceRole.entities.Book.filter({ isPublished: true }, 'title', 500)
      );
      const drafted = asRows(
        await base44.asServiceRole.entities.BookQuestion.filter({}, 'book_id', 2000)
      );
      const busy = new Set(drafted.map((question) => question.book_id));
      // Books with Let's Talk content are drafted first: their quizzes follow the
      // prompts a grown-up already reads with the child.
      targets = books
        .filter((book) => !busy.has(book.id))
        .sort((a, b) => Number(hasLetsTalk(letsTalkSourceOf(b))) - Number(hasLetsTalk(letsTalkSourceOf(a))))
        .slice(0, batch);
    }

    if (targets.length === 0) {
      return Response.json({ drafted: 0, skipped: [], remaining: 0 });
    }

    const results = [];
    for (const book of targets) {
      try {
        const outcome = await draftForBook(base44, book);
        results.push({ bookId: book.id, title: book.title, ...outcome });
      } catch (error) {
        console.error('draftBookQuestions: book failed', book.id, error);
        results.push({ bookId: book.id, title: book.title, skipped: 'The drafting call failed' });
      }
    }

    const published = asRows(
      await base44.asServiceRole.entities.Book.filter({ isPublished: true }, 'title', 500)
    );
    const withQuestions = asRows(
      await base44.asServiceRole.entities.BookQuestion.filter({}, 'book_id', 2000)
    );
    const covered = new Set(withQuestions.map((question) => question.book_id));

    return Response.json({
      drafted: results.filter((row) => row.created).length,
      fromLetsTalk: results.filter((row) => row.created && row.fromLetsTalk).length,
      skipped: results.filter((row) => row.skipped),
      remaining: published.filter((book) => !covered.has(book.id)).length,
    });
  } catch (error) {
    console.error('draftBookQuestions failed', error);
    return Response.json({ error: 'Could not draft questions.' }, { status: 500 });
  }
}
