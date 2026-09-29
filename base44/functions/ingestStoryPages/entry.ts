// ingestStoryPages: creates positive-numbered BookPage records (READ TO ME spreads)
// for one book from a public JSON payload URL.
// Body: { bookId: string, pagesUrl: string }
// The pagesUrl must return a JSON array of { pageNumber, pageText, illustrationUrl }.
// Idempotent: existing positive pages for the book are listed first and skipped,
// so re-running never duplicates records. Flip-reader chunks (0/-1/-2) untouched.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.49";
import { isSafeExternalUrl } from "../../shared/ssrfGuard.ts";

export default async function (req: Request): Promise<Response> {
  const base44 = createClientFromRequest(req);

  // Admin-only maintenance import. This function fetches a caller-supplied URL
  // from inside the runtime, so an anonymous or non-admin caller must never
  // reach the fetch below.
  const user = await base44.auth.me().catch(() => null);
  if (!user || user.role !== "admin") {
    return new Response(
      JSON.stringify({ error: "Forbidden — admin only" }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  let body: { bookId?: string; pagesUrl?: string } = {};
  try { body = await req.json(); } catch { /* ignore */ }

  const bookId = body.bookId;
  const pagesUrl = body.pagesUrl;
  if (!bookId || !pagesUrl) {
    return new Response(
      JSON.stringify({ error: "bookId and pagesUrl are required" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Reject private/loopback/link-local/cloud-metadata targets before fetching.
  if (!isSafeExternalUrl(pagesUrl)) {
    return new Response(
      JSON.stringify({ error: "pagesUrl must be a public http(s) URL" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    const res = await fetch(pagesUrl);
    if (!res.ok) {
      return new Response(
        JSON.stringify({ error: `payload fetch failed: ${res.status}` }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }
    const pages: any[] = await res.json();
    if (!Array.isArray(pages)) {
      return new Response(
        JSON.stringify({ error: "payload is not a JSON array" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // existing positive page numbers for idempotency
    let existingPages: any[] = [];
    try {
      existingPages = await base44.entities.BookPage.filter({ bookId });
    } catch {
      existingPages = [];
    }
    const existingNumbers = new Set(
      (existingPages || [])
        .map((p: any) => p.pageNumber)
        .filter((n: any) => typeof n === "number" && n >= 1)
    );

    let created = 0;
    let skipped = 0;
    const errors: any[] = [];
    for (const p of pages) {
      const n = p.pageNumber;
      if (typeof n !== "number" || n < 1 || !p.pageText) { skipped++; continue; }
      if (existingNumbers.has(n)) { skipped++; continue; }
      try {
        await base44.entities.BookPage.create({
          bookId,
          pageNumber: n,
          pageText: p.pageText,
          illustrationUrl: p.illustrationUrl || null,
        });
        existingNumbers.add(n);
        created++;
      } catch (e: any) {
        errors.push({ pageNumber: n, error: String(e && e.message ? e.message : e) });
      }
    }

    return new Response(
      JSON.stringify({ bookId, payloadPages: pages.length, created, skipped, errors: errors.slice(0, 10) }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: String(e && e.message ? e.message : e) }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}