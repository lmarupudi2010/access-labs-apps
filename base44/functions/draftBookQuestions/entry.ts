import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

// Drafts the three end-of-story questions for a book from its own page text:
// one recall, one inference and one about how a character felt. Everything it
// writes is a draft, so nothing reaches a child until an admin reads it on
// Admin > Book Questions and approves it. Admins only.

const MAX_PAGES = 200;
const MAX_TEXT_CHARS = 12000;
const DEFAULT_BATCH = 5;
const MAX_BATCH = 20;
const TYPES = ['recall', 'inference', 'feeling'];

const asRows = (result) => (Array.isArray(result) ? result : result?.items || []);

const PROMPT = `You are writing a gentle comprehension check for a young child who has just finished the picture book below.

Write exactly three questions, in this order:
1. type "recall" - about something that happens in the story (what a character did, found, or where they went).
2. type "inference" - about why something happened, or what a moment means.
3. type "feeling" - about how a character felt, and why.

Rules:
- Only use what the story actually says. Never invent a character, a place or an event.
- Each question is one short, kind sentence a 4-8 year old can understand when it is read aloud.
- Give 3 or 4 answer choices. Each choice is 1-6 words, child-friendly, and plausible.
- Exactly one choice is the best answer; set correct_option to its zero-based index in the choices array.
- The explanation is ONE friendly sentence naming what happens in the story and why that answer fits. Never say "wrong", "incorrect", "no", or grade the child.
- Do not ask about illustrations the text does not describe.

Return JSON only.`;

function cleanText(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function validQuestion(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = TYPES.includes(raw.question_type) ? raw.question_type : null;
  const text = cleanText(raw.question_text).slice(0, 240);
  const options = (Array.isArray(raw.options) ? raw.options : [])
    .map((option) => cleanText(option).slice(0, 120))
    .filter(Boolean);
  const correct = Number(raw.correct_option);
  const explanation = cleanText(raw.explanation).slice(0, 300);
  if (!type || !text || options.length < 3 || options.length > 4) return null;
  if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) return null;
  if (!explanation) return null;
  return {
    question_type: type,
    question_text: text,
    options,
    correct_option: correct,
    explanation,
  };
}

async function draftForBook(base44, book) {
  const pages = asRows(
    await base44.asServiceRole.entities.BookPage.filter({ bookId: book.id }, 'pageNumber', MAX_PAGES)
  );
  const storyText = pages
    .map((page) => cleanText(page.pageText || page.readerHtml || ''))
    .filter(Boolean)
    .join('\n')
    .slice(0, MAX_TEXT_CHARS);
  if (storyText.length < 60) {
    return { skipped: 'No page text to read yet' };
  }

  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt: `${PROMPT}\n\nBook title: ${book.title}\n\nStory text:\n${storyText}`,
    response_json_schema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          minItems: 3,
          maxItems: 3,
          items: {
            type: 'object',
            properties: {
              question_type: { type: 'string', enum: TYPES },
              question_text: { type: 'string' },
              options: {
                type: 'array',
                items: { type: 'string' },
                minItems: 3,
                maxItems: 4,
              },
              correct_option: { type: 'number' },
              explanation: { type: 'string' },
            },
            required: ['question_type', 'question_text', 'options', 'correct_option', 'explanation'],
          },
        },
      },
      required: ['questions'],
    },
  });

  const drafted = (result?.questions || []).map(validQuestion).filter(Boolean);
  const chosen = TYPES.map((type) => drafted.find((question) => question.question_type === type)).filter(Boolean);
  if (chosen.length < 3) {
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

  return { created: 3 };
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
      targets = books.filter((book) => !busy.has(book.id)).slice(0, batch);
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
      skipped: results.filter((row) => row.skipped),
      remaining: published.filter((book) => !covered.has(book.id)).length,
    });
  } catch (error) {
    console.error('draftBookQuestions failed', error);
    return Response.json({ error: 'Could not draft questions.' }, { status: 500 });
  }
}