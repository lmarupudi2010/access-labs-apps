// Turns a Read for Me HTML edition (the file a book's readAlongUrl points at)
// into reader pages, so a published title whose edition was never split into
// BookPage records still opens in the read-along reader.
//
// The editions are hand-built HTML and their chapter markup is not uniform: The
// Glass Floor uses <section class="ch" id="cN">, the fiction novels use
// <section class="chap" id="cN">. A chapter is therefore recognised by its own
// id (c + a number) or by carrying a heading and a paragraph of its own — never
// by a class name — and every chapter is paginated the same way: paragraphs are
// packed into page-sized spreads, and a chapter always starts a new page.
//
// Only book content reaches a page. The site watermark line, the copyright line,
// the running headers, the chapter <select> and printed page numbers are dropped
// before the text is stored, so they are never shown and never narrated.

// A comfortable screen of prose, in characters — the size The Glass Floor's
// pages already use.
const PAGE_TARGET_CHARS = 1400;

// A single paragraph longer than this is split at sentence ends.
const MAX_PARAGRAPH_CHARS = Math.round(PAGE_TARGET_CHARS * 1.6);

export type ReadForMePage = { pageNumber: number; pageText: string };

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "\u2014",
  ndash: "\u2013",
  hellip: "\u2026",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201c",
  rdquo: "\u201d",
  laquo: "\u00ab",
  raquo: "\u00bb",
  middot: "\u00b7",
  copy: "\u00a9",
  reg: "\u00ae",
  trade: "\u2122",
  deg: "\u00b0",
  times: "\u00d7",
  eacute: "\u00e9",
  egrave: "\u00e8",
  aacute: "\u00e1",
  iacute: "\u00ed",
  oacute: "\u00f3",
  uacute: "\u00fa",
  ntilde: "\u00f1",
};

function decodeEntities(input: string): string {
  return String(input || "").replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, body: string) => {
    if (body[0] === "#") {
      const code =
        body[1] === "x" || body[1] === "X"
          ? parseInt(body.slice(2), 16)
          : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return match;
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    }
    const named = NAMED_ENTITIES[body.toLowerCase()];
    return named === undefined ? match : named;
  });
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function plainText(inner: string): string {
  const withoutTags = String(inner || "").replace(/<[^>]*>/g, " ");
  return decodeEntities(withoutTags).replace(/\s+/g, " ").trim();
}

// A page number printed on its own ("12", "Page 12", "— 12 —").
const PAGE_NUMBER_RE = /^(?:page\s*)?[-–—(\[]?\s*\d{1,4}\s*[-–—)\]]?$/i;
// The watermark / copyright line every edition carries.
const SITE_ADDRESS_RE = /accesslabsapps\.com/i;

type Block = { tag: string; text: string; chapter: number };

function normaliseForMatch(text: string): string {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

// Everything that is page furniture rather than book: the chapter <select>, the
// toolbar header, scripts, styles, and the figures (whose base64 artwork would
// otherwise be scanned on every parse).
function stripFurniture(html: string): string {
  return html
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, " ")
    .replace(/<noscript\b[\s\S]*?<\/noscript\s*>/gi, " ")
    .replace(/<select\b[\s\S]*?<\/select\s*>/gi, " ")
    .replace(/<header\b[\s\S]*?<\/header\s*>/gi, " ")
    .replace(/<footer\b[\s\S]*?<\/footer\s*>/gi, " ")
    .replace(/<nav\b[\s\S]*?<\/nav\s*>/gi, " ")
    .replace(/<figure\b[\s\S]*?<\/figure\s*>/gi, " ");
}

function isChapterSection(attrs: string, inner: string): boolean {
  if (/\bid\s*=\s*["']?c\d+/i.test(attrs)) return true;
  return /<h[1-4]\b/i.test(inner) && /<p\b/i.test(inner);
}

// The book's own chapter sections, in reading order, whatever their class is.
// Anything after the last chapter (the closing "The End") comes along as a final
// chapter, so the ending is not silently lost.
function chapterBodies(html: string): string[] {
  const bodies: string[] = [];
  const re = /<section\b([^>]*)>|<\/section\s*>/gi;
  let depth = 0;
  let start = -1;
  let attrs = "";
  let lastClose = -1;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    if (match[1] !== undefined) {
      if (depth === 0) {
        start = re.lastIndex;
        attrs = match[1];
      }
      depth += 1;
    } else {
      if (depth === 0) continue;
      depth -= 1;
      if (depth === 0 && start >= 0) {
        const inner = html.slice(start, match.index);
        if (isChapterSection(attrs, inner)) bodies.push(inner);
        start = -1;
        lastClose = re.lastIndex;
      }
    }
  }
  if (lastClose >= 0) {
    const tail = html.slice(lastClose);
    // The closing lines ("The End") belong to the chapter they follow, so they
    // are packed onto its last page rather than given a page of their own.
    if (/<p\b/i.test(tail) && bodies.length > 0) bodies[bodies.length - 1] += tail;
  }
  return bodies;
}

function blocksOf(inner: string, chapter: number): Block[] {
  const out: Block[] = [];
  const re = /<(h1|h2|h3|h4|p|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(inner)) !== null) {
    const text = plainText(match[2]);
    if (!text) continue;
    out.push({ tag: match[1].toLowerCase(), text, chapter });
  }
  return out;
}

// Page furniture that reads as text: the watermark line, a bare page number, the
// book title repeated as a running header, and any short line repeated on page
// after page.
function isFurniture(block: Block, titleKey: string, repeats: Map<string, number>): boolean {
  const text = block.text;
  if (SITE_ADDRESS_RE.test(text)) return true;
  if (PAGE_NUMBER_RE.test(text)) return true;
  const key = normaliseForMatch(text);
  if (!key) return true;
  if (titleKey && key === titleKey) return true;
  const count = repeats.get(key) || 0;
  if (count >= 4 && key.length <= 60 && !/[.!?\u2026"'”’]$/.test(text)) return true;
  return false;
}

// Break one over-long paragraph into pieces that fit a page, at sentence ends.
function splitLongParagraph(text: string): string[] {
  const sentences = text.match(/[^.!?\u2026]+[.!?\u2026]+(?:["'”’»)\]]+)?|[^.!?\u2026]+$/g) || [text];
  const chunks: string[] = [];
  let buffer = "";
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    if (buffer && buffer.length + sentence.length + 1 > PAGE_TARGET_CHARS) {
      chunks.push(buffer);
      buffer = sentence;
    } else {
      buffer = buffer ? `${buffer} ${sentence}` : sentence;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

function paginate(blocks: Block[]): string[] {
  const pages: string[][] = [];
  let current: string[] = [];
  let chars = 0;
  let chapter = -1;
  const flush = () => {
    if (current.length) pages.push(current);
    current = [];
    chars = 0;
  };

  for (const block of blocks) {
    const isHeading = block.tag === "h1" || block.tag === "h2" || block.tag === "h3" || block.tag === "h4";
    // A chapter starts on a fresh page, and a heading opens one once the page
    // already carries a real amount of reading (never a page holding only the
    // chapter's kicker).
    if (block.chapter !== chapter && current.length) flush();
    if (isHeading && chars >= 400) flush();
    chapter = block.chapter;

    if (block.text.length > MAX_PARAGRAPH_CHARS) {
      flush();
      for (const piece of splitLongParagraph(block.text)) {
        if (chars + piece.length > PAGE_TARGET_CHARS && current.length) flush();
        current.push(`<p>${escapeHtml(piece)}</p>`);
        chars += piece.length;
      }
      continue;
    }

    if (chars + block.text.length > PAGE_TARGET_CHARS && current.length) flush();
    const tag = isHeading ? block.tag : "p";
    current.push(`<${tag}>${escapeHtml(block.text)}</${tag}>`);
    chars += block.text.length;
  }
  flush();
  return pages.map((page) => page.join(""));
}

export function parseReadForMeHtml(html: string, options?: { title?: string }): ReadForMePage[] {
  const source = String(html || "");
  if (!source) return [];
  const cleaned = stripFurniture(source);

  const bodies = chapterBodies(cleaned);
  const chunks = bodies.length > 0 ? bodies : [cleaned];

  const blocks: Block[] = [];
  chunks.forEach((inner, index) => {
    blocks.push(...blocksOf(inner, index));
  });
  if (blocks.length === 0) return [];

  // How often each line appears, so a running header can be told from prose.
  const repeats = new Map<string, number>();
  for (const block of blocks) {
    const key = normaliseForMatch(block.text);
    if (key) repeats.set(key, (repeats.get(key) || 0) + 1);
  }
  const titleKey = normaliseForMatch(options?.title || "");
  const content = blocks.filter((block) => !isFurniture(block, titleKey, repeats));

  // A chapter's kicker is printed twice in some editions — the line "DEDICATION"
  // followed by the heading "Dedication". The heading is the one that stays, so
  // the page neither shows nor speaks the same word twice.
  const isHeadingBlock = (b: Block | undefined) => !!b && /^h[1-4]$/.test(b.tag);
  const deduped: Block[] = [];
  for (let i = 0; i < content.length; i += 1) {
    const block = content[i];
    const next = content[i + 1];
    if (next && block.tag === "p" && isHeadingBlock(next) && block.text.length <= 48) {
      const line = normaliseForMatch(block.text);
      if (line && line === normaliseForMatch(next.text)) continue;
    }
    deduped.push(block);
  }

  const pages = paginate(deduped);
  return pages
    .map((pageText, index) => ({ pageNumber: index + 1, pageText }))
    .filter((page) => plainText(page.pageText).length > 0);
}