// normalizeIllustrationUrls: rewrites BookPage.illustrationUrl values from the
// old redirect form (https://base44.app/api/apps/{a}/files/mp/public/{b}/{file})
// to the direct CDN form (https://media.base44.com/images/public/{b}/{file}).
// Body: { apply?: boolean }  — when apply is not true, runs in DRY-RUN mode and
// changes nothing. Each target URL is verified with a HEAD request (must return
// ok) before any rewrite. Records that fail verification are skipped and reported.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.31";

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  let body: { apply?: boolean } = {};
  try { body = await req.json(); } catch { /* ignore */ }
  const apply = body.apply === true;

  const REDIRECT_RE = /^https:\/\/base44\.app\/api\/apps\/([^/]+)\/files\/mp\/public\/([^/]+)\/(.+)$/;

  // 1. collect all candidate records (paginated, projected to the fields we need)
  const candidates: any[] = [];
  let scanned = 0;
  let skip = 0;
  for (let i = 0; i < 40; i++) {
    let batch: any[] = [];
    try {
      const res = await base44.entities.BookPage.filter({}, { limit: 500, skip });
      batch = (res && Array.isArray(res)) ? res : (res && Array.isArray(res.items) ? res.items : []);
    } catch {
      try {
        const res = await base44.entities.BookPage.list({ limit: 500, skip });
        batch = (res && Array.isArray(res)) ? res : (res && Array.isArray(res.items) ? res.items : []);
      } catch { batch = []; }
    }
    if (!batch.length) break;
    scanned += batch.length;
    for (const rec of batch) {
      if (rec && typeof rec.illustrationUrl === "string" && REDIRECT_RE.test(rec.illustrationUrl)) {
        candidates.push(rec);
      }
    }
    if (batch.length < 500) break;
    skip += 500;
  }

  // 2. verify + rewrite
  let verified = 0;
  let updated = 0;
  const skippedUnverified: any[] = [];
  const errors: any[] = [];
  for (const rec of candidates) {
    const m = rec.illustrationUrl.match(REDIRECT_RE);
    if (!m) continue;
    const direct = `https://media.base44.com/images/public/${m[2]}/${m[3]}`;
    try {
      const check = await fetch(direct, { method: "HEAD" });
      if (!check.ok) {
        skippedUnverified.push({ id: rec.id, url: direct, status: check.status });
        continue;
      }
      verified++;
      if (apply) {
        await base44.entities.BookPage.update(rec.id, { illustrationUrl: direct });
        updated++;
      }
    } catch (e: any) {
      errors.push({ id: rec.id, error: String(e && e.message ? e.message : e) });
    }
  }

  return new Response(
    JSON.stringify({
      mode: apply ? "APPLY" : "DRY-RUN",
      recordsScanned: scanned,
      redirectUrlsFound: candidates.length,
      verifiedTargets: verified,
      updated,
      skippedUnverified: skippedUnverified.slice(0, 10),
      errors: errors.slice(0, 10),
    }),
    { headers: { "Content-Type": "application/json" } }
  );
});