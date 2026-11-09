// Speaking the phonics sounds. A recorded clip is used when a lesson carries
// one; otherwise the device's own voice says the sound, slowly enough for a
// three-year-old to copy it.

let current = null;

function pickVoice() {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  return (
    voices.find((v) => /en[-_]US/i.test(v.lang) && /natural|enhanced|google|siri/i.test(v.name)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null
  );
}

export function speak(text, { rate = 0.75, pitch = 1.05, onWord } = {}) {
  if (!text) return;
  if (typeof window === "undefined" || !window.speechSynthesis) return;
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