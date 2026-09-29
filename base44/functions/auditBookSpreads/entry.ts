// auditBookSpreads: READ-ONLY catalog audit for READ TO ME spreads.
// Admin-only: a signed-in admin identity is required (see the guard below).
// For every Book it scans positive-numbered BookPage records and reports:
//  - pages missing illustrationUrl (breaks image-left/text-right layout)
//  - pages with empty/missing pageText (breaks text side)
//  - books with zero story pages (READ TO ME would serve nothing)
//  - leftover OCR/print residue my earlier cleanup patterns could not see
//  - illustration URLs that do not return HTTP 200 (HEAD check)
// Nothing is modified. Flip-reader chunks (0/-1/-2) are ignored.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.31";

const RESIDUE_PATTERNS: { name: string; re: RegExp }[] = [
  { name: "ee+number", re: /\bee\s+\d{1,3}\b/g },
  { name: "F-number-run", re: /\bF\s?\d{3,4}\s+\d{1,3}\b/g },
  { name: "degree-mark", re: /\u00b0\s*\d{0,3}/g },
  { name: "@glyphs@", re: /@\w{1,5}@/g },
  { name: "pipe", re: /\|/g },
  { name: "contd", re: /Contd/i },
  { name: "watermark", re: /accesslabsapps\.com/i },
  { name: "replacement-char", re: /\uFFFD/g },
  { name: "comma-dot", re: /\s,\s\./g },
  { name: "trailing-number", re: /(?:[.!?\u2019\u201d'&#;]|&#x27;|&#39;|quot;)\s*\d{1,3}(?:\s+\d{1,3})?\s*<\/p>/g },
  { name: "glyph-pair", re: /\b(?:wv|whv|Gy|Ss\s+oo)\b/g },
  { name: "long-ellipsis", re: /\.{5,}/g },
];

function findResidue(text: string) {
  const hits: { name: string; sample: string }[] = [];
  for (const p of RESIDUE_PATTERNS) {
    const m = text.match(p.re);
    if (m && m.length > 0) {
      hits.push({ name: p.name, sample: m.slice(0, 3).join(" | ") });
    }
  }
  return hits;
}

export default async function (req: Request): Promise<Response> {
  const base44 = createClientFromRequest(req);
  // Admin-only maintenance: walks every book's reader pages and illustration URLs.
  const user = await base44.auth.me().catch(() => null);
  if (!user || user.role !== 'admin') {
    return Response.json({ error: 'Forbidden — admin only' }, { status: 403 });
  }
  try {
    // This app's SDK returns a paginated envelope ({ items, next_cursor,
    // has_more }) for list() with options, which has no .length / .slice —
    // the plain call returns the book array the loop below expects.
    const books: any[] = await base44.entities.Book.list();

    const bookIssues: any[] = [];
    const allImageUrls = new Set<string>();
    let booksClean = 0;

    const batchSize = 8;
    for (let i = 0; i < books.length; i += batchSize) {
      const batch = books.slice(i, i + batchSize);
      const results = await Promise.all(batch.map(async (book: any) => {
        try {
          let pages: any[] = [];
          try {
            pages = await base44.entities.BookPage.filter({ bookId: book.id });
          } catch {
            pages = await base44.entities.BookPage.list({ filter: { bookId: book.id }, get_all_data: true });
          }
          const storyPages = (pages || [])
            .filter((p: any) => typeof p.pageNumber === "number" && p.pageNumber >= 1)
            .sort((a: any, b: any) => a.pageNumber - b.pageNumber);

          const missingImage: number[] = [];
          const emptyText: number[] = [];
          const residue: { pageNumber: number; hits: { name: string; sample: string }[] }[] = [];

          for (const p of storyPages) {
            if (!p.illustrationUrl) missingImage.push(p.pageNumber);
            else allImageUrls.add(p.illustrationUrl);
            const t = (p.pageText || "").trim();
            if (!t) {
              emptyText.push(p.pageNumber);
            } else {
              const hits = findResidue(t);
              if (hits.length > 0) residue.push({ pageNumber: p.pageNumber, hits });
            }
          }

          const issue = missingImage.length + emptyText.length + residue.length + (storyPages.length === 0 ? 1 : 0);
          return {
            bookId: book.id,
            title: book.title,
            isFree: !!book.isFree,
            storyPages: storyPages.length,
            hasIssue: issue > 0,
            missingImage,
            emptyText,
            residue,
          };
        } catch (e: any) {
          return {
            bookId: book.id,
            title: book.title,
            isFree: !!book.isFree,
            storyPages: -1,
            hasIssue: true,
            error: String(e && e.message ? e.message : e),
          };
        }
      }));

      for (const r of results as any[]) {
        if (r.hasIssue) bookIssues.push(r);
        else booksClean++;
      }
    }

    // HEAD-check all unique illustration URLs (batched)
    const urls = Array.from(allImageUrls);
    const badUrls: string[] = [];
    for (let i = 0; i < urls.length; i += 40) {
      const chunk = urls.slice(i, i + 40);
      const checks = await Promise.all(chunk.map(async (u) => {
        try {
          const res = await fetch(u, { method: "HEAD" });
          return res.ok ? null : u;
        } catch {
          return u;
        }
      }));
      for (const bad of checks) if (bad) badUrls.push(bad);
    }

    return new Response(
      JSON.stringify({
        booksProcessed: books.length,
        booksClean,
        booksWithIssues: bookIssues.length,
        issues: bookIssues,
        uniqueImages: urls.length,
        badImageUrls: badUrls.slice(0, 50),
      }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: String(e && e.message ? e.message : e) }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}