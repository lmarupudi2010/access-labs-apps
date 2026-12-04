// Helpers for the page-by-page Read-Along reader: turning protected content
// (BookPage records or a fallback storyText blob) into a uniform list of pages
// that the reader can render one at a time with sentence/word highlighting.

export const isUrl = (s) =>
  typeof s === "string" && /^https?:\/\//.test((s || "").trim());

const BLOCK_SELECTOR = "p, h1, h2, h3, h4, li, blockquote";

// Hard-wrapped plain text (the usual shape of an extracted PDF page) → readable
// paragraphs. A line break ends a paragraph when the line closes a sentence and
// the next one opens a new one, when the line is short enough to be a heading or
// a paragraph's last line, or at a blank line.
const SENTENCE_END = /[.!?…]["'”’»)\]]?$/;
const NEW_OPENING = /^["'“‘(\[]?[A-Z0-9]/;
const TRAILING_JOINER = /[,;:\-–—]$/;

export function splitPlainParagraphs(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim());
  const out = [];
  let current = "";
  const flush = () => {
    const value = current.trim();
    if (value) out.push(value);
    current = "";
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) {
      flush();
      continue;
    }
    current = current ? `${current} ${line}` : line;
    const next = lines[i + 1];
    if (next === undefined || next === "") {
      flush();
      continue;
    }
    const nextOpens = NEW_OPENING.test(next) || !/[A-Za-z]/.test(next);
    const shortLine = line.length <= 45 && !TRAILING_JOINER.test(line);
    if ((SENTENCE_END.test(line) && nextOpens) || shortLine) flush();
  }
  flush();
  return out;
}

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
    // A page with no HTML blocks is plain text: split it into real paragraphs,
    // so a long book reads as pages of prose instead of one wall of text (and
    // each paragraph can be tapped to start narration from it).
    return splitPlainParagraphs(root.textContent || "")
      .map((text) => ({ html: `<p>${text}</p>`, text }))
      .filter((p) => !isSiteAddressLine(p.text));
  }
  return blocks
    .map((b) => ({ html: b.outerHTML, text: (b.textContent || "").trim() }))
    .filter((p) => p.text.length > 0 && !isSiteAddressLine(p.text));
}

// Split a paragraph's text into sentences, keeping punctuation.
// Trailing closing marks + whitespace are consumed after a terminator.
// Leaving closing guillemets out of that set meant any sentence closed with
// e.g. Spanish "…?»" failed to match and vanished silently, losing text from
// the page and from the narration. Opening marks («, ¿, ¡, ") are left
// untouched so the next sentence still opens with them.
// A web address is one word. Its dots must never end a sentence, or the reader
// shows — and reads aloud — a stray "com" of its own on the opening page.
const DOMAIN_TOKEN_RE = /\b(?:https?:\/\/)?(?:www\.)?(?:[a-z0-9-]+\.)+[a-z]{2,}\b/gi;
const DOT_PLACEHOLDER = "\u0001";

export function splitSentences(text) {
  if (!text) return [];
  const guarded = String(text).replace(DOMAIN_TOKEN_RE, (m) =>
    m.replace(/\./g, DOT_PLACEHOLDER)
  );
  const parts =
    guarded.match(/[^.!?…]+[.!?…]+(?:["'”’»›)\]}\s]+|$)|[^.!?…]+$/g) || [];
  return parts
    .map((s) => s.split(DOT_PLACEHOLDER).join(".").trim())
    .filter(Boolean);
}

// A line that is only the site address ("Access Labs Apps · www.accesslabsapps.com")
// is a printed watermark, not story: it is left out of the page, so it is never
// shown as a fragment and never narrated.
const SITE_ADDRESS_LINE_RE =
  /^(?:access labs apps\s*[·|•\-–—]?\s*)?(?:https?:\/\/)?(?:www\.)?accesslabsapps\.com\.?$/i;

export function isSiteAddressLine(text) {
  return SITE_ADDRESS_LINE_RE.test(String(text || "").replace(/\s+/g, " ").trim());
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
    // Pages built from a plain story blob have no per-page art of their own —
    // the spread reader must not pair them with the cover (mismatched image).
    ownIllustrationUrl: null,
    illustrationAlt: null,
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
// `language` "es" reads the page's own Spanish translation (textEs) on the very
// same page, with the same illustration — the English pageText is untouched.
// Spanish pages carry no audio and no timings, because the recorded narration
// and its timings are English: the Spanish read-aloud is the device's own voice.
export function buildPagesFromBookPages(pages, coverUrl, language) {
  const spanish = language === "es";
  return (pages || [])
    .filter(Boolean)
    .filter((p) => (p.pageNumber || 0) > 0) // exclude readerHtml chunk pages
    .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
    .map((p, i) => {
      const body = spanish && p.textEs ? p.textEs : p.pageText;
      const paragraphs = paragraphsToSentences(extractParagraphs(body || ""));
      const timings = spanish ? { sentenceTimings: null, wordTimings: null } : normalizeTimings(p.sentenceTimings, p.wordTimings);
      return {
        bookPageId: p.id || null,
        pageNumber: p.pageNumber || i + 1,
        illustrationUrl: p.illustrationUrl || coverUrl || null,
        // The page's own art (never the cover fallback) — the spread reader
        // pairs this with the page's text so image and text always match.
        ownIllustrationUrl: p.illustrationUrl || null,
        // The page's own description of its picture, for the alt text and the
        // enlarged view. Empty keeps the reader's generic page wording.
        illustrationAlt: p.illustration_alt || null,
        audioUrl: spanish ? null : p.narrationUrl || null,
        // Provenance of the timings above ('estimated_proportional' = server
        // estimate). The reader only karaokes on real read-along timing.
        timingSource: spanish ? null : p.timingSource || null,
        paragraphs,
        sentenceTimings: timings.sentenceTimings,
        wordTimings: timings.wordTimings,
      };
    });
}

// Translation path: spread a translated story across the same spreads as the
// source book, so flip navigation (and per-spread illustration pairing) stays
// in step in any language. Every translated sentence appears exactly once and
// in order — only the page boundaries are decided here, weighted by how much
// text each source spread carries. Audio is intentionally left empty so the
// locale's own voice narrates it.
export function buildTranslationPages(translationHtml, sourcePages) {
  const sentences = [];
  paragraphsToSentences(extractParagraphs(translationHtml)).forEach((p) => {
    (p.sentences || []).forEach((s) => sentences.push(s));
  });
  if (sentences.length === 0) return [];
  const source = (sourcePages || []).filter(Boolean);
  if (source.length === 0) return [];

  const weights = source.map((p) => {
    const text = (p.paragraphs || [])
      .map((pp) => (pp.sentences || []).join(" "))
      .join(" ")
      .trim();
    return Math.max(1, text.length);
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cursor = 0;
  let accumulated = 0;
  return source.map((src, k) => {
    accumulated += weights[k];
    const end =
      k === source.length - 1
        ? sentences.length
        : Math.round((accumulated / totalWeight) * sentences.length);
    const take = sentences.slice(cursor, Math.max(cursor, end));
    cursor = Math.max(cursor, end);
    const text = take.join(" ").trim();
    return {
      bookPageId: src.bookPageId || null,
      pageNumber: src.pageNumber || k + 1,
      illustrationUrl: src.ownIllustrationUrl || null,
      ownIllustrationUrl: src.ownIllustrationUrl || null,
      illustrationAlt: src.illustrationAlt || null,
      audioUrl: null,
      paragraphs: text ? [{ html: `<p>${text}</p>`, text, sentences: take }] : [],
      sentenceTimings: null,
      wordTimings: null,
    };
  });
}

// Compute the effective sentence + word timings for a page given the REAL
// audio duration. Uses cached timings, rescaled to the true duration when they
// drift more than 5%. Karaoke highlighting is gated at the reader on a loaded
// ReadAlongTiming record, so the proportional branch below is never used to
// invent pacing for a page that has no timing data.
export function computeEffectiveTimings(page, duration) {
  if (!page || !Number.isFinite(duration) || duration <= 0) {
    return { sentenceTimings: null, wordTimings: null };
  }
  const sentences = flatSentences(page);
  if (!sentences.length) return { sentenceTimings: null, wordTimings: null };

  // Word timings: cached (rescaled) or proportional fallback.
  let wordTimings = null;
  if (page.wordTimings && page.wordTimings.length) {
    const lastEnd = page.wordTimings[page.wordTimings.length - 1].end;
    if (lastEnd > 0 && Math.abs(lastEnd - duration) / Math.max(1, duration) > 0.05) {
      const scale = duration / lastEnd;
      wordTimings = page.wordTimings.map((w) => ({
        ...w,
        start: w.start * scale,
        end: Math.min(duration, w.end * scale),
      }));
    } else {
      wordTimings = page.wordTimings.slice();
    }
  } else {
    const words = [];
    let totalChars = 0;
    for (const s of sentences) {
      for (const w of s.split(/\s+/).filter(Boolean)) {
        words.push({ word: w });
        totalChars += Math.max(1, w.length);
      }
    }
    if (words.length && totalChars > 0) {
      let acc = 0;
      wordTimings = words.map((w) => {
        const start = (acc / totalChars) * duration;
        acc += Math.max(1, w.word.length);
        const end = (acc / totalChars) * duration;
        return { word: w.word, start, end };
      });
    }
  }

  // Sentence timings: cached (rescaled) or proportional fallback.
  let sentenceTimings = null;
  const realSent = page.sentenceTimings && page.sentenceTimings.length ? page.sentenceTimings : null;
  if (realSent) {
    const lastEnd = realSent[realSent.length - 1].end;
    if (lastEnd > 0 && Math.abs(lastEnd - duration) / Math.max(1, duration) > 0.05) {
      const scale = duration / lastEnd;
      sentenceTimings = realSent.map((s) => ({
        ...s,
        start: s.start * scale,
        end: Math.min(duration, s.end * scale),
      }));
    } else {
      sentenceTimings = realSent.slice();
    }
  } else {
    const totalChars = sentences.reduce((a, s) => a + Math.max(1, s.trim().length), 0) || 1;
    let acc = 0;
    sentenceTimings = sentences.map((s) => {
      const start = (acc / totalChars) * duration;
      acc += Math.max(1, s.trim().length);
      const end = (acc / totalChars) * duration;
      return { text: s, start, end };
    });
  }

  return { sentenceTimings, wordTimings };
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