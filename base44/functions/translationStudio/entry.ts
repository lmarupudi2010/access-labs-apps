import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { languageLabel } from '../../shared/languages.ts';
import {
  activeReviewer,
  clearReviewerGrant,
  isActiveReviewer,
  reviewerLanguages,
  saveReviewerGrant,
} from '../../shared/translationReviewers.ts';

// The translation studio's only server surface. BookTranslation is admin-only
// at the data layer, so reviewers (flagged users) reach it through here, where
// every action re-checks who is asking and which languages they are assigned.
//
//   list          rows the caller may review
//   get           one translation with its English pages beside it
//   save          save edited page text (an edit withdraws a review)
//   review        mark reviewed (a human has read it)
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
    // Reviewer access comes from the admin-only TranslationReviewer record. The
    // caller can edit their own User row, so its translator flag is never
    // trusted here.
    const reviewer = isAdmin ? null : await activeReviewer(base44, user);
    if (!isAdmin && !reviewer) {
      return Response.json({ error: 'Translator access required' }, { status: 403 });
    }
    const assignedLanguages: string[] = isAdmin ? [] : reviewerLanguages(reviewer);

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
        },
        pages: numbers.map((number) => ({
          pageNumber: number,
          sourceText: english[number] || '',
          translatedText: translated[number] || '',
        })),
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
      if (!(await isActiveReviewer(base44, person.id))) {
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
      const [grants, users] = await Promise.all([
        base44.asServiceRole.entities.TranslationReviewer
          .filter({ isActive: true }, '-created_date', 200)
          .catch(() => []),
        base44.asServiceRole.entities.User.list('-created_date', 200).catch(() => []),
      ]);
      const byId = new Map((users || []).map((row: any) => [row.id, row]));
      return Response.json({
        reviewers: (grants || []).map((row: any) => {
          const person: any = byId.get(row.userId);
          return {
            id: row.userId,
            full_name: person?.full_name || '',
            email: person?.email || row.email || '',
            translatorLanguages: reviewerLanguages(row),
          };
        }),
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
      // The grant itself lives in the admin-only entity; the User fields are a
      // display mirror for the studio's own screens.
      await saveReviewerGrant(base44, { userId: found.id, email: found.email, languages });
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
      await clearReviewerGrant(base44, userId);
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