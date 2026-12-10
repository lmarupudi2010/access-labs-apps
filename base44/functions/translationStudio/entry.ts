import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { languageLabel } from '../../shared/languages.ts';

// The translation studio's only server surface. BookTranslation is admin-only
// at the data layer, so reviewers (flagged users) reach it through here, where
// every action re-checks who is asking and which languages they are assigned.
//
//   list          rows the caller may review
//   get           one translation with its English pages beside it
//   candidates    published stories that have no translation in a language yet
//   start         translate a story's pages for the first time (machine)
//   save          save edited page text (an edit withdraws a review)
//   review        mark reviewed (a human has read it)
//   publish       write the Spanish pages into BookPage.textEs and mark the
//                 book as having a Spanish edition — only when every page of
//                 the book really carries a translation
//   assign        admin: hand one story to one translator
//   reviewers     admin: who has review access
//   grantAccess   admin: give a user review access for languages
//   revokeAccess  admin: take it away

const MAX_PAGES = 60;
const MAX_PAGE_CHARS = 4000;

function stripHtml(value: any) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&#0*34;/g, '"')
    .replace(/&#x27;/gi, "'")
    .replace(/&#x22;/gi, '"')
    .replace(/&#0*38;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtml(value: any) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function cleanPageTexts(input: any) {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, MAX_PAGES)
    .map((page: any) => ({
      pageNumber: Number(page?.pageNumber),
      text: stripHtml(page?.text).slice(0, MAX_PAGE_CHARS),
    }))
    .filter((page) => Number.isFinite(page.pageNumber) && page.text.length > 0)
    .sort((a, b) => a.pageNumber - b.pageNumber);
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const isAdmin = user.role === 'admin';
    const isTranslator = user.translator === true;
    if (!isAdmin && !isTranslator) {
      return Response.json({ error: 'Translator access required' }, { status: 403 });
    }
    const assignedLanguages: string[] = Array.isArray(user.translatorLanguages)
      ? user.translatorLanguages.filter((code: any) => typeof code === 'string' && code)
      : [];

    const mayReviewLanguage = (language: string) =>
      isAdmin || assignedLanguages.length === 0 || assignedLanguages.includes(language);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');

    if (action === 'list') {
      const rows = await base44.asServiceRole.entities.BookTranslation.list('-updated_date', 500);
      const list = (rows || []).filter((row: any) => mayReviewLanguage(row.language));
      const bookIds = Array.from(new Set(list.map((row: any) => row.bookId).filter(Boolean)));
      const books: any[] = bookIds.length
        ? await base44.asServiceRole.entities.Book.filter({ id: { $in: bookIds } }, '-created_date', 500).catch(() => [])
        : [];
      const titleOf: Record<string, string> = {};
      const coverOf: Record<string, string> = {};
      books.forEach((book: any) => {
        titleOf[book.id] = book.title || '';
        coverOf[book.id] = book.coverImageUrl || '';
      });
      return Response.json({
        isAdmin,
        languages: assignedLanguages,
        translations: list.map((row: any) => ({
          id: row.id,
          bookId: row.bookId,
          bookTitle: titleOf[row.bookId] || 'Untitled book',
          coverImageUrl: coverOf[row.bookId] || '',
          language: row.language,
          languageLabel: languageLabel(row.language),
          title: row.title || '',
          status: row.status || 'machine',
          reviewer_name: row.reviewer_name || '',
          reviewed_at: row.reviewed_at || null,
          assigned_to_id: row.assigned_to_id || '',
          assigned_to_name: row.assigned_to_name || '',
          audio_ready: row.audio_ready === true,
          pageCount: Array.isArray(row.page_texts) ? row.page_texts.length : 0,
          updated_date: row.updated_date || row.created_date || null,
        })),
      });
    }

    if (action === 'get') {
      const id = String(body.id || '');
      if (!id) return Response.json({ error: 'id is required' }, { status: 400 });
      const row = await base44.asServiceRole.entities.BookTranslation
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!row) return Response.json({ error: 'Translation not found' }, { status: 404 });
      if (!mayReviewLanguage(row.language)) {
        return Response.json({ error: 'This language is not assigned to you' }, { status: 403 });
      }
      const book = await base44.asServiceRole.entities.Book
        .get(row.bookId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      const sourcePages: any[] = await base44.asServiceRole.entities.BookPage
        .filter({ bookId: row.bookId, isPublished: true })
        .catch(() => []);
      const english: Record<number, string> = {};
      (sourcePages || [])
        .filter((page: any) => (page.pageNumber || 0) > 0)
        .forEach((page: any) => {
          english[page.pageNumber] = stripHtml(page.pageText);
        });
      const translated: Record<number, string> = {};
      (Array.isArray(row.page_texts) ? row.page_texts : []).forEach((page: any) => {
        const number = Number(page?.pageNumber);
        if (Number.isFinite(number)) translated[number] = String(page?.text || '');
      });
      const numbers = Array.from(
        new Set([...Object.keys(english).map(Number), ...Object.keys(translated).map(Number)])
      ).sort((a, b) => a - b);
      return Response.json({
        translation: {
          id: row.id,
          bookId: row.bookId,
          language: row.language,
          languageLabel: languageLabel(row.language),
          title: row.title || '',
          status: row.status || 'machine',
          reviewer_name: row.reviewer_name || '',
          reviewed_at: row.reviewed_at || null,
          assigned_to_id: row.assigned_to_id || '',
          assigned_to_name: row.assigned_to_name || '',
          assigned_at: row.assigned_at || null,
          published_at: row.published_at || null,
        },
        book: {
          id: row.bookId,
          title: book?.title || 'Untitled book',
          author: book?.author || '',
          coverImageUrl: book?.coverImageUrl || '',
          slug: book?.slug || '',
          hasSpanishEdition: book?.hasSpanishEdition === true,
          esTitle: book?.esTitle || '',
        },
        pages: numbers.map((number) => ({
          pageNumber: number,
          sourceText: english[number] || '',
          translatedText: translated[number] || '',
        })),
        // How much of the book is really translated, so the editor can say
        // whether the edition is complete and ready to publish.
        coverage: {
          sourcePages: Object.keys(english).length,
          translatedPages: Object.values(translated).filter((text: any) => String(text || '').trim()).length,
        },
        isAdmin,
      });
    }

    if (action === 'save') {
      const id = String(body.id || '');
      if (!id) return Response.json({ error: 'id is required' }, { status: 400 });
      const row = await base44.asServiceRole.entities.BookTranslation
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!row) return Response.json({ error: 'Translation not found' }, { status: 404 });
      if (!mayReviewLanguage(row.language)) {
        return Response.json({ error: 'This language is not assigned to you' }, { status: 403 });
      }
      const pageTexts = cleanPageTexts(body.page_texts);
      if (pageTexts.length === 0) {
        return Response.json({ error: 'Add the translated text for at least one page' }, { status: 400 });
      }
      const title = stripHtml(body.title).slice(0, 200);
      const editingReviewed = row.status === 'reviewed' || row.status === 'published';
      const updated = await base44.asServiceRole.entities.BookTranslation.update(id, {
        title: title || row.title || '',
        page_texts: pageTexts,
        text: pageTexts.map((page) => `<p>${escapeHtml(page.text)}</p>`).join(''),
        // Any change to the text means the review no longer describes what is
        // stored, so the translation goes back to needing a human read.
        ...(editingReviewed
          ? { status: 'machine', reviewer_name: '', reviewed_at: null, published_at: null }
          : {}),
      });
      return Response.json({
        ok: true,
        status: updated?.status || row.status || 'machine',
        withdrewReview: editingReviewed,
      });
    }

    if (action === 'review') {
      const id = String(body.id || '');
      if (!id) return Response.json({ error: 'id is required' }, { status: 400 });
      const row = await base44.asServiceRole.entities.BookTranslation
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!row) return Response.json({ error: 'Translation not found' }, { status: 404 });
      if (!mayReviewLanguage(row.language)) {
        return Response.json({ error: 'This language is not assigned to you' }, { status: 403 });
      }
      if (!Array.isArray(row.page_texts) || row.page_texts.length === 0) {
        return Response.json({ error: 'There is no translated text to review yet' }, { status: 400 });
      }
      const reviewer = user.full_name || user.email || 'Reviewer';
      const updated = await base44.asServiceRole.entities.BookTranslation.update(id, {
        status: 'reviewed',
        reviewer_name: reviewer,
        reviewed_at: new Date().toISOString(),
      });
      return Response.json({ ok: true, status: updated?.status || 'reviewed', reviewer_name: reviewer });
    }

    // Published stories that still have no translation in this language, with
    // their page count, so the studio can offer a story to start on. A story
    // already being translated is never offered twice.
    if (action === 'candidates') {
      const language = String(body.language || 'es');
      if (!mayReviewLanguage(language)) {
        return Response.json({ error: 'This language is not assigned to you' }, { status: 403 });
      }
      const [books, existing, grouped] = await Promise.all([
        base44.asServiceRole.entities.Book
          .filter(
            { isPublished: true, bookType: { $in: ['Storybook', 'Novel', 'Bundle/Collection'] } },
            '-created_date',
            600
          )
          .catch(() => []),
        base44.asServiceRole.entities.BookTranslation
          .filter({ language }, '-created_date', 600)
          .catch(() => []),
        base44.asServiceRole.entities.BookPage
          .aggregate({ query: { isPublished: true }, groupBy: 'bookId' })
          .catch(() => ({ rows: [] })),
      ]);
      const done = new Set((existing || []).map((row: any) => row.bookId));
      const pageCount: Record<string, number> = {};
      ((grouped as any)?.rows || []).forEach((row: any) => {
        pageCount[row.bookId] = Number(row.count) || 0;
      });
      const candidates = (books || [])
        .filter((book: any) => !done.has(book.id))
        .map((book: any) => ({
          id: book.id,
          title: book.title || 'Untitled book',
          coverImageUrl: book.coverImageUrl || '',
          ageRange: book.ageRange || '',
          pageCount: pageCount[book.id] || 0,
        }))
        .filter((book: any) => book.pageCount > 0 && book.pageCount <= MAX_PAGES)
        .sort((a: any, b: any) => String(a.title).localeCompare(String(b.title)));
      return Response.json({ candidates });
    }

    // Translate a story for the first time: every published page, aligned to the
    // English page numbers, plus the title and a short blurb. The result is a
    // machine translation that a reviewer then reads in the editor.
    if (action === 'start') {
      const bookId = String(body.bookId || '');
      const language = String(body.language || 'es');
      if (!bookId) return Response.json({ error: 'bookId is required' }, { status: 400 });
      if (!mayReviewLanguage(language)) {
        return Response.json({ error: 'This language is not assigned to you' }, { status: 403 });
      }
      const book = await base44.asServiceRole.entities.Book
        .get(bookId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!book || !book.isPublished) {
        return Response.json({ error: 'That book is not published' }, { status: 404 });
      }
      const pages = await base44.asServiceRole.entities.BookPage
        .filter({ bookId, isPublished: true }, 'pageNumber', 500)
        .catch(() => []);
      const source = (pages || [])
        .filter((page: any) => (page.pageNumber || 0) > 0 && stripHtml(page.pageText))
        .sort((a: any, b: any) => a.pageNumber - b.pageNumber);
      if (source.length === 0) {
        return Response.json({ error: 'This book has no reader pages to translate yet' }, { status: 400 });
      }
      if (source.length > MAX_PAGES) {
        return Response.json(
          { error: `This book runs to ${source.length} pages. Stories of up to ${MAX_PAGES} pages are translated here.` },
          { status: 400 }
        );
      }

      // A translation that already exists is never translated twice. Only the
      // pages it is still missing are filled in, so an older pilot row with a
      // single page can be finished rather than started again.
      const existingRows = await base44.asServiceRole.entities.BookTranslation
        .filter({ bookId, language }, null, 1)
        .catch(() => []);
      const existing = existingRows && existingRows[0] ? existingRows[0] : null;
      const already = new Map<number, string>();
      (Array.isArray(existing?.page_texts) ? existing.page_texts : []).forEach((page: any) => {
        const number = Number(page?.pageNumber);
        const text = String(page?.text || '').trim();
        if (Number.isFinite(number) && text) already.set(number, text);
      });
      const payload = source
        .filter((page: any) => !already.has(page.pageNumber))
        .map((page: any) => ({
          pageNumber: page.pageNumber,
          text: stripHtml(page.pageText),
        }));
      if (existing && payload.length === 0) {
        return Response.json({ ok: true, id: existing.id, existing: true });
      }
      const targetLanguage = languageLabel(language) || language;

      const result: any = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: [
          `Translate this children's book into ${targetLanguage} for readers aged 3 to 12.`,
          'Use neutral Latin American Spanish when the language is Spanish.',
          'Translate every page exactly as written: same meaning, same tone, the same questions and exclamation marks.',
          'Keep character names, place names and the author name unchanged.',
          'Never add, remove or explain anything. Never add a translator note or a website address.',
          'Return one entry per page, with exactly the pageNumber you were given.',
          'Also translate the title, and give a short description of the book (one or two sentences) in the same language.',
          '',
          `Title: ${book.title || ''}`,
          `Description: ${stripHtml(book.description || book.short_description || '')}`,
          '',
          'Pages (JSON):',
          JSON.stringify(payload),
        ].join('\n'),
        response_json_schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
            pages: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  pageNumber: { type: 'number' },
                  text: { type: 'string' },
                },
                required: ['pageNumber', 'text'],
              },
            },
          },
          required: ['title', 'description', 'pages'],
        },
      });

      const byNumber: Record<number, string> = {};
      (Array.isArray(result?.pages) ? result.pages : []).forEach((page: any) => {
        const number = Number(page?.pageNumber);
        const text = String(page?.text || '').trim();
        if (Number.isFinite(number) && text) byNumber[number] = text;
      });
      const missing = payload.filter((page) => !byNumber[page.pageNumber]).map((page) => page.pageNumber);
      if (missing.length > 0) {
        return Response.json(
          {
            error: `The translation came back incomplete (${missing.length} page${
              missing.length === 1 ? '' : 's'
            } missing). Try again.`,
          },
          { status: 502 }
        );
      }

      const merged = Array.from(new Set([...already.keys(), ...payload.map((page) => page.pageNumber)]))
        .sort((a, b) => a - b)
        .map((number) => ({ pageNumber: number, text: byNumber[number] || already.get(number) || '' }))
        .filter((page) => page.text);
      const title = stripHtml(result?.title).slice(0, 200) || existing?.title || book.title || '';
      const description = stripHtml(result?.description).slice(0, 800) || existing?.description || '';
      const html = merged.map((page) => `<p>${escapeHtml(page.text)}</p>`).join('');

      if (existing) {
        // New pages mean the reviewed text no longer describes what is stored,
        // so a review is withdrawn exactly as an edit withdraws it.
        const wasReviewed = existing.status === 'reviewed' || existing.status === 'published';
        await base44.asServiceRole.entities.BookTranslation.update(existing.id, {
          title,
          description,
          page_texts: merged,
          text: html,
          ...(wasReviewed ? { status: 'machine', reviewer_name: '', reviewed_at: null, published_at: null } : {}),
          translated_at: new Date().toISOString(),
        });
        return Response.json({ ok: true, id: existing.id, pageCount: merged.length, completed: payload.length });
      }

      const created = await base44.asServiceRole.entities.BookTranslation.create({
        bookId,
        language,
        title,
        description,
        page_texts: merged,
        text: html,
        status: 'machine',
        isPilot: true,
        translated_at: new Date().toISOString(),
      });
      return Response.json({ ok: true, id: created?.id, pageCount: merged.length });
    }

    // Put a finished Spanish translation live: the Spanish text goes onto the
    // book's own pages (textEs), and only then is the book marked as having a
    // Spanish edition. An incomplete translation is refused, so the switch can
    // never appear on a book whose pages are not all translated.
    if (action === 'publish') {
      const id = String(body.id || '');
      if (!id) return Response.json({ error: 'id is required' }, { status: 400 });
      const row = await base44.asServiceRole.entities.BookTranslation
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!row) return Response.json({ error: 'Translation not found' }, { status: 404 });
      if (!mayReviewLanguage(row.language)) {
        return Response.json({ error: 'This language is not assigned to you' }, { status: 403 });
      }
      if (row.language !== 'es') {
        return Response.json(
          { error: 'Only the Spanish edition is published from the studio for now' },
          { status: 400 }
        );
      }
      const book = await base44.asServiceRole.entities.Book
        .get(row.bookId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });

      const pages = await base44.asServiceRole.entities.BookPage
        .filter({ bookId: row.bookId, isPublished: true }, 'pageNumber', 500)
        .catch(() => []);
      const source = (pages || [])
        .filter((page: any) => (page.pageNumber || 0) > 0 && stripHtml(page.pageText))
        .sort((a: any, b: any) => a.pageNumber - b.pageNumber);
      if (source.length === 0) {
        return Response.json({ error: 'This book has no reader pages to translate yet' }, { status: 400 });
      }
      const translated: Record<number, string> = {};
      (Array.isArray(row.page_texts) ? row.page_texts : []).forEach((page: any) => {
        const number = Number(page?.pageNumber);
        const text = String(page?.text || '').trim();
        if (Number.isFinite(number) && text) translated[number] = text;
      });
      const missing = source.filter((page: any) => !translated[page.pageNumber]);
      if (missing.length > 0) {
        return Response.json(
          {
            error: `${missing.length} of ${source.length} pages still need a translation before this edition can be published.`,
          },
          { status: 400 }
        );
      }

      await base44.asServiceRole.entities.BookPage.bulkUpdate(
        source.map((page: any) => ({ id: page.id, textEs: translated[page.pageNumber] }))
      );
      const now = new Date().toISOString();
      const esTitle = stripHtml(row.title).slice(0, 200) || book.esTitle || book.title;
      const esDescription = stripHtml(row.description).slice(0, 800) || book.esDescription || '';
      await base44.asServiceRole.entities.Book.update(book.id, {
        hasSpanishEdition: true,
        esTitle,
        ...(esDescription ? { esDescription } : {}),
        spanishTranslatedAt: now,
      });
      await base44.asServiceRole.entities.BookTranslation.update(id, {
        status: 'published',
        published_at: now,
      });
      return Response.json({ ok: true, pages: source.length, slug: book.slug || '' });
    }

    if (action === 'assign') {
      if (!isAdmin) return Response.json({ error: 'Admins only' }, { status: 403 });
      const id = String(body.id || '');
      if (!id) return Response.json({ error: 'id is required' }, { status: 400 });
      const row = await base44.asServiceRole.entities.BookTranslation
        .get(id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!row) return Response.json({ error: 'Translation not found' }, { status: 404 });

      const userId = String(body.userId || '');
      if (!userId) {
        // Clearing the assignment: the story goes back to the unassigned pool.
        await base44.asServiceRole.entities.BookTranslation.update(id, {
          assigned_to_id: '',
          assigned_to_name: '',
          assigned_at: null,
        });
        return Response.json({ ok: true, assigned_to_id: '', assigned_to_name: '', assigned_at: null });
      }

      const users = await base44.asServiceRole.entities.User.list('-created_date', 200).catch(() => []);
      const person = (users || []).find((entry: any) => entry.id === userId);
      if (!person) return Response.json({ error: 'That account was not found' }, { status: 404 });
      if (person.translator !== true) {
        return Response.json({ error: 'Give them review access first' }, { status: 400 });
      }

      const assigned_to_name = person.full_name || person.email || 'Translator';
      const assigned_at = new Date().toISOString();
      await base44.asServiceRole.entities.BookTranslation.update(id, {
        assigned_to_id: person.id,
        assigned_to_name,
        assigned_at,
      });
      console.log(`translationStudio: assigned ${id} to ${person.email || person.id}`);
      return Response.json({ ok: true, assigned_to_id: person.id, assigned_to_name, assigned_at });
    }

    if (action === 'reviewers') {
      if (!isAdmin) return Response.json({ error: 'Admins only' }, { status: 403 });
      const users = await base44.asServiceRole.entities.User.list('-created_date', 200).catch(() => []);
      return Response.json({
        reviewers: (users || [])
          .filter((row: any) => row.translator === true)
          .map((row: any) => ({
            id: row.id,
            full_name: row.full_name || '',
            email: row.email || '',
            translatorLanguages: Array.isArray(row.translatorLanguages) ? row.translatorLanguages : [],
          })),
      });
    }

    if (action === 'grantAccess') {
      if (!isAdmin) return Response.json({ error: 'Admins only' }, { status: 403 });
      const email = String(body.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return Response.json({ error: 'Enter the reviewer’s email address' }, { status: 400 });
      }
      const languages = Array.isArray(body.languages)
        ? body.languages.filter((code: any) => typeof code === 'string' && code)
        : [];
      const users = await base44.asServiceRole.entities.User.filter({ email }, '-created_date', 1).catch(() => []);
      const found = users && users[0] ? users[0] : null;
      if (!found) {
        return Response.json({ error: 'No account uses that email yet. Invite them first.' }, { status: 404 });
      }
      await base44.asServiceRole.entities.User.update(found.id, {
        translator: true,
        translatorLanguages: languages,
      });
      return Response.json({ ok: true, id: found.id, email: found.email });
    }

    if (action === 'revokeAccess') {
      if (!isAdmin) return Response.json({ error: 'Admins only' }, { status: 403 });
      const userId = String(body.userId || '');
      if (!userId) return Response.json({ error: 'userId is required' }, { status: 400 });
      await base44.asServiceRole.entities.User.update(userId, {
        translator: false,
        translatorLanguages: [],
      });
      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    return Response.json({ error: error?.message || 'Something went wrong' }, { status: 500 });
  }
}