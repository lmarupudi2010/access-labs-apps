// Helpers for the storybook read-along reader. The built-in warm voices
// (GenerateSpeech) do not expose word/sentence timing, so we estimate sentence
// boundaries from the text and distribute the audio duration proportionally by
// character count. This gives gentle, approximate sentence highlighting that
// stays in sync with the narration as it plays.

export function splitSentences(text) {
  const t = (text || "").trim();
  if (!t) return [];
  const matches = t.match(/[^.!?…]+[.!?…]*\s*/g);
  if (!matches) return [t];
  return matches.map((s) => s.trim()).filter(Boolean);
}

// [{ start, end, text }] in milliseconds. durationMs is the page's narration
// duration (from GenerateSpeech estimate, persisted on the page). When unknown,
// estimate ~15 chars/sec (mirrors the backend duration estimate).
export function computeSentenceTimings(text, durationMs) {
  const sentences = splitSentences(text);
  if (!sentences.length) return [];
  const totalChars = sentences.reduce((sum, s) => sum + s.length, 0) || 1;
  const total =
    durationMs && durationMs > 0
      ? durationMs
      : Math.max(2000, totalChars * (1000 / 15));
  let t = 0;
  return sentences.map((s) => {
    const dur = Math.max(300, (s.length / totalChars) * total);
    const seg = { start: t, end: t + dur, text: s };
    t += dur;
    return seg;
  });
}