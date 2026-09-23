// Helpers for the page-by-page Read-Along reader: turning protected content
// (BookPage records or a fallback storyText blob) into a uniform list of pages
// that the reader can render one at a time with sentence/word highlighting.

export const isUrl = (s) =>
  typeof s === "string" && /^https?:\/\//.test((s || "").trim());

const BLOCK_SELECTOR = "p, h1, h2, h3, h4, li, blockquote";

// Extract block-level paragraphs from an HTML string.
export function extractParagraphs(html) {
  if (!html) return [];
  const doc = new DOMParser().parseFromString(
    `<div id="__r">${html}</div>`,
    "text/html"
  );
  const root = doc.getElementById("__r");
  if (!root) return [];
  const blocks = Array.from(root.querySelectorAll(BLOCK_SELECTOR));
  if (blocks.length === 0) {
    const text = (root.textContent || "").trim();
    return text ? [{ html: `<p>${text}</p>`, text }] : [];
  }
  return blocks
    .map((b) => ({ html: b.outerHTML, text: (b.textContent || "").trim() }))
    .filter((p) => p.text.length > 0);
}

// Split a paragraph's text into sentences, keeping punctuation.
export function splitSentences(text) {
  if (!text) return [];
  const parts = text.match(/[^.!?…]+[.!?…]+(?:["'”’)\s]+|$)|[^.!?…]+$/g) || [];
  return parts.map((s) => s.trim()).filter(Boolean);
}

export function paragraphsToSentences(paragraphs) {
  return paragraphs.map((p) => ({
    html: p.html,
    text: p.text,
    sentences: splitSentences(p.text),
  }));
}

function groupPages(items, perPage) {
  const out = [];
  for (let i = 0; i < items.length; i += perPage) {
    out.push(items.slice(i, i + perPage));
  }
  return out;
}

// Fallback path: split a story HTML blob into pages of ~perPage paragraphs,
// using the book cover as each page's illustration (no audio — TTS narrates).
export function buildPagesFromStory(storyHtml, coverUrl, perPage = 5) {
  const paragraphs = paragraphsToSentences(extractParagraphs(storyHtml));
  if (paragraphs.length === 0) return [];
  return groupPages(paragraphs, perPage).map((pg, i) => ({
    pageNumber: i + 1,
    illustrationUrl: coverUrl || null,
    audioUrl: null,
    paragraphs: pg,
    sentenceTimings: null,
    wordTimings: null,
  }));
}

function parseJson(s) {
  if (s == null) return null;
  if (typeof s !== "string") return s;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

// Normalize the raw sentenceTimings / wordTimings JSON strings on a BookPage
// into flat arrays of {text/word, start, end} seconds.
export function normalizeTimings(sentenceTimings, wordTimings) {
  const s = parseJson(sentenceTimings);
  const w = parseJson(wordTimings);
  const num = (v) => Number(v);
  const sentenceTimingsArr = Array.isArray(s)
    ? s
        .map((x) => {
          const start = num(x.start ?? x.t ?? x.begin ?? x.time ?? 0);
          const end = num(
            x.end ??
              (x.start ?? x.t ?? 0) + (x.duration ?? x.dur ?? 0)
          );
          return {
            text: x.text || x.sentence || x.word || "",
            start,
            end,
          };
        })
        .filter((x) => Number.isFinite(x.start) && Number.isFinite(x.end))
    : null;
  const wordTimingsArr = Array.isArray(w)
    ? w
        .map((x) => {
          const start = num(x.start ?? x.t ?? x.begin ?? x.time ?? 0);
          const end = num(
            x.end ??
              (x.start ?? x.t ?? 0) + (x.duration ?? x.dur ?? 0)
          );
          return {
            word: x.word || x.text || x.w || "",
            start,
            end,
          };
        })
        .filter((x) => Number.isFinite(x.start) && Number.isFinite(x.end))
    : null;
  return { sentenceTimings: sentenceTimingsArr, wordTimings: wordTimingsArr };
}

// Primary path: build pages from BookPage records (with audio + timing data).
export function buildPagesFromBookPages(pages, coverUrl) {
  return (pages || [])
    .filter(Boolean)
    .filter((p) => (p.pageNumber || 0) > 0) // exclude readerHtml chunk pages
    .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
    .map((p, i) => {
      const paragraphs = paragraphsToSentences(extractParagraphs(p.pageText || ""));
      const timings = normalizeTimings(p.sentenceTimings, p.wordTimings);
      return {
        bookPageId: p.id || null,
        pageNumber: p.pageNumber || i + 1,
        illustrationUrl: p.illustrationUrl || coverUrl || null,
        audioUrl: p.narrationUrl || null,
        paragraphs,
        sentenceTimings: timings.sentenceTimings,
        wordTimings: timings.wordTimings,
      };
    });
}

// Flatten a page's sentences into a single list (for TTS narration order).
export function flatSentences(page) {
  if (!page) return [];
  const out = [];
  (page.paragraphs || []).forEach((p) => {
    (p.sentences || []).forEach((s) => out.push(s));
  });
  return out;
}