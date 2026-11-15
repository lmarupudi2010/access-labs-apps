// Speaking the phonics sounds. A recorded clip is used when a lesson carries
// one; otherwise the device's own voice says the sound, slowly enough for a
// three-year-old to copy it.

let current = null;
let voiceCache = [];

function loadVoices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  voiceCache = window.speechSynthesis.getVoices() || [];
  return voiceCache;
}

function pickVoice() {
  const voices = voiceCache.length ? voiceCache : loadVoices();
  return (
    voices.find((v) => /en[-_]US/i.test(v.lang) && /natural|enhanced|google|siri/i.test(v.name)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null
  );
}

function utter(text, { rate, pitch, onWord }) {
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(String(text));
  const voice = pickVoice();
  if (voice) utterance.voice = voice;
  utterance.lang = (voice && voice.lang) || "en-US";
  utterance.rate = rate;
  utterance.pitch = pitch;
  if (onWord) {
    utterance.onboundary = (event) => {
      if (event.name === "word" || event.name === undefined) onWord(event.charIndex || 0);
    };
  }
  current = utterance;
  window.speechSynthesis.speak(utterance);
  // Some browsers leave a freshly queued utterance paused, which is what made
  // the first tap silent.
  if (window.speechSynthesis.paused) window.speechSynthesis.resume();
}

export function speak(text, { rate = 0.75, pitch = 1.05, onWord } = {}) {
  if (!text) return;
  if (typeof window === "undefined" || !window.speechSynthesis) return;

  // The browser's voice list arrives a moment after the page loads, and a sound
  // asked for before that is dropped silently. Wait for it once, then say it.
  if (!loadVoices().length) {
    let done = false;
    const say = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener("voiceschanged", say);
      utter(text, { rate, pitch, onWord });
    };
    window.speechSynthesis.addEventListener("voiceschanged", say);
    window.setTimeout(say, 800);
    return;
  }

  utter(text, { rate, pitch, onWord });
}

export function stopSpeaking() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  current = null;
}

// Play a lesson's recorded sound when it has one, else speak it.
export async function playSound({ audioUrl, say }) {
  if (audioUrl) {
    try {
      const audio = new Audio(audioUrl);
      await audio.play();
      return;
    } catch {
      /* fall through to the device voice */
    }
  }
  speak(say);
}