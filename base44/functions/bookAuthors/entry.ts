import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';
import { internalError } from '../../shared/internalError.ts';
import { readCatalogSnapshot, saveCatalogSnapshot, SNAPSHOT_FRESH_MS } from '../../shared/catalogSnapshot.ts';

// Who the published catalogue credits, for the site's author credit lines.
//
// Only names leave the server: every published Book is paged through for its
// author field alone, and the distinct non-empty names are returned, most
// books first. A bilingual credit on one edition ("రావు మరూపూడి (Rao
// Marupudi)") is the same author as the English form, so the Latin name is
// taken from it and the two are counted once.
//
// The answer is kept as a snapshot: a recent one is returned without paging the
// catalogue again, and the last good one is returned instead of an error, so the
// credit never disappears from a page because one read was slow.
const PAGE = 500;
const SNAPSHOT_KEY = 'bookAuthors';
const NO_STORE = { 'Cache-Control': 'no-store' };

function displayName(raw: string): string {
  // "Recreated by Rao Marupudi" is Rao Marupudi, not a second author.
  const text = String(raw || '').replace(/^\s*recreated by\s+/i, '').trim();
  if (!text) return '';
  const paren = text.match(/\(([^)]*)\)/);
  if (paren && /[A-Za-z]/.test(paren[1]) && !/[A-Za-z]/.test(text.replace(paren[0], ''))) {
    return paren[1].trim();
  }
  return text;
}

async function readAuthors(base44: any): Promise<string[]> {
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

  return [...counts.values()]
    .sort((a, b) => b.books - a.books || a.name.localeCompare(b.name))
    .map((entry) => entry.name);
}

export default async function (req: Request): Promise<Response> {
  const base44 = createClientFromRequest(req);
  const snapshot = await readCatalogSnapshot(base44, SNAPSHOT_KEY);
  const kept = Array.isArray(snapshot?.payload?.authors) ? snapshot.payload.authors : null;
  if (kept && snapshot.ageMs < SNAPSHOT_FRESH_MS) {
    return Response.json({ authors: kept, cached: true }, { headers: NO_STORE });
  }
  try {
    const authors = await readAuthors(base44);
    await saveCatalogSnapshot(base44, SNAPSHOT_KEY, { authors });
    return Response.json({ authors }, { headers: NO_STORE });
  } catch (error) {
    console.error('bookAuthors failed', error);
    if (kept) return Response.json({ authors: kept, stale: true }, { headers: NO_STORE });
    return internalError(error, 'bookAuthors');
  }
}