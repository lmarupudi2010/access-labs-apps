// One machine translation of one book, produced page by page from the book's
// own English pages, so the reader lines every translated page up with the same
// illustration and the narration can be generated from the exact page text.
// Shared by the single-book action and the launch batch.

import { languageLabel } from './languages.ts';

const MAX_PAGES = 40;
const MAX_PAGE_CHARS = 1800;

function stripHtml(html: string): string {
  return String(html || '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// The English source pages for a book: its BookPage records, or — for a book
// with only a story blob — the story split into paragraph groups.
export async function sourcePages(base44: any, book: any): Promise<Array<{ pageNumber: number; text: string }>> {
  let rows: any[] = [];
  try {
    rows = await base44.asServiceRole.entities.BookPage.filter({ bookId: book.id, isPublished: true });
  } catch {
    rows = [];
  }
  const pages = (rows || [])
    .filter((p) => (p.pageNumber || 0) > 0)
    .filter((p) => stripHtml(p.pageText).length > 0)
    .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
    .slice(0, MAX_PAGES)
    .map((p) => ({ pageNumber: p.pageNumber, text: stripHtml(p.pageText).slice(0, MAX_PAGE_CHARS) }));
  if (pages.length > 0) return pages;

  const story = stripHtml(book?.storyText);
  if (!story) return [];
  // Split on sentence ends into ~700-character pages so a story-only book can
  // still be translated page by page.
  const sentences = story.match(/[^.!?…]+[.!?…]+(?:["'”’)\s]+|$)|[^.!?…]+$/g) || [story];
  const out: Array<{ pageNumber: number; text: string }> = [];
  let buffer = '';
  for (const sentence of sentences) {
    if (buffer.length + sentence.length > 700 && buffer) {
      out.push({ pageNumber: out.length + 1, text: buffer.trim() });
      buffer = '';
    }
    buffer += ` ${sentence}`;
  }
  if (buffer.trim()) out.push({ pageNumber: out.length + 1, text: buffer.trim() });
  return out.slice(0, MAX_PAGES);
}

// Translate one book into one language. Returns the saved BookTranslation row
// (status 'machine' — a human must review it before it can be published).
export async function translateOneBook(base44: any, book: any, language: string) {
  const pages = await sourcePages(base44, book);
  if (pages.length === 0) {
    return { skipped: true, reason: 'no source pages', bookId: book.id, language };
  }
  const label = languageLabel(language);

  const prompt = `You are a professional children's book translator. Translate this picture book from English into ${label} (ISO code "${language}").

Rules:
- Translate every page completely and faithfully. Keep the same order and the same number of pages.
- Keep character and place names as they are in the English.
- Use warm, simple language a parent would read aloud to a child aged 3 to 8.
- Keep the story's rhythm and any repeated refrain.
- Never add, remove or explain anything. No translator notes, no transliteration in brackets.
- Write the natural script of ${label} only.

Book title: ${book.title}

Pages, as JSON:
${JSON.stringify(pages.map((p) => ({ pageNumber: p.pageNumber, text: p.text })))}

Return JSON with the translated title and the translated text of each page, keyed by the same pageNumber.`;

  const result: any = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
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
      required: ['title', 'pages'],
    },
  });

  const title = typeof result?.title === 'string' ? result.title.trim() : '';
  const translated = Array.isArray(result?.pages) ? result.pages : [];
  const pageTexts = pages
    .map((source) => {
      const hit = translated.find((t: any) => Number(t?.pageNumber) === source.pageNumber);
      const text = typeof hit?.text === 'string' ? hit.text.trim() : '';
      return text ? { pageNumber: source.pageNumber, text } : null;
    })
    .filter(Boolean) as Array<{ pageNumber: number; text: string }>;

  if (pageTexts.length === 0) {
    return { skipped: true, reason: 'no translation returned', bookId: book.id, language };
  }

  const html = pageTexts.map((p) => `<p>${escapeHtml(p.text)}</p>`).join('');
  const existing = await base44.asServiceRole.entities.BookTranslation
    .filter({ bookId: book.id, language })
    .catch(() => []);
  const payload = {
    bookId: book.id,
    language,
    title: title || book.title,
    text: html,
    page_texts: pageTexts,
    // A fresh machine translation is never reviewed and never published; if an
    // older one existed it is withdrawn until a human has checked this text.
    status: 'machine',
    reviewer_name: '',
    reviewed_at: null,
    published_at: null,
    translated_at: new Date().toISOString(),
    audio_ready: false,
    isPilot: false,
    notes: 'Machine translation — needs a human review before publishing.',
  };
  if (existing && existing[0]) {
    return await base44.asServiceRole.entities.BookTranslation.update(existing[0].id, payload);
  }
  return await base44.asServiceRole.entities.BookTranslation.create(payload);
}