// Device-speech preferences for the reader's client-side narration.
//
// A browser exposes a long, uneven list of system voices. Storybook reading
// wants the best of them and a delivery tuned for children, so voices whose
// names promise quality (Google / Natural / Enhanced / Premium / Neural) are
// preferred, the device's own language comes first, and pitch stays inside the
// warm, unhurried range that reads well to a child.

export const SPEECH_PITCH = 1.05; // tuned default, inside the 1.0–1.1 range
export const SPEECH_PITCH_MIN = 1.0;
export const SPEECH_PITCH_MAX = 1.1;
export const SPEECH_RATE = 0.9; // tuned default, inside the 0.85–0.95 range

const QUALITY_HINTS = [/natural/i, /enhanced/i, /premium/i, /neural/i, /google/i, /siri/i];

const nameOf = (voice) => `${(voice && voice.name) || ""} ${(voice && voice.voiceURI) || ""}`;

export function isHighQualityVoice(voice) {
  return QUALITY_HINTS.some((hint) => hint.test(nameOf(voice)));
}

// English is the app's default narration language, so a device's American or
// British English voice comes before any other English variant.
const PREFERRED_ENGLISH = ["en-us", "en-gb"];

// Spanish narration prefers a Latin American voice, then a Castilian one, then
// any other Spanish voice the device happens to install — in that order.
const PREFERRED_SPANISH = ["es-mx", "es-419", "es-us", "es-es"];

// How well a voice suits the narration language: a voice of the requested
// language first — and for English the en-US / en-GB default ahead of other
// English variants. 0 means the voice speaks a different language. An unset
// language is English, never a device default.
function languageRank(voice, language) {
  const tag = String((voice && voice.lang) || "").toLowerCase().replace("_", "-");
  const code = String(language || "").toLowerCase().slice(0, 2) || "en";
  if (!tag.startsWith(code)) return 0;
  if (code === "en") return PREFERRED_ENGLISH.includes(tag) ? 3 : 1;
  if (code === "es") {
    const rank = PREFERRED_SPANISH.indexOf(tag);
    return rank === -1 ? 2 : 5 - rank; // es-MX 5, es-419 4, es-US 3, es-ES 2, other es 2
  }
  return 2;
}

function speaksLanguage(voice, language) {
  return languageRank(voice, language) > 0;
}

// What the reader offers: the high-quality voices when the device has any,
// otherwise every voice — the current narration language first in both cases.
export function preferQualityVoices(voices, language) {
  const all = (Array.isArray(voices) ? voices : []).filter(Boolean);
  const quality = all.filter(isHighQualityVoice);
  const list = quality.length ? quality : all;
  return list.slice().sort((a, b) => languageRank(b, language) - languageRank(a, language));
}

// The voice the reader speaks with when the family has not picked one.
export function pickPreferredVoice(voices, language) {
  const list = preferQualityVoices(voices, language);
  return list.find((voice) => speaksLanguage(voice, language)) || list[0] || null;
}

// The voice for a language that the device must actually speak: a voice of that
// language, or null. Never another language's voice — reading Spanish aloud with
// an English voice is worse than saying plainly that no Spanish voice is
// installed.
export function voiceForLanguage(voices, language) {
  // Every installed voice in that language is considered, and a quality-sounding
  // name is only a preference — never a filter. Filtering by name first would
  // pass over a perfectly good Telugu voice simply because it is called
  // "Telugu" and not "Telugu Natural".
  const matching = (Array.isArray(voices) ? voices : [])
    .filter(Boolean)
    .filter((voice) => speaksLanguage(voice, language));
  if (matching.length === 0) return null;
  const quality = matching.filter(isHighQualityVoice);
  const list = quality.length ? quality : matching;
  return list.slice().sort((a, b) => languageRank(b, language) - languageRank(a, language))[0] || null;
}

// True when the device offers any voice in that language at all.
export function hasVoiceForLanguage(voices, language) {
  return (Array.isArray(voices) ? voices : []).some((v) => speaksLanguage(v, language));
}

// Keep the voice inside the range that reads warmly to children: an untouched
// setting gets the tuned default, a deliberate one is held to that range.
export function speechPitch(pitch) {
  const value = Number(pitch);
  if (!Number.isFinite(value) || value === 1) return SPEECH_PITCH;
  return Math.min(SPEECH_PITCH_MAX, Math.max(SPEECH_PITCH_MIN, value));
}