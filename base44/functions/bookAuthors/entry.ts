import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';
import { internalError } from '../../shared/internalError.ts';

// Who the published catalogue credits, for the site's author credit lines.
//
// Only names leave the server: every published Book is paged through for its
// author field alone, and the distinct non-empty names are returned, most
// books first. A bilingual credit on one edition ("రావు మరూపూడి (Rao
// Marupudi)") is the same author as the English form, so the Latin name is
// taken from it and the two are counted once.
const PAGE = 500;

function displayName(raw: string): string {
  const text = String(raw || '').trim();
  if (!text) return '';
  const paren = text.match(/\(([^)]*)\)/);
  if (paren && /[A-Za-z]/.test(paren[1]) && !/[A-Za-z]/.test(text.replace(paren[0], ''))) {
    return paren[1].trim();
  }
  return text;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const counts = new Map<string, { name: string; books: number }>();
    let cursor: string | undefined;
    do {
      const page = await base44.entities.Book.filter(
        { isPublished: true },
        { limit: PAGE, fields: ['author'], ...(cursor ? { cursor } : {}) }
      );
      for (const book of page.items || []) {
        const name = displayName((book as { author?: string }).author || '');
        if (!name) continue;
        const key = name.toLowerCase();
        const entry = counts.get(key);
        if (entry) entry.books += 1;
        else counts.set(key, { name, books: 1 });
      }
      cursor = page.has_more ? page.next_cursor : undefined;
    } while (cursor);

    const authors = [...counts.values()]
      .sort((a, b) => b.books - a.books || a.name.localeCompare(b.name))
      .map((entry) => entry.name);

    return Response.json({ authors }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return internalError(error, 'bookAuthors');
  }
}