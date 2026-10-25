import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { isSafeExternalUrl } from '../../shared/ssrfGuard.ts';

const MAX_CHUNK = 19000;

// One-time import of per-story self-contained reader HTML payloads.
// v2 chunked contract: { version: 2, chunked: true, books: [{ bookId, title,
// slug, chunks: [c1, c2, ...] }] }. Chunk k (1-based) lands on BookPage
// pageNumber = (k==1 ? 0 : -(k-1)) — i.e. 0, -1, -2, ... Stale pageNumber < 0
// records for each book are deleted before writing so re-imports leave no
// orphans. Per-page text records (pageNumber >= 1) are never touched. Chunks
// are stored verbatim (never truncated); an oversize chunk fails the book.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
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
    if (!isSafeExternalUrl(bundleUrl)) {
      return Response.json({ error: 'bundleUrl must not point to a private or internal address' }, { status: 400 });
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

    let processed = 0, created = 0, updated = 0, deletedChunks = 0, failed = 0;
    const failures = [];

    for (const entry of bundle.books) {
      processed++;
      const bookId = entry && entry.bookId;
      const chunks = entry && entry.chunks;
      if (!bookId || typeof bookId !== 'string') {
        failed++; failures.push({ index: processed - 1, reason: 'missing_bookId' });
        continue;
      }
      if (!validBookIds.has(bookId)) {
        failed++; failures.push({ bookId, title: entry.title, reason: 'book_not_found' });
        continue;
      }
      if (!Array.isArray(chunks) || chunks.length === 0) {
        failed++; failures.push({ bookId, title: entry.title, reason: 'no_chunks' });
        continue;
      }
      // Validate chunk sizes — never truncate; fail the book instead.
      let badChunk = null;
      for (let i = 0; i < chunks.length; i++) {
        if (typeof chunks[i] !== 'string' || chunks[i].length === 0) {
          badChunk = { index: i, reason: 'empty_or_non_string_chunk' }; break;
        }
        if (chunks[i].length > MAX_CHUNK) {
          badChunk = { index: i, len: chunks[i].length, reason: 'chunk_exceeds_limit' }; break;
        }
      }
      if (badChunk) {
        failed++; failures.push({ bookId, title: entry.title, reason: badChunk.reason, detail: badChunk });
        continue;
      }

      try {
        // 1. Delete existing chunk records (pageNumber < 0) for this book so
        //    re-imports never leave stale chunks behind.
        const stale = await base44.asServiceRole.entities.BookPage.filter(
          { bookId, pageNumber: { $lt: 0 } }
        );
        if (stale && stale.length > 0) {
          await base44.asServiceRole.entities.BookPage.deleteMany(
            { bookId, pageNumber: { $lt: 0 } }
          );
          deletedChunks += stale.length;
        }

        // 2. Upsert chunk 0 -> pageNumber 0.
        const existing = await base44.asServiceRole.entities.BookPage.filter(
          { bookId, pageNumber: 0 }, null, 1
        );
        if (existing && existing.length > 0) {
          await base44.asServiceRole.entities.BookPage.update(existing[0].id, {
            readerHtml: chunks[0], isPublished: true,
          });
          updated++;
        } else {
          await base44.asServiceRole.entities.BookPage.create({
            bookId, pageNumber: 0, readerHtml: chunks[0], isPublished: true,
          });
          created++;
        }

        // 3. Additional chunks -> pageNumber -1, -2, ...
        for (let i = 1; i < chunks.length; i++) {
          await base44.asServiceRole.entities.BookPage.create({
            bookId, pageNumber: -i, readerHtml: chunks[i], isPublished: true,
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
      deletedChunks,
      failed,
      failures,
      version: bundle.version || null,
      chunked: bundle.chunked || false,
    });
  } catch (error) {
    return internalError(error, "importReaderHtml");
  }
}