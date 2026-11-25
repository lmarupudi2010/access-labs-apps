import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { uploadPublicAsset, assetKey } from '../../shared/r2Storage.ts';

// Populate per-page art for books that have none stored yet.
//
// Source of truth: each book's Read-Along HTML in the Drive intake tree. Those
// files embed the book's own per-page payload — `pages: [{ img, text }]` (or a
// bare array) where `img` is a base64 image data URI and `text` is that page's
// story text. For every payload row we store { pageNumber, pageText } and, when
// that same row carries an image or an audio clip, upload it to R2 public
// storage and store its URL as illustrationUrl / narrationUrl. So:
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
const AUDIO_KEYS = ['audio', 'audioUrl', 'audioData', 'narration', 'narrationUrl', 'voice', 'mp3'];
// A data-uri clip is already self-describing; a bare base64 blob has to be
// large enough to be a real clip before we sniff it.
const MIN_AUDIO_CHARS = 400;
const MIN_AUDIO_B64_CHARS = 4000;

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
    if (pages && pages.length) return resolveIndexedImages(pages, html);
  }
  return null;
}

// Some readers keep the pictures in a separate `const IMGS = [...]` list and
// each page names its picture by position (`img: 0`). Resolve those to the data
// URI itself, so the page stores the illustration it belongs to.
function resolveIndexedImages(pages, html) {
  if (!pages.some((p) => p && typeof p.img === 'number')) return pages;
  const imgs = parseJsonAfter(html, 'const IMGS', '[') || parseJsonAfter(html, 'IMGS =', '[');
  if (!Array.isArray(imgs)) return pages;
  return pages.map((p) => {
    if (!p || typeof p.img !== 'number') return p;
    const src = imgs[p.img];
    return typeof src === 'string' ? { ...p, img: src } : p;
  });
}

function parseJsonAfter(text, marker, openChar) {
  const at = text.indexOf(marker);
  if (at < 0) return null;
  const start = text.indexOf(openChar, at + marker.length);
  if (start < 0) return null;
  const slice = scanBalanced(text, start);
  if (!slice) return null;
  try { return JSON.parse(slice); } catch { return null; }
}

// A second reader-file shape, used by the picture-book readers built from a
// page plan: the words live in a `const BOOK = { stories: [{ pages: [...] }] }`
// payload whose pages name their picture by file name ("V03-S05-1.png"), and
// the pictures themselves sit in a separate `window.RFM_IMG = { key: dataUri }`
// map. There is no inline `pages: [{ img }]` payload in those files, which is
// why they used to come back as "no per-page payload" and keep no art.
function extractRfmPages(html, title) {
  const images = parseJsonAfter(html, 'RFM_IMG', '{');
  const book = parseJsonAfter(html, 'const BOOK', '{') || parseJsonAfter(html, 'BOOK =', '{');
  if (!images || !book || !Array.isArray(book.stories)) return null;

  const wanted = key(title);
  const byTitle = wanted
    ? book.stories.find((s) => {
        const name = key(s && s.title);
        return name && (name === wanted || wanted.includes(name) || name.includes(wanted));
      })
    : null;
  const story = byTitle || book.stories[0];
  const pages = Array.isArray(story && story.pages) ? story.pages : [];
  if (!pages.length) return null;

  const rows = pages.map((p) => {
    const file = String((p && p.file) || '');
    const base = file.replace(/\.[a-z0-9]+$/i, '').toLowerCase();
    const img = images[base] || images[file] || images[String((p && p.key) || '')] || '';
    const paras = Array.isArray(p && p.paras)
      ? p.paras.filter((x) => typeof x === 'string' && x.trim())
      : [];
    return { text: paras.join('\n\n'), img, audio: '', alt: (p && p.alt) || '' };
  });
  return rows.some((r) => r.img || r.text) ? rows : null;
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

// A third reader-file shape: the pages are already markup — one
// `<div class="page" data-type="scene">` per story page, each holding its
// picture in `<div class="art"><img src="data:…">` and its words in
// `<div class="text">`. There is no JavaScript payload at all, so these files
// came back as "no per-page payload" and the book was left with no pages.
function extractHtmlPages(html) {
  const chunks = String(html || '').split(/<div class="page"/i).slice(1);
  if (!chunks.length) return null;
  const rows = [];
  for (const chunk of chunks) {
    const type = (chunk.match(/data-type="([a-z]+)"/i) || [])[1] || '';
    if (type && type !== 'scene') continue;
    const img = (chunk.match(/<img[^>]+src="(data:image\/[a-z]+;base64,[^"]+)"/i) || [])[1] || '';
    const alt = (chunk.match(/<img[^>]+alt="([^"]*)"/i) || [])[1] || '';
    const textBlock = (chunk.match(/<div class="text">([\s\S]*?)<\/div>/i) || [])[1] || '';
    const text = decodeHtml(textBlock);
    if (img || text) rows.push({ text, img, audio: '', alt: decodeHtml(alt) });
  }
  return rows.length ? rows : null;
}

// A fourth reader-file shape: the classroom `Read-to-Myself` file, which holds one
// `<div class="pg">` per page with the page picture inside it. These files carry no
// separate page text — the words are part of the artwork — so a page read from here
// keeps its illustration and reports an empty text; a dry run says so through
// `rowsWithText`, so nothing is rebuilt on a set of picture-only pages by accident.
function extractPgPages(html) {
  const chunks = String(html || '').split(/<div class="pg/i).slice(1);
  if (!chunks.length) return null;
  const rows = [];
  for (const chunk of chunks) {
    const img = (chunk.match(/<img[^>]+src="(data:image\/[a-z]+;base64,[^"]+)"/i) || [])[1] || '';
    const alt = (chunk.match(/<img[^>]+alt="([^"]*)"/i) || [])[1] || '';
    if (!img) continue;
    rows.push({ text: '', img, audio: '', alt: decodeHtml(alt) });
  }
  return rows.length ? rows : null;
}

const textOf = (row) => {
  // `html` is the newer reader's page markup (already the shape BookPage.pageText
  // stores), so it counts as story text just like a plain `text` field; `paras`
  // is that same reader's paragraph list.
  for (const k of ['text', 'pageText', 'body', 'content', 'html', 'paras', 'paragraphs', 'lines']) {
    const v = row && row[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (Array.isArray(v)) {
      const joined = v.filter((x) => typeof x === 'string' && x.trim()).join('\n\n').trim();
      if (joined) return joined;
    }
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

// A row's audio clip: a `data:audio/...` uri, or a bare base64 blob big enough
// to be a narration clip. Links and short strings are ignored.
const audioOf = (row) => {
  for (const k of AUDIO_KEYS) {
    const v = row && row[k];
    if (typeof v !== 'string') continue;
    if (/^data:audio\//i.test(v)) {
      if (v.length >= MIN_AUDIO_CHARS) return v;
      continue;
    }
    if (/^data:/i.test(v)) continue;
    if (v.length >= MIN_AUDIO_B64_CHARS && /^[A-Za-z0-9+/=\s]+$/.test(v.slice(0, 500))) return v;
  }
  return '';
};

function audioKind(bytes, mime) {
  const m = String(mime || '').toLowerCase();
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return { mime: 'audio/mpeg', ext: 'mp3' };
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return { mime: 'audio/mpeg', ext: 'mp3' };
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57) {
    return { mime: 'audio/wav', ext: 'wav' };
  }
  if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67) return { mime: 'audio/ogg', ext: 'ogg' };
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return { mime: 'audio/mp4', ext: 'm4a' };
  }
  if (m.startsWith('audio/')) {
    const ext = m.slice(6).split(';')[0].replace(/[^a-z0-9]/g, '');
    if (ext) return { mime: m, ext: ext === 'mpeg' ? 'mp3' : ext };
  }
  return null;
}

// Decode a narration clip and identify its real format.
function decodeAudio(raw) {
  const s = String(raw || '');
  let mime = '';
  let b64 = s;
  const at = s.indexOf('base64,');
  if (/^data:/i.test(s)) {
    const comma = s.indexOf(',');
    if (comma > 0) mime = s.slice(5, comma).split(';')[0].trim();
  }
  if (at >= 0) b64 = s.slice(at + 7);
  b64 = b64.replace(/\s+/g, '');
  if (b64.length < MIN_AUDIO_CHARS) return null;
  let bin = '';
  try { bin = atob(b64); } catch { return null; }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const kind = audioKind(bytes, mime);
  if (!kind) return null;
  return { bytes, mime: kind.mime, ext: kind.ext };
}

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

// Every illustrated reader HTML in the Drive, across all pages of the listing.
// The intake tree holds far more than one page of files (tens of thousands), so
// a single page of results would silently miss the newest titles — which is
// exactly how a fresh upload ended up with text-only pages.
async function driveHtmlFiles(auth) {
  const all = [];
  let pageToken = null;
  for (let page = 0; page < 40; page++) {
    const params = new URLSearchParams({
      q: 'trashed=false',
      fields: 'files(id,name,parents,mimeType),nextPageToken',
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, { headers: auth });
    if (!res.ok) throw new Error(`Drive list failed (${res.status})`);
    const json = await res.json();
    all.push(...(json.files || []));
    pageToken = json.nextPageToken || null;
    if (!pageToken) break;
  }
  // The illustrated reader ships under three names: the older `..._ReadAlong.html`,
  // the newer `..._Read-for-Me.html`, and the classroom `..._Read-to-Myself.html`
  // that some folders carry instead. All three are accepted here; the payload
  // readers below decide what each one actually holds, and a file with no usable
  // pages simply reports that rather than writing anything.
  // `all` keeps the folders too, so a book can still be matched by the number of
  // the intake folder its reader file sits in.
  return {
    all,
    html: all.filter((f) => /(read.?along|read.?for.?me|read.?to.?myself)\.html$/i.test(f.name || '')),
  };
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
  // Every significant word counts, including short ones ("fly", "box", "can"):
  // leaving them out let a one-word overlap ("maybe") win, which paired a book
  // with another title's reader file.
  const words = String(spec.title || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2)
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
    const { all: driveFiles, html: htmlFiles } = await driveHtmlFiles(auth);
    // Every file, not only the readers: the folder walk that resolves an intake
    // number needs the folders in this map as well.
    const byId = new Map(driveFiles.map((f) => [f.id, f]));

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
        const payload =
          extractPages(html) ||
          extractRfmPages(html, book.title) ||
          extractHtmlPages(html) ||
          extractPgPages(html);
        if (!payload) {
          results.push({ ...entry, title: book.title, html: match.name, error: 'no per-page payload' });
          continue;
        }

        // One row per payload entry that carries story text — in payload order.
        const rows = payload
          .slice(0, maxPages)
          .map((row) => ({
            text: textOf(row),
            img: imgOf(row),
            audio: audioOf(row),
            alt: String(row.alt || '').trim(),
          }))
          // A page that carries only a picture is still a page of the book (a
          // cover, a wordless spread). Dropping it would shift every page after it.
          .filter((r) => r.text || r.img);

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
            rowsWithText: rows.filter((r) => r.text).length,
            rowsWithImage: rows.filter((r) => r.img).length,
            rowsWithAudio: rows.filter((r) => r.audio).length,
            existingStoryPages: priorStoryPages.length,
            dryRun: true,
          });
          continue;
        }

        const slug = book.slug || key(book.title).slice(0, 60);

        // A book keeping its own authored pages only gets the missing art.
        const useExisting = priorStoryPages.length > 0 && !rebuild;
        if (useExisting) {
          const ordered = [...priorStoryPages].sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
          const byText = new Map();
          for (const p of ordered) byText.set(normText(p.pageText), p);
          // Pair each payload row with its page. Matching on the story text is the
          // strongest signal, but the back matter (title page, glossary, word bank,
          // discussion page, parent guide, back cover) is stored with different
          // markup than the payload carries, so it never matches on text and those
          // pages were left with no art. When the payload and the stored pages are
          // the same length, a row's own position decides the pages text could not
          // match, so every page gets the illustration that belongs to it.
          const paired = rows.map((r, i) => ({ r, page: byText.get(normText(r.text)) || null, i }));
          if (ordered.length === rows.length) {
            paired.forEach((pair) => {
              if (!pair.page) pair.page = ordered[pair.i] || null;
            });
          }
          const targets = paired
            .filter((t) => t.page && ((t.r.img && !t.page.illustrationUrl) || (t.r.audio && !t.page.narrationUrl)));
          const uploads = await mapLimit(targets, UPLOAD_CONCURRENCY, async (t) => ({
            id: t.page.id,
            pageNumber: t.page.pageNumber,
            illustrationUrl: t.r.img && !t.page.illustrationUrl ? await uploadPageArt(slug, t.page.pageNumber, t.r.img) : null,
            narrationUrl: t.r.audio && !t.page.narrationUrl ? await uploadPageNarration(slug, t.page.pageNumber, t.r.audio) : null,
            alt: t.r.alt && !t.page.illustration_alt ? t.r.alt : '',
          }));
          const updates = [];
          for (const u of uploads) {
            const patch = { id: u.id };
            if (u.illustrationUrl) patch.illustrationUrl = u.illustrationUrl;
            if (u.narrationUrl) patch.narrationUrl = u.narrationUrl;
            if (u.alt) patch.illustration_alt = u.alt;
            if (Object.keys(patch).length > 1) updates.push(patch);
          }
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

        const urls = await mapLimit(rows, UPLOAD_CONCURRENCY, (r, i) => (r.img ? uploadPageArt(slug, i + 1, r.img) : Promise.resolve(null)));
        const audioUrls = await mapLimit(rows, UPLOAD_CONCURRENCY, (r, i) => (r.audio ? uploadPageNarration(slug, i + 1, r.audio) : Promise.resolve(null)));
        const created = [];
        rows.forEach((r, i) => {
          created.push({
            bookId: spec.bookId,
            pageNumber: created.length + 1,
            pageText: r.text,
            illustrationUrl: urls[i] || '',
            illustration_alt: r.alt || '',
            narrationUrl: audioUrls[i] || '',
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
          withNarration: created.filter((c) => c.narrationUrl).length,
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
    return internalError(error, "populateBookPageArt");
  }
}

// Upload one payload image to R2 public storage; null when the bytes aren't a
// supported image or the upload fails (the page then stays text-only).
async function uploadPageArt(slug, pageNumber, raw) {
  try {
    const img = decodeImage(raw);
    if (!img) return null;
    const name = `page-${String(pageNumber).padStart(3, '0')}.${img.ext}`;
    return await uploadPublicAsset(assetKey('books', slug, name), img.bytes, img.mime);
  } catch {
    return null;
  }
}

// Upload one payload narration clip to R2 public storage; null when the bytes
// aren't a supported audio format or the upload fails (the page then keeps its
// generated narration).
async function uploadPageNarration(slug, pageNumber, raw) {
  try {
    const aud = decodeAudio(raw);
    if (!aud) return null;
    const name = `page-${String(pageNumber).padStart(3, '0')}.${aud.ext}`;
    return await uploadPublicAsset(assetKey('books', slug, name), aud.bytes, aud.mime);
  } catch {
    return null;
  }
}