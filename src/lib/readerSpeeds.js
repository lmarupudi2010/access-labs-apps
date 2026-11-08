// Narration pace presets for the read-along reader.
//
// These are the ONLY three rates the reader ever speaks at or writes to
// ReaderPreference.rate. They are deliberately far apart (0.60 / 1.00 / 1.35)
// so a child can hear which one is chosen, and each pace also owns the pause it
// leaves between sentences: a slow pace breathes, a fast one runs on.
export const SPEEDS = [
  {
    key: "slow",
    label: "Slow",
    sub: "ages 3 to 5, follow every word",
    rate: 0.6,
    sentenceGapMs: 650,
  },
  {
    key: "normal",
    label: "Normal",
    sub: "ages 6 to 9",
    rate: 1,
    sentenceGapMs: 300,
  },
  {
    key: "fast",
    label: "Fast",
    sub: "ages 10 to 15 and adults",
    rate: 1.35,
    sentenceGapMs: 120,
  },
];

export const DEFAULT_SPEED = "normal";

// The canonical rates, in the order the control shows them.
export const SPEED_RATES = SPEEDS.map((s) => s.rate);

// The pace key nearest a stored rate — a record holding an older or unexpected
// number (0.75, 0.9, 1.1) still opens on a pace the control can show.
export function speedForRate(rate) {
  const value = Number(rate);
  if (!Number.isFinite(value)) return DEFAULT_SPEED;
  let best = SPEEDS[0];
  let bestDiff = Infinity;
  for (const s of SPEEDS) {
    const d = Math.abs(s.rate - value);
    if (d < bestDiff) {
      bestDiff = d;
      best = s;
    }
  }
  return best.key;
}

// Playback rate for a pace. Accepts a key, or a stored rate number, so no call
// site can fall through to a default while a real pace is in force.
export function speedRate(key, fallback = 1) {
  if (typeof key === "number") {
    return SPEEDS.find((s) => s.key === speedForRate(key))?.rate ?? fallback;
  }
  return SPEEDS.find((s) => s.key === key)?.rate ?? fallback;
}

// The pause the voice leaves after a sentence at this pace.
export function sentenceGapMs(key) {
  const rate = speedRate(key);
  return SPEEDS.find((s) => s.rate === rate)?.sentenceGapMs ?? 300;
}

// "Slow · ages 3 to 5, follow every word"
export function speedLabel(key) {
  const speed = SPEEDS.find((s) => s.key === key);
  return speed ? `${speed.label} · ${speed.sub}` : "";
}