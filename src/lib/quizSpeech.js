import { pickPreferredVoice, SPEECH_PITCH, SPEECH_RATE } from "@/lib/browserSpeech";

// Read-aloud for the end-of-story check. It speaks with the same device voice
// the reader narrates pages with — the narrator voice the family has selected —
// so a question sounds like the book did. Silent when the device has no speech,
// which leaves the questions fully readable on screen.

let chosenVoiceURI = "";
let audio = null;

// The voice picked in the reader's settings, if the family chose one.
export function setQuizVoice(voiceURI) {
  chosenVoiceURI = voiceURI || "";
}

export function stopQuizSpeech() {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* no speech on this device */
  }
  if (audio) {
    try {
      audio.pause();
    } catch {
      /* nothing playing */
    }
  }
}

function synth() {
  return typeof window !== "undefined" ? window.speechSynthesis : null;
}

// Speaks the lines one after another, in order.
export function speakQuizText(lines) {
  const engine = synth();
  const list = (Array.isArray(lines) ? lines : [lines]).map((line) => String(line || "").trim()).filter(Boolean);
  if (!engine || list.length === 0) return;
  stopQuizSpeech();
  const voices = engine.getVoices() || [];
  const voice = voices.find((v) => v.voiceURI === chosenVoiceURI) || pickPreferredVoice(voices, "en");
  list.forEach((line) => {
    const utterance = new SpeechSynthesisUtterance(line);
    if (voice) utterance.voice = voice;
    utterance.rate = SPEECH_RATE;
    utterance.pitch = SPEECH_PITCH;
    try {
      engine.speak(utterance);
    } catch {
      /* the device refused speech — the text is still on screen */
    }
  });
}

// Plays a stored reading of the question, or speaks the fallback lines when the
// clip is missing or will not play. Resolves either way: the child can always
// carry on.
export function playQuizClip(url, fallbackLines) {
  stopQuizSpeech();
  if (!url) {
    speakQuizText(fallbackLines);
    return;
  }
  if (!audio) audio = new Audio();
  audio.src = url;
  audio.onended = null;
  audio.onerror = () => speakQuizText(fallbackLines);
  audio.play().catch(() => speakQuizText(fallbackLines));
}