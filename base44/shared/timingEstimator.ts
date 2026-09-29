// Server-side per-word timing estimator for read-along karaoke highlighting.
// When a book has no real ReadAlong_Timing data, we estimate word timings
// from the page text and cache them on BookPage.wordTimings / sentenceTimings
// so they're computed once, not on every page load.
//
// The highlighter (PageReader) consumes the same {word, start, end} /
// {text, start, end} shape (seconds) as real ReadAlong_Timing data — no UI
// difference. When real timing CSVs arrive later, they replace the estimates
// in the same BookPage fields.
//
// Algorithm: distribute the narration duration across words proportional to
// word length (chars * rate), with a floor of ~120ms per word and ~300ms pause
// padding after sentence-ending punctuation. If the page has a known
// durationMs (from pre-recorded narration), timings are scaled to fit it;
// otherwise the duration is estimated from the text at ~80ms/char (≈150 wpm).

const CHAR_MS = 80; // ~80ms per character (avg 5-char word = 400ms ≈ 150 wpm)
const FLOOR_MS = 120; // minimum duration per word
const PAUSE_MS = 300; // pause after sentence-ending punctuation

// Provenance marker stored alongside estimated timings (BookPage.timingSource).
// The reader only karaoke-highlights real read-along timing, so estimates must
// always be identifiable as such.
export const ESTIMATED_TIMING_SOURCE = 'estimated_proportional';

function extractText(html: string): string {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSentences(text: string): string[] {
  const parts =
    String(text || '').match(/[^.!?…]+[.!?…]+(?:["'”’)\s]+|$)|[^.!?…]+$/g) || [];
  return parts.map((s) => s.trim()).filter(Boolean);
}

function splitWords(sentence: string): string[] {
  return String(sentence || '').split(/\s+/).filter(Boolean);
}

export function estimateTimings(
  pageText: string,
  knownDurationMs: number | null = null
): { sentenceTimings: string; wordTimings: string } {
  const text = extractText(pageText);
  if (!text) return { sentenceTimings: '[]', wordTimings: '[]' };

  const sentences = splitSentences(text);
  if (sentences.length === 0) return { sentenceTimings: '[]', wordTimings: '[]' };

  // Build a flat word list with sentence boundary markers.
  const wordList: {
    word: string;
    sentenceIdx: number;
    isSentenceEnd: boolean;
  }[] = [];
  for (let si = 0; si < sentences.length; si++) {
    const s = sentences[si];
    const words = splitWords(s);
    const endsSentence = /[.!?…]["'”’]?$/.test(s.trim());
    for (let wi = 0; wi < words.length; wi++) {
      wordList.push({
        word: words[wi],
        sentenceIdx: si,
        isSentenceEnd: wi === words.length - 1 && endsSentence,
      });
    }
  }

  if (wordList.length === 0) return { sentenceTimings: '[]', wordTimings: '[]' };

  // Raw per-word durations (ms): proportional to char count, floored, plus
  // sentence-end pause padding.
  const rawDurations = wordList.map((w) => {
    let ms = Math.max(FLOOR_MS, w.word.length * CHAR_MS);
    if (w.isSentenceEnd) ms += PAUSE_MS;
    return ms;
  });

  const totalRawMs = rawDurations.reduce((a, b) => a + b, 0);

  // Scale to a known narration duration when available; otherwise use the
  // text-estimated duration as-is.
  let scale = 1;
  if (knownDurationMs && knownDurationMs > 0 && totalRawMs > 0) {
    scale = knownDurationMs / totalRawMs;
  }

  // Build word timings (seconds, 3-decimal precision).
  const wordTimings: { word: string; start: number; end: number }[] = [];
  let currentTime = 0;
  for (let i = 0; i < wordList.length; i++) {
    const durSec = (rawDurations[i] * scale) / 1000;
    wordTimings.push({
      word: wordList[i].word,
      start: Math.round(currentTime * 1000) / 1000,
      end: Math.round((currentTime + durSec) * 1000) / 1000,
    });
    currentTime += durSec;
  }

  // Build sentence timings from word boundaries.
  const sentenceTimings: { text: string; start: number; end: number }[] = [];
  let wordIdx = 0;
  for (let si = 0; si < sentences.length; si++) {
    const s = sentences[si];
    const wordsInSentence = splitWords(s);
    if (wordsInSentence.length === 0) continue;
    const startWord = wordTimings[wordIdx];
    let endWord = startWord;
    for (let j = 0; j < wordsInSentence.length; j++) {
      endWord = wordTimings[wordIdx];
      wordIdx++;
    }
    sentenceTimings.push({
      text: s,
      start: startWord.start,
      end: endWord.end,
    });
  }

  return {
    sentenceTimings: JSON.stringify(sentenceTimings),
    wordTimings: JSON.stringify(wordTimings),
  };
}

// Quick check: does a BookPage already have usable word timings?
export function hasWordTimings(page: { wordTimings?: string | null }): boolean {
  const v = String(page?.wordTimings || '').trim();
  return !!v && v !== '[]' && v !== 'null';
}