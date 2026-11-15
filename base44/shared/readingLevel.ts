// Reading-level metrics, computed from a book's own words.
//
// The admin "Estimate levels" action feeds the book's page text through here and
// gets back the four numbers it stores plus a level on the site-wide 1–12 scale
// (1-2 First Words, 3-4 Early Reader, 5-6 Developing Reader, 7-8 Confident
// Reader, 9-10 Independent Reader, 11-12 Advanced Reader).

export type TextMetrics = {
  wordCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  uniqueWordRatio: number;
  longWordShare: number;
  level: number;
};

// Page text arrives as HTML (and is sometimes wrapped in rich-text markup), so
// tags, entities and images are removed before anything is counted.
export function stripMarkup(input: string): string {
  return String(input || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&[a-z]+;|&#\d+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const WORD = /[A-Za-z\u00C0-\u024F]+(?:['\u2019][A-Za-z]+)?/g;

// Vowel groups, with a silent final "e" discounted. A heuristic is enough here:
// it only has to separate short picture-book words from chapter-book vocabulary,
// and it is applied to every book the same way.
function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const groups = w
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
    .replace(/^y/, '')
    .match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function computeMetrics(rawText: string): TextMetrics | null {
  const text = stripMarkup(rawText);
  if (!text) return null;

  const words = text.match(WORD) || [];
  if (words.length < 10) return null;

  const sentences = text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => (s.match(WORD) || []).length > 0);

  const unique = new Set(words.map((w) => w.toLowerCase()));
  const longWords = words.filter((w) => syllables(w) > 2).length;

  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentences.length);
  const avgSentenceLength = wordCount / sentenceCount;
  const uniqueWordRatio = unique.size / wordCount;
  const longWordShare = longWords / wordCount;

  return {
    wordCount,
    sentenceCount,
    avgSentenceLength: round(avgSentenceLength, 2),
    uniqueWordRatio: round(uniqueWordRatio, 3),
    longWordShare: round(longWordShare, 3),
    level: levelFromMetrics({ avgSentenceLength, longWordShare, wordCount }),
  };
}

function round(value: number, places: number) {
  const factor = Math.pow(10, places);
  return Math.round(value * factor) / factor;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

// Sentences carry the most weight, then the share of longer-than-two-syllable
// words, then overall length. Each term is a 0–1 band that reaches the top of
// its range at a genuinely advanced-reader value, so the blend lands in the
// middle of the scale for ordinary picture books and near 10–12 for chapter books.
export function levelFromMetrics({
  avgSentenceLength,
  longWordShare,
  wordCount,
}: {
  avgSentenceLength: number;
  longWordShare: number;
  wordCount: number;
}) {
  const sentenceScore = clamp01((avgSentenceLength - 4) / 14);
  const longWordScore = clamp01((longWordShare - 0.02) / 0.28);
  const lengthScore = clamp01((wordCount - 60) / 1440);

  const difficulty = 0.5 * sentenceScore + 0.35 * longWordScore + 0.15 * lengthScore;
  // Length sets a ceiling on the blend. A picture book of a few hundred words is
  // a short, simple book however its sentences happen to parse, so it lands in
  // the first four levels instead of being read as a confident-reader text.
  const ceiling =
    wordCount <= 150 ? 2 : wordCount <= 400 ? 3 : wordCount <= 900 ? 4 : wordCount <= 1500 ? 6 : 12;
  return Math.min(ceiling, Math.round(clamp01(difficulty) * 11) + 1);
}

// The age on the record is a second ceiling: a book written for ages 3–7 is not
// a level-7 text. Applied to an estimate so a short picture book cannot be
// lifted out of its band by a long-sentence artefact in the page text.
export function capLevelForAge(level: unknown, ageMin: unknown, ageMax: unknown) {
  const n = Number(level);
  if (!Number.isFinite(n) || n < 1) return level;
  const max = Number(ageMax);
  const min = Number(ageMin);
  const oldest = Number.isFinite(max) && max > 0 ? max : Number.isFinite(min) && min > 0 ? min + 4 : null;
  if (oldest === null) return n;
  const ceiling = oldest <= 5 ? 2 : oldest <= 7 ? 4 : oldest <= 9 ? 6 : oldest <= 11 ? 8 : 12;
  return Math.min(n, ceiling);
}

// Books with no page text still need a level. The age on the record is the only
// honest signal left, and the mapping is deliberately conservative.
export function levelFromAge(ageMin: unknown, ageMax: unknown) {
  const min = Number(ageMin);
  const max = Number(ageMax);
  const base = Number.isFinite(min) && min > 0 ? min : Number.isFinite(max) && max > 0 ? max - 2 : 4;
  return Math.min(12, Math.max(1, Math.round(base * 0.9) + 1));
}