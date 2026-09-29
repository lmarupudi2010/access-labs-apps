// normalizeIllustrationUrls: rewrites BookPage.illustrationUrl values from the
// old redirect form (https://base44.app/api/apps/{a}/files/mp/public/{b}/{file})
// to the direct CDN form (https://media.base44.com/images/public/{b}/{file}).
// Body: { apply?: boolean, bookIds?: string[] }
// - apply must be true to actually write; otherwise DRY-RUN (no changes).
// - bookIds: list of Book ids to scan (required). Each book's BookPage records
//   are fetched with filter({ bookId }), which is the known-good query shape.
// Each target URL is HEAD-verified (must return ok) before any rewrite.
// Admin-only: a signed-in admin identity is required (see the guard below).

import { createClientFromRequest } from "npm:@base44/sdk@0.8.31";

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  // Admin-only maintenance: this rewrites BookPage illustration URLs, so the
  // caller must be a signed-in admin (an anonymous HTTP call is refused).
  const user = await base44.auth.me().catch(() => null);
  if (!user || user.role !== 'admin') {
    return new Response(JSON.stringify({ error: 'Forbidden — admin only' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  let body: { apply?: boolean; bookIds?: string[] } = {};
  try { body = await req.json(); } catch { /* ignore */ }
  const apply = body.apply === true;
  const bookIds = Array.isArray(body.bookIds) ? body.bookIds : [];
  if (!bookIds.length) {
    return new Response(
      JSON.stringify({ error: "bookIds array is required" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const REDIRECT_RE = /^https:\/\/base44\.app\/api\/apps\/([^/]+)\/files\/mp\/public\/([^/]+)\/(.+)$/;

  let booksScanned = 0;
  let recordsScanned = 0;
  let redirectUrlsFound = 0;
  let verifiedTargets = 0;
  let updated = 0;
  const booksWithRedirects: any[] = [];
  const skippedUnverified: any[] = [];
  const errors: any[] = [];

  for (const bookId of bookIds) {
    let pages: any[] = [];
    try {
      pages = await base44.entities.BookPage.filter({ bookId });
    } catch (e: any) {
      errors.push({ bookId, stage: "filter", error: String(e && e.message ? e.message : e) });
      continue;
    }
    if (!Array.isArray(pages)) pages = [];
    booksScanned++;
    recordsScanned += pages.length;
    for (const rec of pages) {
      if (!rec || typeof rec.illustrationUrl !== "string" || !REDIRECT_RE.test(rec.illustrationUrl)) continue;
      redirectUrlsFound++;
      const m = rec.illustrationUrl.match(REDIRECT_RE);
      const direct = `https://media.base44.com/images/public/${m[2]}/${m[3]}`;
      try {
        const check = await fetch(direct, { method: "HEAD" });
        if (!check.ok) {
          skippedUnverified.push({ bookId, pageNumber: rec.pageNumber, url: direct, status: check.status });
          continue;
        }
        verifiedTargets++;
        if (apply) {
          await base44.entities.BookPage.update(rec.id, { illustrationUrl: direct });
          updated++;
          if (!booksWithRedirects.includes(bookId)) booksWithRedirects.push(bookId);
        }
      } catch (e: any) {
        errors.push({ bookId, pageNumber: rec.pageNumber, error: String(e && e.message ? e.message : e) });
      }
    }
  }

  return new Response(
    JSON.stringify({
      mode: apply ? "APPLY" : "DRY-RUN",
      booksScanned,
      recordsScanned,
      redirectUrlsFound,
      verifiedTargets,
      updated,
      booksUpdated: booksWithRedirects.length,
      skippedUnverified: skippedUnverified.slice(0, 10),
      errors: errors.slice(0, 10),
    }),
    { headers: { "Content-Type": "application/json" } }
  );
});