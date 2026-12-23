// Read the per-page payload out of a book's own illustrated reader file
// (`_Read-for-Me.html`, `_Read-Along.html`, `_Read-to-Myself.html`).
//
// Four shapes exist in the intake tree, all authored by the publisher, so the
// story text and pictures always come from the book itself and nothing is
// invented:
//   1. `pages: [{ img, text }]` — an inline JSON payload (img is a data URI).
//   2. `const BOOK = { stories: [{ pages: [{ file, paras }] }] }` plus a
//      `window.RFM_IMG = { key: dataUri }` map.
//   3. page markup: one `<div class="page" data-type="scene">` per page.
//   4. the classroom file: one `<div class="pg">` per page, pictures only.
//
// Shared by populateBookPageArt and backfillBookReaderPages so both read a
// reader file exactly the same way.

const MIN_IMG_CHARS = 800;
const IMAGE_KEYS = ['img', 'image', 'imageUrl', 'src', 'illustrationUrl', 'art'];

const key = (s: any) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

function scanBalanced(text: string, start: number): string | null {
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

function isPageArray(v: any): boolean {
  return Array.isArray(v) && v.length > 0 && v[0] && typeof v[0] === 'object' && IMAGE_KEYS.some((k) => k in v[0]);
}

function findPageArray(value: any, depth = 0): any[] | null {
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

function parseJsonAfter(text: string, marker: string, openChar: string): any {
  const at = text.indexOf(marker);
  if (at < 0) return null;
  const start = text.indexOf(openChar, at + marker.length);
  if (start < 0) return null;
  const slice = scanBalanced(text, start);
  if (!slice) return null;
  try { return JSON.parse(slice); } catch { return null; }
}

function resolveIndexedImages(pages: any[], html: string): any[] {
  if (!pages.some((p) => p && typeof p.img === 'number')) return pages;
  const imgs = parseJsonAfter(html, 'const IMGS', '[') || parseJsonAfter(html, 'IMGS =', '[');
  if (!Array.isArray(imgs)) return pages;
  return pages.map((p) => {
    if (!p || typeof p.img !== 'number') return p;
    const src = imgs[p.img];
    return typeof src === 'string' ? { ...p, img: src } : p;
  });
}

function extractPages(html: string): any[] | null {
  const re = /=\s*([\[{])/g;
  let m: RegExpExecArray | null;
  let attempts = 0;
  while ((m = re.exec(html)) && attempts < 10) {
    attempts++;
    const slice = scanBalanced(html, m.index + m[0].length - 1);
    if (!slice || slice.length < 500) continue;
    let parsed: any = null;
    try { parsed = JSON.parse(slice); } catch { continue; }
    const pages = findPageArray(parsed);
    if (pages && pages.length) return resolveIndexedImages(pages, html);
  }
  return null;
}

function extractRfmPages(html: string, title: string): any[] | null {
  const images = parseJsonAfter(html, 'RFM_IMG', '{');
  const book = parseJsonAfter(html, 'const BOOK', '{') || parseJsonAfter(html, 'BOOK =', '{');
  if (!images || !book || !Array.isArray(book.stories)) return null;

  const wanted = key(title);
  const byTitle = wanted
    ? book.stories.find((s: any) => {
        const name = key(s && s.title);
        return name && (name === wanted || wanted.includes(name) || name.includes(wanted));
      })
    : null;
  const story = byTitle || book.stories[0];
  const pages = Array.isArray(story && story.pages) ? story.pages : [];
  if (!pages.length) return null;

  return pages.map((p: any) => {
    const file = String((p && p.file) || '');
    const base = file.replace(/\.[a-z0-9]+$/i, '').toLowerCase();
    const img = images[base] || images[file] || images[String((p && p.key) || '')] || '';
    const paras = Array.isArray(p && p.paras)
      ? p.paras.filter((x: any) => typeof x === 'string' && x.trim())
      : [];
    return { text: paras.join('\n\n'), img, audio: '', alt: (p && p.alt) || '' };
  });
}

export function decodeHtml(s: string): string {
  return String(s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_: any, n: any) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractHtmlPages(html: string): any[] | null {
  const chunks = String(html || '').split(/<div class="page"/i).slice(1);
  if (!chunks.length) return null;
  const rows: any[] = [];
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

function extractPgPages(html: string): any[] | null {
  const chunks = String(html || '').split(/<div class="pg/i).slice(1);
  if (!chunks.length) return null;
  const rows: any[] = [];
  for (const chunk of chunks) {
    const img = (chunk.match(/<img[^>]+src="(data:image\/[a-z]+;base64,[^"]+)"/i) || [])[1] || '';
    const alt = (chunk.match(/<img[^>]+alt="([^"]*)"/i) || [])[1] || '';
    if (!img) continue;
    rows.push({ text: '', img, audio: '', alt: decodeHtml(alt) });
  }
  return rows.length ? rows : null;
}

export function textOf(row: any): string {
  for (const k of ['text', 'pageText', 'body', 'content', 'html', 'paras', 'paragraphs', 'lines']) {
    const v = row && row[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (Array.isArray(v)) {
      const joined = v.filter((x: any) => typeof x === 'string' && x.trim()).join('\n\n').trim();
      if (joined) return joined;
    }
  }
  return '';
}

export function imgOf(row: any): string {
  for (const k of IMAGE_KEYS) {
    const v = row && row[k];
    if (typeof v === 'string' && v.length >= MIN_IMG_CHARS) return v;
  }
  return '';
}

// Try every authored shape; null when the file holds no per-page content.
export function pagesFromReaderHtml(html: string, title: string): any[] | null {
  return (
    extractPages(html) ||
    extractRfmPages(html, title) ||
    extractHtmlPages(html) ||
    extractPgPages(html)
  );
}

// A data-URI picture decoded to bytes, with its real format from magic bytes.
export function decodeImage(raw: string): { bytes: Uint8Array; mime: string; ext: string } | null {
  let b64 = String(raw || '');
  const at = b64.indexOf('base64,');
  if (at >= 0) b64 = b64.slice(at + 7);
  if (b64.length < MIN_IMG_CHARS) return null;
  let bin = '';
  try { bin = atob(b64.replace(/\s+/g, '')); } catch { return null; }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return { bytes, mime: 'image/jpeg', ext: 'jpg' };
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return { bytes, mime: 'image/png', ext: 'png' };
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57) return { bytes, mime: 'image/webp', ext: 'webp' };
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return { bytes, mime: 'image/gif', ext: 'gif' };
  return null;
}