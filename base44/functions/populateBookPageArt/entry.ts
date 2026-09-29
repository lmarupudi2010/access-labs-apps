import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Populate per-page art for books that have none stored yet.
//
// Source of truth: each book's Read-Along HTML in the Drive intake tree. Those
// files embed the book's own per-page payload — `pages: [{ img, text }]` (or a
// bare array) where `img` is a base64 image data URI and `text` is that page's
// story text. For every payload row we store { pageNumber, pageText } and, when
// that same row carries an image, upload the image to public storage and store
// its URL as illustrationUrl. So:
//   * getBookSpreads returns a real illustration per pageNumber, and
//   * the spread reader pairs that illustration with the same page's text.
//
// Pairing is by construction: payload order defines pageNumber, and a page's
// text and image always come from the same payload row.
//
// A row with text but no image still becomes a page (text only) so no story
// text is ever lost — those pages simply fall back to the centred-text spread.
//
// Admin-only. Chunk records (pageNumber <= 0, readerHtml) are never touched.
// For a book that already had its own story pages, only the missing
// illustrationUrl is filled in, matched by text; `rebuild` is required to
// replace pages this function previously created itself.

const MIN_IMG_CHARS = 800;
const MAX_PAGES = 200;
const UPLOAD_CONCURRENCY = 6;
const IMAGE_KEYS = ['img', 'image', 'imageUrl', 'src', 'illustrationUrl', 'art'];

const key = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const normText = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

// --- read-along payload parsing ---------------------------------------------

function scanBalanced(text, start) {
  const open = text[start];
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if (c === open) depth++;
    else if (c === close) {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function isPageArray(v) {
  return Array.isArray(v) && v.length > 0 && v[0] && typeof v[0] === 'object' && IMAGE_KEYS.some((k) => k in v[0]);
}

// Find the first array of page objects, descending a couple of levels so a
// payload nested under a key (or under a list of stories) is still found.
function findPageArray(value, depth = 0) {
  if (depth > 3 || value == null) return null;
  if (isPageArray(value)) return value;
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findPageArray(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if (typeof value === 'object') {
    for (const v of Object.values(value)) {
      const hit = findPageArray(v, depth + 1);
      if (hit) return hit;
    }
  }
  return null;
}

function extractPages(html) {
  const re = /=\s*([\[{])/g;
  let m;
  let attempts = 0;
  while ((m = re.exec(html)) && attempts < 10) {
    attempts++;
    const slice = scanBalanced(html, m.index + m[0].length - 1);
    if (!slice || slice.length < 500) continue;
    let parsed = null;
    try { parsed = JSON.parse(slice); } catch { continue; }
    const pages = findPageArray(parsed);
    if (pages && pages.length) return pages;
  }
  return null;
}

const textOf = (row) => {
  for (const k of ['text', 'pageText', 'body', 'content']) {
    const v = row && row[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
};

const imgOf = (row) => {
  for (const k of IMAGE_KEYS) {
    const v = row && row[k];
    if (typeof v === 'string' && v.length >= MIN_IMG_CHARS) return v;
  }
  return '';
};

// Decode a payload image and identify its real format from magic bytes.
function decodeImage(raw) {
  let b64 = String(raw || '');
  const at = b64.indexOf('base64,');
  if (at >= 0) b64 = b64.slice(at + 7);
  if (b64.length < MIN_IMG_CHARS) return null;
  let bin = '';
  try { bin = atob(b64); } catch { return null; }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  let type = null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) type = { mime: 'image/jpeg', ext: 'jpg' };
  else if (bytes[0] === 0x89 && bytes[1] === 0x50) type = { mime: 'image/png', ext: 'png' };
  else if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57) type = { mime: 'image/webp', ext: 'webp' };
  else if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) type = { mime: 'image/gif', ext: 'gif' };
  if (!type) return null;
  return { bytes, mime: type.mime, ext: type.ext };
}

// --- drive helpers -----------------------------------------------------------

async function driveHtmlFiles(auth) {
  const params = new URLSearchParams({
    q: 'trashed=false',
    fields: 'files(id,name,parents,mimeType),nextPageToken',
    pageSize: '1000',
  });
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, { headers: auth });
  if (!res.ok) throw new Error(`Drive list failed (${res.status})`);
  const json = await res.json();
  return (json.files || []).filter((f) => /read.?along\.html$/i.test(f.name || ''));
}

function intakeNumber(file, byId) {
  let cur = file;
  for (let i = 0; i < 6 && cur; i++) {
    const m = String(cur.name || '').match(/^(\d{3})[_\s-]/);
    if (m) return m[1];
    cur = cur.parents && cur.parents[0] ? byId.get(cur.parents[0]) : null;
  }
  return null;
}

// Pick the read-along HTML that belongs to a book: exact intake-folder number
// first, then the strongest title-word overlap.
function pickHtmlFor(files, byId, spec) {
  const numbered = spec.number ? files.filter((f) => intakeNumber(f, byId) === spec.number) : [];
  if (numbered.length) return numbered[0];
  const words = String(spec.title || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3)
    .slice(0, 12);
  if (!words.length) return null;
  let best = null;
  let bestScore = 0;
  for (const f of files) {
    const k = key(f.name);
    const score = words.filter((w) => k.includes(w)).length / words.length;
    if (score > bestScore) { bestScore = score; best = f; }
  }
  return bestScore >= 0.6 ? best : null;
}

async function driveText(auth, id) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { headers: auth });
  return res.ok ? await res.text() : '';
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const i = cursor++;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden — admin only' }, { status: 403 });

    const body = (await req.json().catch(() => ({}))) || {};
    const specs = Array.isArray(body.books) ? body.books.slice(0, 12) : [];
    if (!specs.length) return Response.json({ error: 'books required' }, { status: 400 });
    const rebuild = !!body.rebuild;
    const dryRun = !!body.dryRun;
    const maxPages = Math.min(MAX_PAGES, Number(body.maxPages) > 0 ? Number(body.maxPages) : MAX_PAGES);

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const htmlFiles = await driveHtmlFiles(auth);
    const byId = new Map(htmlFiles.map((f) => [f.id, f]));

    const results = [];
    for (const spec of specs) {
      const entry = { bookId: spec.bookId, title: spec.title, number: spec.number || null };
      try {
        const book = await base44.asServiceRole.entities.Book.get(spec.bookId).catch(() => null);
        if (!book) {
          results.push({ ...entry, error: 'book not found' });
          continue;
        }
        const match = pickHtmlFor(htmlFiles, byId, { title: book.title, number: spec.number });
        if (!match) {
          results.push({ ...entry, title: book.title, error: 'no read-along html found' });
          continue;
        }
        const html = await driveText(auth, match.id);
        const payload = extractPages(html);
        if (!payload) {
          results.push({ ...entry, title: book.title, html: match.name, error: 'no per-page payload' });
          continue;
        }

        // One row per payload entry that carries story text — in payload order.
        const rows = payload.slice(0, maxPages).map((row) => ({ text: textOf(row), img: imgOf(row) })).filter((r) => r.text);

        const existing = await base44.asServiceRole.entities.BookPage.filter({ bookId: spec.bookId }, null, 1000);
        const priorStoryPages = (existing || []).filter((p) => (p.pageNumber || 0) > 0);

        if (!rows.length) {
          results.push({ ...entry, title: book.title, html: match.name, payloadPages: payload.length, error: 'no story text in payload' });
          continue;
        }
        if (dryRun) {
          results.push({
            ...entry,
            title: book.title,
            html: match.name,
            payloadPages: payload.length,
            textRows: rows.length,
            rowsWithImage: rows.filter((r) => r.img).length,
            existingStoryPages: priorStoryPages.length,
            dryRun: true,
          });
          continue;
        }

        // A book keeping its own authored pages only gets the missing art.
        const useExisting = priorStoryPages.length > 0 && !rebuild;
        if (useExisting) {
          const byText = new Map();
          for (const p of priorStoryPages) byText.set(normText(p.pageText), p);
          const targets = rows.filter((r) => r.img && byText.has(normText(r.text)) && !byText.get(normText(r.text)).illustrationUrl);
          const urls = await mapLimit(targets, UPLOAD_CONCURRENCY, (r, i) => uploadPageImage(base44, book.title, i + 1, r.img));
          const updates = [];
          targets.forEach((r, i) => {
            const url = urls[i];
            if (url) updates.push({ id: byText.get(normText(r.text)).id, illustrationUrl: url });
          });
          if (updates.length) await base44.asServiceRole.entities.BookPage.bulkUpdate(updates);
          results.push({
            ...entry,
            title: book.title,
            html: match.name,
            payloadPages: payload.length,
            textRows: rows.length,
            updatedPages: updates.length,
            createdPages: 0,
          });
          // Story pages already existed (e.g. Maya's Magic Manners) and are left intact.
          if (priorStoryPages.some((p) => !p.illustrationUrl)) {
            results[results.length - 1].unmatchedTextPages = priorStoryPages.filter((p) => !p.illustrationUrl).length;
          }
          continue;
        }

        // Otherwise the payload defines the page set: rebuild it so pageNumber,
        // text and art stay in lockstep (idempotent re-runs).
        if (rebuild && priorStoryPages.length) {
          await base44.asServiceRole.entities.BookPage.deleteMany({ bookId: spec.bookId, pageNumber: { $gt: 0 } });
        }

        const urls = await mapLimit(rows, UPLOAD_CONCURRENCY, (r, i) => (r.img ? uploadPageImage(base44, book.title, i + 1, r.img) : Promise.resolve(null)));
        const created = [];
        rows.forEach((r, i) => {
          created.push({
            bookId: spec.bookId,
            pageNumber: created.length + 1,
            pageText: r.text,
            illustrationUrl: urls[i] || '',
            isPublished: true,
          });
        });
        if (created.length) await base44.asServiceRole.entities.BookPage.bulkCreate(created);

        const dropped = priorStoryPages.length && rebuild ? priorStoryPages.length : 0;
        results.push({
          ...entry,
          title: book.title,
          html: match.name,
          payloadPages: payload.length,
          textRows: rows.length,
          withArt: created.filter((c) => c.illustrationUrl).length,
          textOnlyPages: created.filter((c) => !c.illustrationUrl).length,
          replacedPages: dropped,
          createdPages: created.length,
        });
      } catch (e) {
        results.push({ ...entry, error: String(e && e.message ? e.message : e) });
      }
    }

    return Response.json({ ok: true, results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

// Upload one payload image to public storage; null when the bytes aren't a
// supported image or the upload fails (the page then stays text-only).
async function uploadPageImage(base44, title, pageNumber, raw) {
  try {
    const img = decodeImage(raw);
    if (!img) return null;
    const name = `${key(title).slice(0, 40)}-page-${pageNumber}.${img.ext}`;
    const file = new File([img.bytes], name, { type: img.mime });
    const up = await base44.asServiceRole.integrations.Core.UploadPublicFile({ file });
    return up && up.file_url ? up.file_url : null;
  } catch {
    return null;
  }
}