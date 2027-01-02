// Story pages read out of a book's own Complete PDF. The words come from that
// file only: nothing is invented, and a PDF with no extractable text yields no
// pages. Used when a published story has no reader pages, or has pictures and
// no page text.

import { paragraphsToHtml } from './driveListing.ts';

const MAX_PAGES = 160;
const MIN_WORDS = 5;
const COPYRIGHT = /(©|\(c\)\s*\d{4}|all rights reserved|isbn|printed in the|first edition)/i;
const FRONT_MATTER = /^(about the (tale|story|book)|meet the characters|how to (read|use|share)|a note (to|for|on)|dedication|contents|also by|other books|the (american|access) adventures)/i;
const BACK_MATTER = /^(discussion questions|talk about|thinking questions|questions (to|for)|glossary|vocabulary|word (list|bank)|about the author|follow.?up activities|activity|activities|notes|key messages|reading (guide|tips)|what we learn|more (books|titles)|also by)/i;

const words = (value: string) => String(value || '').trim().split(/\s+/).filter(Boolean).length;

function isTitlePage(text: string) {
  const tokens = String(text || '').split(/\s+/).filter(Boolean);
  if (tokens.length < 6) return true;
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

export type PdfStoryPage = { pdfPage: number; pageText: string };

// Reads the story pages of a PDF the caller can already open. Front matter,
// copyright pages, and the questions at the back are left out.
export async function storyPagesFromPdfUrl(url: string): Promise<PdfStoryPage[]> {
  const href = String(url || '').trim();
  if (!/^https?:\/\//i.test(href)) return [];
  const res = await fetch(href, { signal: AbortSignal.timeout(60000) }).catch(() => null);
  if (!res || !res.ok) return [];
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!bytes.length || bytes.length > 40 * 1024 * 1024) return [];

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

export function pagesNeedStoryText(pages: any[]) {
  const story = (pages || []).filter((page) => Number(page?.pageNumber) > 0);
  if (!story.length) return true;
  return story.every((page) => !String(page?.pageText || '').replace(/<[^>]+>/g, ' ').trim());
}
