// The read-aloud half of the end-of-story reading check. The child reads one
// page of the story they have just finished out loud, and the page becomes the
// measure: how many words, how long it took, and how many words were tricky.
// Everything here is plain arithmetic on the reader's own page text, so it works
// on a downloaded book with no connection.

const MIN_PASSAGE_WORDS = 25;
const MAX_PASSAGE_WORDS = 80;
const MAX_PASSAGE_SECONDS = 120;

export function pageText(page) {
  return (page?.paragraphs || [])
    .map((paragraph) => paragraph?.text || "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text) {
  return String(text || "")
    .split(/\s+/)
    .filter(Boolean)
    .map((value) => ({ text: value, word: /[\p{L}\p{N}]/u.test(value) }));
}

export function countWords(text) {
  return tokenize(text).filter((token) => token.word).length;
}

// Whole sentences up to a comfortable length, so a passage never ends mid-sentence.
function trimToWords(text, max) {
  const sentences = String(text || "").match(/[^.!?…]+[.!?…]+["'”’»)\]]*\s*|[^.!?…]+$/g) || [text];
  let out = "";
  for (const sentence of sentences) {
    const next = `${out} ${sentence}`.trim();
    if (countWords(next) > max && countWords(out) > 0) break;
    out = next;
  }
  const value = out.trim() || String(text || "").trim();
  // One very long sentence is cut at a word boundary rather than left as a
  // passage nobody could read in a minute.
  const words = value.split(/\s+/).filter(Boolean);
  return countWords(value) > max ? words.slice(0, max).join(" ") : value;
}

// One page from the later part of the story, long enough to be a real read and
// short enough to finish in about a minute. A picture book with very little text
// per page borrows the next page so the sample is never just a few words.
export function pickPassage(pages) {
  const list = (Array.isArray(pages) ? pages : [])
    .map((page) => ({ pageNumber: page?.pageNumber || null, text: pageText(page) }))
    .filter((page) => countWords(page.text) >= 8);
  if (list.length === 0) return null;

  const roomy = list.filter((page) => {
    const words = countWords(page.text);
    return words >= MIN_PASSAGE_WORDS && words <= MAX_PASSAGE_WORDS;
  });
  const pool = roomy.length > 0 ? roomy : list;
  const laterHalf = pool.slice(Math.floor(pool.length / 2));
  const chosen = (laterHalf.length > 0 ? laterHalf : pool)[0];

  let text = trimToWords(chosen.text, MAX_PASSAGE_WORDS);
  const position = list.indexOf(chosen);
  let next = position + 1;
  while (countWords(text) < MIN_PASSAGE_WORDS && next < list.length) {
    text = `${text} ${list[next].text}`.trim();
    next += 1;
  }

  return {
    pageNumber: chosen.pageNumber,
    text,
    tokens: tokenize(text),
    words: countWords(text),
  };
}

// Words read correctly per minute and the share of words that came easily. The
// time is held to the same bounds the server checks, so the number shown here is
// the number that gets saved.
export function fluencyStats({ words, tricky = 0, seconds, pageNumber = null }) {
  const total = Math.max(0, Math.round(Number(words) || 0));
  const missed = Math.max(0, Math.min(total, Math.round(Number(tricky) || 0)));
  const elapsed = Math.max(3, Math.min(MAX_PASSAGE_SECONDS, Math.round(Number(seconds) || 0)));
  const correct = total - missed;
  return {
    words: total,
    correct,
    tricky: missed,
    seconds: elapsed,
    wpm: Math.round(correct / (elapsed / 60)),
    accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
    page: pageNumber,
  };
}

// The accuracy bands a running record uses: 95% and above is a smooth read,
// 90-94% leaves a word or two to practise, below that is worth reading together.
export function accuracyNote(accuracy) {
  if (accuracy >= 95) return "Smooth reading. Almost every word came easily.";
  if (accuracy >= 90) return "Steady reading. One or two words to practise together.";
  return "A page to read again together, slowly, side by side.";
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}