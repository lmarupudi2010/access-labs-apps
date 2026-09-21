// The only narration voices allowed anywhere in the app. Mirrors the
// generateReadAlongNarration backend whitelist (river/honey/sunny/storm/spark).
// Browser Web Speech is a silent fallback only — never surface system voices.
export const VOICES = [
  { key: "river", label: "River (calm)" },
  { key: "honey", label: "Honey (warm)" },
  { key: "sunny", label: "Sunny (cheerful)" },
  { key: "storm", label: "Storm (storyteller)" },
  { key: "spark", label: "Spark (playful)" },
];
export const DEFAULT_VOICE = "honey";
export const VOICE_KEYS = VOICES.map((v) => v.key);

// Coerce any stored/incoming voice to a whitelist value, falling back to honey.
export function normalizeVoice(v) {
  return VOICE_KEYS.includes(v) ? v : DEFAULT_VOICE;
}