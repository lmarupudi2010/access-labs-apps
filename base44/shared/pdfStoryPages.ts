// Story pages read out of a book's own Complete PDF. The words come from that
// file only: nothing is invented, and a PDF with no extractable text yields no
// pages. Used when a published story has no reader pages, or has pictures and
// no page text.

import { paragraphsToHtml } from './driveListing.ts';

const MAX_PAGES = 160;
const MIN_WORDS = 5;
const MAX_DOWNLOAD_BYTES = 140 * 1024 * 1024;
const COPYRIGHT = /(©|\(c\)\s*\d{4}|all rights reserved|isbn|printed in the|first edition)/i;
const FRONT_MATTER = /^(about the (tale|story|book)|meet the characters|how to (read|use|share)|a note (to|for|on)|dedication|contents|also by|other books|the (american|access) adventures)/i;
const BACK_MATTER = /^(discussion questions|talk about|thinking questions|questions (to|for)|glossary|vocabulary|word (list|bank)|about the author|follow.?up activities|activity|activities|notes|key messages|reading (guide|tips)|what we learn|more (books|titles)|also by)/i;

const words = (value: string) => String(value || '').trim().split(/\s+/).filter(Boolean).length;

// A title page sets its capitals letter by letter. A short story page is not a
// title page: picture-book pages are often only a sentence or two.
function isTitlePage(text: string) {
  const tokens = String(text || '').split(/\s+/).filter(Boolean);
  if (tokens.length < 6) return false;
  const singles = tokens.filter((token) => token.length === 1).length;
  return singles / tokens.length > 0.2;
}

function pageParagraphs(items: any[]) {
  const lines: string[] = [];
  let current = '';
  let prevEnd: number | null = null;
  let prevSize = 1;
  for (const item of items) {
    const str = String(item?.str || '');
    const transform = item?.transform || [];
    const x = Number(transform[4]);
    const size = Math.abs(Number(transform[3])) || prevSize || 1;
    if (str) {
      if (prevEnd !== null && Number.isFinite(x)) {
        const gap = x - prevEnd;
        if (gap > size * 0.18 && !/\s$/.test(current) && !/^\s/.test(str)) current += ' ';
      }
      current += str;
      const width = Number(item?.width);
      prevEnd = Number.isFinite(x) && Number.isFinite(width) ? x + width : null;
      prevSize = size;
    }
    if (item?.hasEOL) {
      lines.push(current.trim());
      current = '';
      prevEnd = null;
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines.filter(Boolean);
}

const LOOKBACK = 8192;

function findBytes(hay: Uint8Array, needle: string, from = 0) {
  const first = needle.charCodeAt(0);
  for (let i = from; i <= hay.length - needle.length; i += 1) {
    if (hay[i] !== first) continue;
    let ok = true;
    for (let j = 1; j < needle.length; j += 1) {
      if (hay[i + j] !== needle.charCodeAt(j)) {
        ok = false;
        break;
      }
    }
    if (ok) return i;
  }
  return -1;
}

function joinBytes(parts: Uint8Array[]) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

// Pictures are most of a Complete Book PDF. Reading the words does not need
// them, so image streams are dropped before the parser sees the file.
async function pdfBytesForText(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(180000) }).catch(() => null);
  if (!res || !res.ok || !res.body) return null;
  const reader = res.body.getReader();
  const kept: Uint8Array[] = [];
  const decoder = new TextDecoder('latin1');
  let buf = new Uint8Array(0);
  let skipping = false;
  let downloaded = 0;
  const push = (bytes: Uint8Array) => {
    if (bytes.length) kept.push(bytes);
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (value && value.length) {
      downloaded += value.length;
      if (downloaded > MAX_DOWNLOAD_BYTES) return null;
      buf = buf.length ? joinBytes([buf, value]) : value;
    }
    for (;;) {
      if (skipping) {
        const end = findBytes(buf, 'endstream');
        if (end < 0) {
          buf = buf.slice(Math.max(0, buf.length - 16));
          break;
        }
        buf = buf.slice(end);
        skipping = false;
        continue;
      }
      const at = findBytes(buf, 'stream');
      if (at < 0) {
        if (buf.length > 64) {
          push(buf.slice(0, buf.length - 64));
          buf = buf.slice(buf.length - 64);
        }
        break;
      }
      if (at >= 3 && decoder.decode(buf.slice(at - 3, at)) === 'end') {
        push(buf.slice(0, at + 6));
        buf = buf.slice(at + 6);
        continue;
      }
      const dict = decoder.decode(buf.slice(Math.max(0, at - LOOKBACK), at));
      const tail = dict.slice(-1500);
      const isImage = /\/Subtype\s*\/Image/.test(tail) || /\/Filter\s*\/DCTDecode/.test(tail);
      push(buf.slice(0, at + 6));
      buf = buf.slice(at + 6);
      if (isImage) skipping = true;
    }
    if (done) break;
  }
  push(buf);
  const out = joinBytes(kept);
  return out.length ? out : null;
}

export type PdfStoryPage = { pdfPage: number; pageText: string };

// Reads the story pages of a PDF the caller can already open. Front matter,
// copyright pages, and the questions at the back are left out.
export async function storyPagesFromPdfUrl(url: string): Promise<PdfStoryPage[]> {
  const href = String(url || '').trim();
  if (!/^https?:\/\//i.test(href)) return [];
  const bytes = await pdfBytesForText(href);
  if (!bytes) return [];

  const { getResolvedPDFJS } = await import('npm:unpdf@0.12.1');
  const pdfjs = await getResolvedPDFJS();
  const doc = await pdfjs.getDocument({
    data: bytes,
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
  }).promise;

  const raw: { page: number; text: string; html: string }[] = [];
  const limit = Math.min(doc.numPages, MAX_PAGES);
  for (let n = 1; n <= limit; n += 1) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const paragraphs = pageParagraphs(content.items || []);
    const text = paragraphs.join(' ').replace(/\s+/g, ' ').trim();
    page.cleanup();
    if (words(text) < MIN_WORDS) continue;
    if (COPYRIGHT.test(text)) continue;
    raw.push({ page: n, text, html: paragraphsToHtml(paragraphs) });
  }
  await doc.destroy();

  let start = 0;
  while (start < raw.length && (FRONT_MATTER.test(raw[start].text) || isTitlePage(raw[start].text))) {
    start += 1;
  }
  const backAt = raw.findIndex((page, index) => index > start && BACK_MATTER.test(page.text));
  const end = backAt > start ? backAt - 1 : raw.length - 1;
  const story = end >= start ? raw.slice(start, end + 1) : [];
  return story.map((page) => ({ pdfPage: page.page, pageText: page.html }));
}

export function pageRows(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray((value as any).items)) return (value as any).items;
  return [];
}

export function pagesNeedStoryText(pages: any[]) {
  const story = pageRows(pages).filter((page) => Number(page?.pageNumber) > 0);
  if (!story.length) return true;
  return story.every((page) => !String(page?.pageText || '').replace(/<[^>]+>/g, ' ').trim());
}
