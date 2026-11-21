import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { uploadPublicAsset, assetKey } from '../../shared/r2Storage.ts';
import { internalError } from '../../shared/internalError.ts';

// Attach figures to a book's existing reader pages, in place.
//
// Source: a JSON file at `figuresUrl` holding [{ pageNumber, alt, dataUri }],
// where each dataUri is a base64 image. For every entry the image is decoded,
// uploaded to the app's public storage, and written onto the BookPage that
// already exists for that bookId + pageNumber as illustrationUrl, with its
// `alt` stored as illustration_alt.
//
// Update only: a page that does not exist is reported as missing, never
// created. No page is deleted or renumbered, and pageText, narrationUrl and the
// word/sentence timings are left exactly as they are.
//
// Admin-only, because it writes illustrations onto published book pages.

const MAX_FIGURES = 400;
const MAX_SOURCE_BYTES = 30 * 1024 * 1024;
const CONCURRENCY = 6;

// Identify the image's real format from its magic bytes, so a mislabelled data
// URI still uploads with the right content type and extension.
function sniffImage(bytes, declared) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return { mime: 'image/jpeg', ext: 'jpg' };
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return { mime: 'image/png', ext: 'png' };
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57) return { mime: 'image/webp', ext: 'webp' };
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return { mime: 'image/gif', ext: 'gif' };
  const m = String(declared || '').toLowerCase();
  if (m.startsWith('image/')) {
    const ext = m.slice(6).split(';')[0].replace(/[^a-z0-9]/g, '');
    if (ext) return { mime: m, ext: ext === 'jpeg' ? 'jpg' : ext };
  }
  return null;
}

// Decode a `data:image/...;base64,...` URI (a bare base64 string is accepted
// too) into bytes plus its real type.
function decodeDataUri(raw) {
  const s = String(raw || '');
  let b64 = s;
  let declared = '';
  if (/^data:/i.test(s)) {
    const comma = s.indexOf(',');
    if (comma < 0) return null;
    declared = s.slice(5, comma).split(';')[0].trim();
    b64 = s.slice(comma + 1);
  }
  b64 = b64.replace(/\s+/g, '');
  if (!b64) return null;
  let bin = '';
  try {
    bin = atob(b64);
  } catch {
    return null;
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const kind = sniffImage(bytes, declared);
  if (!kind) return null;
  return { bytes, mime: kind.mime, ext: kind.ext };
}

const errorText = (e) => String((e && e.message) || e);

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden — admin only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const bookId = String(body.bookId || '').trim();
    const figuresUrl = String(body.figuresUrl || '').trim();
    if (!bookId || !figuresUrl) {
      return Response.json({ error: 'bookId and figuresUrl are required' }, { status: 400 });
    }
    if (!/^https:\/\//i.test(figuresUrl)) {
      return Response.json({ error: 'figuresUrl must be https' }, { status: 400 });
    }

    const book = await base44.asServiceRole.entities.Book.get(bookId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });

    const res = await fetch(figuresUrl, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) return Response.json({ error: `Figures source returned ${res.status}` }, { status: 502 });
    const text = await res.text();
    if (text.length > MAX_SOURCE_BYTES) {
      return Response.json({ error: 'Figures source is too large' }, { status: 413 });
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return Response.json({ error: 'Figures source is not valid JSON' }, { status: 422 });
    }
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.figures) ? parsed.figures : null;
    if (!list) return Response.json({ error: 'Figures source must be an array' }, { status: 422 });

    const figures = [];
    const errors = [];
    for (const item of list.slice(0, MAX_FIGURES)) {
      const pageNumber = Number(item && item.pageNumber);
      if (!Number.isInteger(pageNumber) || pageNumber < 1) {
        errors.push({ pageNumber: item && item.pageNumber, error: 'Invalid page number' });
        continue;
      }
      if (!item || !item.dataUri) {
        errors.push({ pageNumber, error: 'No image data' });
        continue;
      }
      figures.push({ pageNumber, alt: String(item.alt || '').trim(), dataUri: item.dataUri });
    }

    // The pages this book already has, by page number. Nothing is created here.
    const found = await base44.asServiceRole.entities.BookPage.filter({ bookId }, 'pageNumber', 1000);
    const rows = Array.isArray(found) ? found : found.items || [];
    const pageByNumber = new Map(rows.map((row) => [Number(row.pageNumber), row]));

    const slug = book.slug || bookId;
    const patches = [];
    let failed = errors.length;

    for (let i = 0; i < figures.length; i += CONCURRENCY) {
      const batch = figures.slice(i, i + CONCURRENCY);
      const settled = await Promise.allSettled(
        batch.map(async (figure) => {
          const page = pageByNumber.get(figure.pageNumber);
          if (!page) throw new Error('No page with that number in this book');
          const image = decodeDataUri(figure.dataUri);
          if (!image) throw new Error('Image data is not a supported image');
          const name = `figure-${String(figure.pageNumber).padStart(3, '0')}.${image.ext}`;
          const url = await uploadPublicAsset(assetKey('books', slug, 'figures', name), image.bytes, image.mime);
          return { id: page.id, illustrationUrl: url, illustration_alt: figure.alt };
        })
      );
      settled.forEach((outcome, index) => {
        const pageNumber = batch[index].pageNumber;
        if (outcome.status === 'fulfilled') patches.push({ pageNumber, patch: outcome.value });
        else {
          failed++;
          errors.push({ pageNumber, error: errorText(outcome.reason) });
        }
      });
    }

    // One bulk update writes both fields on each page and nothing else.
    let updated = 0;
    for (let i = 0; i < patches.length; i += 100) {
      const chunk = patches.slice(i, i + 100);
      try {
        await base44.asServiceRole.entities.BookPage.bulkUpdate(chunk.map((item) => item.patch));
        updated += chunk.length;
      } catch (error) {
        failed += chunk.length;
        chunk.forEach((item) => errors.push({ pageNumber: item.pageNumber, error: errorText(error) }));
        console.log('attachBookIllustrations update failed', bookId, i, errorText(error));
      }
    }

    console.log(
      'attachBookIllustrations',
      bookId,
      'figures',
      figures.length,
      'updated',
      updated,
      'failed',
      failed
    );

    return Response.json({
      bookId,
      bookTitle: book.title,
      figures: figures.length,
      updated,
      failed,
      errors: errors.slice(0, 50),
    });
  } catch (error) {
    return internalError(error, 'attachBookIllustrations');
  }
}