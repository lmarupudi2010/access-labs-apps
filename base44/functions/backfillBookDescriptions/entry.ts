import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Writes a parent-facing description for books that have none, using the book's
// own page text as the only source — no outside facts are invented. Admin-only,
// bounded batches, and it never touches a book that already has a description.
//
// Used for the titles whose Drive folder carries no description block, so the
// library reads the same everywhere. Every write is the book's own words,
// summarised: title, age range and the story's own events only.

const MAX_BOOKS = 8;
const MAX_CHARS = 6000;
// A description shorter than this reads as a fragment (or OCR junk) rather than
// a catalogue description, so it is rewritten.
const MIN_DESCRIPTION = 120;

const stripMarkup = (input) =>
  String(input || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&[a-z]+;|&#\d+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only.' }, { status: 403 });

    const body = (await req.json().catch(() => ({}))) || {};
    const bookIds = Array.isArray(body.bookIds)
      ? body.bookIds.filter((id) => typeof id === 'string' && id.trim())
      : [];
    if (!bookIds.length) return Response.json({ error: 'bookIds is required.' }, { status: 400 });
    if (bookIds.length > MAX_BOOKS) {
      return Response.json({ error: `Send at most ${MAX_BOOKS} books per call.` }, { status: 400 });
    }

    const Book = base44.asServiceRole.entities.Book;
    const BookPage = base44.asServiceRole.entities.BookPage;

    const found = await Book.filter({ id: { $in: bookIds } });
    const books = (Array.isArray(found) ? found : found?.items || []).filter(Boolean);
    const rows = [];

    // Four at a time: a Worker holds six connections and each call is an LLM round trip.
    for (let i = 0; i < books.length; i += 4) {
      const slice = books.slice(i, i + 4);
      const settled = await Promise.allSettled(
        slice.map(async (book) => {
          const existing = String(book.description || '').trim();
          const existingLong = String(book.long_description || '').trim();
          // Only a book that already has a full description and its longer
          // version is left alone.
          if (existing.length >= MIN_DESCRIPTION && existingLong) {
            return { title: book.title, skipped: true };
          }
          const pageRows = await BookPage.filter({ bookId: book.id, pageNumber: { $gt: 0 } }, { sort: 'pageNumber', limit: 40 });
          const pages = Array.isArray(pageRows) ? pageRows : pageRows?.items || [];
          let text = pages.map((p) => stripMarkup(p.pageText)).filter(Boolean).join('\n\n');
          if (text.length < 200) text = stripMarkup(book.storyText || '');
          if (text.length < 120) return { title: book.title, error: 'no story text on the record' };
          text = text.slice(0, MAX_CHARS);

          const prompt = [
            'You are writing the short catalogue description a parent reads on a children\'s book page.',
            '',
            `Title: ${book.title}`,
            book.ageRange ? `Reading age: ${book.ageRange}` : '',
            '',
            'The book\'s own words are below. Write the description using only what happens in them: do not invent characters, events or lessons that are not there.',
            '',
            'Rules:',
            '- 2 to 4 sentences, warm and plain, third person.',
            '- Say what the story is about and what a child takes from it.',
            '- No marketing superlatives, no emoji, no headings, no quotation marks around the whole thing.',
            '- Do not start with "This book" or "In this story".',
            '',
            'Story text:',
            text,
          ].filter(Boolean).join('\n');

          const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
            prompt,
            response_json_schema: {
              type: 'object',
              properties: {
                description: { type: 'string', description: 'The 2 to 4 sentence catalogue description.' },
                short_description: { type: 'string', description: 'One short line, at most 12 words.' },
              },
              required: ['description', 'short_description'],
            },
          });

          const description = String((result && result.description) || '').trim();
          const short = String((result && result.short_description) || '').trim();
          if (description.length < 100) return { title: book.title, error: 'model returned no usable description' };

          // The book's own existing description is never overwritten once it is
          // a full one; a fragment is replaced, and the longer version is only
          // written where the record has none.
          const patch = {};
          if (existing.length < MIN_DESCRIPTION) patch.description = description;
          if (!existingLong) patch.long_description = description;
          if (!String(book.short_description || '').trim() && short) patch.short_description = short;
          await Book.update(book.id, patch);
          return { title: book.title, updated: Object.keys(patch) };
        })
      );
      for (const result of settled) {
        if (result.status === 'fulfilled') rows.push(result.value);
        else rows.push({ error: String(result.reason?.message || result.reason).slice(0, 160) });
      }
    }

    return Response.json({ ok: true, rows });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}