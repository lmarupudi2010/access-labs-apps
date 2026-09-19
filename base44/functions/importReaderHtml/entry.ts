import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

// One-time import of per-story self-contained reader HTML payloads.
// Accepts a short-lived signed URL to a private JSON bundle, upserts ONE
// BookPage (pageNumber: 0, readerHtml) per book, and never touches other
// BookPage records. Admin-only. Nothing is stored from the URL itself.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden — admin only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const bundleUrl = body && body.bundleUrl;
    if (!bundleUrl || typeof bundleUrl !== 'string') {
      return Response.json({ error: 'bundleUrl is required' }, { status: 400 });
    }
    let parsed;
    try { parsed = new URL(bundleUrl); } catch {
      return Response.json({ error: 'Invalid bundleUrl' }, { status: 400 });
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return Response.json({ error: 'bundleUrl must be an http(s) URL' }, { status: 400 });
    }

    const resp = await fetch(bundleUrl);
    if (!resp.ok) return Response.json({ error: 'Failed to fetch bundle: ' + resp.status }, { status: 502 });
    const bundle = await resp.json();
    if (!bundle || typeof bundle !== 'object' || !Array.isArray(bundle.books)) {
      return Response.json({ error: 'Bundle must be an object with a books array' }, { status: 400 });
    }

    // Validate bookIds against existing Books to avoid orphan BookPage records.
    const allBooks = await base44.asServiceRole.entities.Book.list(null, 500);
    const validBookIds = new Set(allBooks.map((b) => b.id));

    let processed = 0, created = 0, updated = 0, failed = 0;
    const failures = [];

    for (const entry of bundle.books) {
      processed++;
      const bookId = entry && entry.bookId;
      const html = entry && entry.html;
      if (!bookId || typeof bookId !== 'string') {
        failed++; failures.push({ index: processed - 1, reason: 'missing_bookId' });
        continue;
      }
      if (!validBookIds.has(bookId)) {
        failed++; failures.push({ bookId, title: entry.title, reason: 'book_not_found' });
        continue;
      }
      if (typeof html !== 'string' || html.length === 0) {
        failed++; failures.push({ bookId, title: entry.title, reason: 'empty_html' });
        continue;
      }
      try {
        // Upsert the single pageNumber:0 reader record for this book.
        const existing = await base44.asServiceRole.entities.BookPage.filter(
          { bookId, pageNumber: 0 }, null, 1
        );
        if (existing && existing.length > 0) {
          await base44.asServiceRole.entities.BookPage.update(existing[0].id, {
            readerHtml: html, isPublished: true,
          });
          updated++;
        } else {
          await base44.asServiceRole.entities.BookPage.create({
            bookId, pageNumber: 0, readerHtml: html, isPublished: true,
          });
          created++;
        }
      } catch (e) {
        failed++;
        failures.push({ bookId, title: entry.title, reason: (e && e.message) || 'unknown_error' });
      }
    }

    return Response.json({
      processed,
      created,
      updated,
      failed,
      failures,
      version: bundle.version || null,
      generated: bundle.generated || null,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}