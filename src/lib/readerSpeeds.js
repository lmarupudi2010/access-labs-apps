// Narration pace presets for the read-along reader.
export const SPEEDS = [
  { key: "slow", label: "Slow", rate: 0.75 },
  { key: "normal", label: "Normal", rate: 0.9 },
  { key: "fast", label: "Fast", rate: 1.1 },
];

// Playback rate for a pace key. Each call site keeps its own historical
// fallback (the speed control and the narration fetcher used 0.9, the audio
// element 1).
export const speedRate = (key, fallback = 1) =>
  SPEEDS.find((s) => s.key === key)?.rate ?? fallback;