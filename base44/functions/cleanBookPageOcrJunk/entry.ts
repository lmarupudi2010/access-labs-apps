// cleanBookPageOcrJunk: removes residual OCR / print junk from READ TO ME
// pageText records (positive-numbered BookPage records only).
// Admin-only: a signed-in admin identity is required (see the guard below).
// Body: { dryRun?: boolean (default true), apply?: boolean, key?: string }
//  - dry run: returns per-book change counts + before/after samples
//  - apply mode requires key "ALABS-CLEAN-2026" and performs the updates

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

const APPLY_KEY = "ALABS-CLEAN-2026";

const ALLCAPS_TITLES = [
  "THE FOREST&#x27;S SECRET ORCHESTRA",
  "THE FOREST&#39;S SECRET ORCHESTRA",
  "THE FOREST'S SECRET ORCHESTRA",
  "THE CLOUD PAINTER",
  "THE PENCIL THAT DREW DREAMS",
  "THE SANDWICH THAT SAVED LUNCHTIME",
  "THE INVISIBLE FRIEND WHO SHARED",
];

const GLYPH_PREFIXES = [
  "A Vv \u00e9",
  "A Vv",
  "f 4 \\]",
  "iz == Cy wv",
  "Ss oo\\) wv",
  "a wv",
  "S GS",
  "GS",
  "AE",
  "HE",
  "Gy",
  "wo",
  "W\\\\",
  "\\(aw",
];

function esc(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function cleanText(t: string): string {
  let out = t;

  // 1. site watermarks
  out = out.replace(/\s*[vw]{2,4}\.?ace?cesslabsapps\.com(?:\s+[A-Za-z]{1,3})?/gi, "");
  out = out.replace(/\s*accesslabsapps\.com(?:\s+[A-Za-z]{1,3})?/gi, "");

  // 2. ALL-CAPS running-title prefixes right after a <p> tag
  for (const title of ALLCAPS_TITLES) {
    out = out.replace(new RegExp("(<p>)" + esc(title) + "\\s+", "gi"), "$1");
  }

  // 3. glyph-run prefixes at paragraph start (must be followed by a capital letter)
  const gp = GLYPH_PREFIXES.map(esc).join("|");
  out = out.replace(new RegExp("(<p>)(?:" + gp + ")\\s+(?=[A-Z])", "g"), "$1");

  // 4. " F F F" paragraph-end markers
  out = out.replace(/\s*F F F(?=\s*<\/p>)/g, "");

  // 5. trailing print page numbers before </p>, only after end punctuation
  out = out.replace(/((?:[.!?"'’”]|&quot;|&#x27;|&#39;))\s*\d{1,3}(?:\s+\d{1,3})*(?:\s*ie)?(?=\s*<\/p>)/g, "$1");

  // 6. pipes misread as capital I
  out = out.replace(/([\s\u201c"(\u2019'])\|(?=\s|&#x27;|&#39;|')/g, "$1I");

  // 7. OCR word fixes
  out = out.replace(/\bAsmall\b/g, "A small");
  out = out.replace(/\bAnewly\b/g, "A newly");
  out = out.replace(/\bina\b/g, "in a");
  out = out.replace(/\bOna\b/g, "On a");
  out = out.replace(/\bcarefu ly\b/g, "carefully");
  out = out.replace(/\bona branch/g, "on a branch");
  out = out.replace(/\s1 don&#x27;t/g, " I don&#x27;t");
  out = out.replace(/\s1 don't/g, " I don't");
  out = out.replace(/([\s\u201c"])T don&#x27;t/g, "$1I don&#x27;t");
  out = out.replace(/([\s\u201c"])T don't/g, "$1I don't");

  // 8. known garbled sentence (Sky Lanterns)
  out = out.replace(
    "I watching quietly, given a stood at the edge, because nobody had her a job.",
    "Ila watched quietly, standing at the edge, because nobody had given her a job."
  );

  // 9. glyph-soup junk paragraphs and "Contd....Next." markers
  out = out.replace(/<p>[^<]{0,120}~~[^<]*<\/p>/g, "");
  out = out.replace(/<p>[^<]*\+T\s*&quot;[^<]*<\/p>/g, "");
  out = out.replace(/\s*Contd\.{2,}Next\.?/g, "");

  return out;
}

export default async function (req: Request): Promise<Response> {
  const base44 = createClientFromRequest(req);
  let body: { dryRun?: boolean; apply?: boolean; key?: string } = {};
  try { body = await req.json(); } catch { /* default dry run */ }
  const apply = body.apply === true && body.key === APPLY_KEY;

  // Admin-only maintenance: this rewrites BookPage story text. No caller other
  // than the site owner may run it — in dry-run or apply mode.
  const user = await base44.auth.me().catch(() => null);
  if (!user || user.role !== 'admin') {
    return Response.json({ error: 'Forbidden — admin only' }, { status: 403 });
  }

  try {
    // This app's SDK returns a paginated envelope ({ items, next_cursor,
    // has_more }) for list() with options, which has no .length / .slice —
    // the plain call returns the book array the loop below expects.
    const books: any[] = await base44.entities.Book.list();

    const report: any[] = [];
    let totalPagesChanged = 0;
    let updatedCount = 0;
    const errors: any[] = [];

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
          const storyPages = (pages || []).filter(
            (p: any) => typeof p.pageNumber === "number" && p.pageNumber >= 1 && p.pageText
          );
          const changes: any[] = [];
          for (const p of storyPages) {
            const cleaned = cleanText(p.pageText);
            if (cleaned !== p.pageText) {
              changes.push({
                id: p.id,
                pageNumber: p.pageNumber,
                before: p.pageText.slice(0, 150),
                after: cleaned.slice(0, 150),
                fullCleaned: cleaned,
              });
            }
          }
          return { book, changes };
        } catch (e: any) {
          return { book, changes: [], error: String(e && e.message ? e.message : e) };
        }
      }));

      for (const r of results as any[]) {
        if (r.error) errors.push({ bookId: r.book.id, error: r.error });
        if (r.changes.length === 0) continue;
        totalPagesChanged += r.changes.length;
        if (apply) {
          for (const c of r.changes) {
            try {
              await base44.entities.BookPage.update(c.id, { pageText: c.fullCleaned });
              updatedCount++;
            } catch (e: any) {
              errors.push({ bookId: r.book.id, pageNumber: c.pageNumber, error: String(e && e.message ? e.message : e) });
            }
          }
        }
        report.push({
          bookId: r.book.id,
          title: r.book.title,
          changedPages: r.changes.length,
          pages: r.changes.map((c: any) => ({
            pageNumber: c.pageNumber,
            before: c.before,
            after: c.after,
          })).slice(0, 2),
        });
      }
    }

    return new Response(
      JSON.stringify({
        mode: apply ? "apply" : "dryRun",
        booksProcessed: books.length,
        totalPagesChanged,
        updatedCount,
        changedBooks: report,
        errors: errors.slice(0, 10),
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