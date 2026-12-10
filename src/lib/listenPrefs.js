// The voice and pace a listener last chose in Listen mode, kept on this device
// so the next book opens the way they like it. Both values come from the app's
// one voice list and one pace list — nothing new is invented here.

import { DEFAULT_VOICE, VOICE_KEYS } from "@/lib/voices";
import { DEFAULT_SPEED, SPEEDS } from "@/lib/readerSpeeds";

const VOICE_KEY = "accesslabs:listen-voice";
const SPEED_KEY = "accesslabs:listen-speed";

export function readListenPrefs() {
  try {
    const voice = window.localStorage.getItem(VOICE_KEY);
    const speed = window.localStorage.getItem(SPEED_KEY);
    return {
      voice: VOICE_KEYS.includes(voice) ? voice : DEFAULT_VOICE,
      speed: SPEEDS.some((s) => s.key === speed) ? speed : DEFAULT_SPEED,
    };
  } catch {
    return { voice: DEFAULT_VOICE, speed: DEFAULT_SPEED };
  }
}

export function saveListenPrefs({ voice, speed }) {
  try {
    if (VOICE_KEYS.includes(voice)) window.localStorage.setItem(VOICE_KEY, voice);
    if (SPEEDS.some((s) => s.key === speed)) window.localStorage.setItem(SPEED_KEY, speed);
  } catch {
    // Storage blocked: the choice still holds for this visit.
  }
}