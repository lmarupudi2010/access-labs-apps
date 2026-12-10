import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { flatSentences } from "@/lib/readerPages";
import { speedRate } from "@/lib/readerSpeeds";
import { DEFAULT_VOICE } from "@/lib/voices";
import { pickPreferredVoice, voiceForLanguage } from "@/lib/browserSpeech";

// Listen mode's playback engine: one page after another, without stopping.
//
// A page plays the narration the app already holds for it — its own stored
// recording, or the narration its chosen voice asks the app's narration service
// for (the same call the reader makes, cached server-side by page and voice).
// When no audio can be had, the device's own voice reads the page, exactly as
// the reader falls back. Nothing new is uploaded: every page is narrated from
// the book's existing text and voice.
//
// The page list is the book's own pages, in order, so "continuous" means the
// last word of one page is followed by the first word of the next.

const FADE_MS = 8000;
const FADE_STEPS = 24;

export default function useListenPlayback({
  bookId,
  pages,
  language = "en",
  voice = DEFAULT_VOICE,
  speed = "normal",
  volume = 1,
  guestPassToken = "",
  onFinish,
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [sleepMinutes, setSleepMinutes] = useState(null);
  const [remainingMs, setRemainingMs] = useState(0);

  const pagesRef = useRef(pages || []);
  const indexRef = useRef(0);
  const playingRef = useRef(false);
  // Which engine is speaking right now: "audio" (a narration file) or "speech".
  const engineRef = useRef(null);
  const tokenRef = useRef(0);
  const voiceRef = useRef(voice);
  const speedRef = useRef(speed);
  const volumeRef = useRef(volume);
  const languageRef = useRef(language);
  const onFinishRef = useRef(onFinish);
  const generatedRef = useRef(new Map());
  const audioRef = useRef(null);
  const sleepRef = useRef({ deadline: 0, tick: null, fade: null, fading: false });
  const playIndexRef = useRef(() => {});
  const advanceRef = useRef(() => {});

  useEffect(() => { pagesRef.current = pages || []; }, [pages]);
  useEffect(() => { voiceRef.current = voice; }, [voice]);
  useEffect(() => { speedRef.current = speed; }, [speed]);
  useEffect(() => { volumeRef.current = volume; }, [volume]);
  useEffect(() => { languageRef.current = language; }, [language]);
  useEffect(() => { onFinishRef.current = onFinish; }, [onFinish]);

  const audioEl = useCallback(() => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = "auto";
      audioRef.current = el;
    }
    return audioRef.current;
  }, []);

  const stopSpeech = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
  }, []);

  const finish = useCallback(() => {
    tokenRef.current += 1;
    playingRef.current = false;
    engineRef.current = null;
    setPlaying(false);
    setLoading(false);
    if (onFinishRef.current) onFinishRef.current();
  }, []);

  // The device's own voice reads one page. Returns false when this device has
  // nothing to speak with, so the caller can say so plainly.
  const speakPage = useCallback((page, token) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    const text = flatSentences(page).join(" ").trim();
    if (!text) return false;
    const synth = window.speechSynthesis;
    synth.cancel();
    if (synth.paused) synth.resume();
    const lang = String(languageRef.current || "en").toLowerCase().slice(0, 2);
    let list = [];
    try {
      list = synth.getVoices() || [];
    } catch {
      list = [];
    }
    const chosen = voiceForLanguage(list, lang) || pickPreferredVoice(list, lang) || null;
    const utterance = new SpeechSynthesisUtterance(text);
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang || undefined;
    }
    utterance.rate = speedRate(speedRef.current);
    utterance.onend = () => {
      if (token === tokenRef.current) advanceRef.current(token);
    };
    utterance.onerror = () => {
      if (token === tokenRef.current) advanceRef.current(token);
    };
    engineRef.current = "speech";
    synth.speak(utterance);
    return true;
  }, []);

  const advance = useCallback((token) => {
    if (token !== tokenRef.current) return;
    const next = indexRef.current + 1;
    if (next >= pagesRef.current.length) {
      finish();
      return;
    }
    playIndexRef.current(next);
  }, [finish]);
  useEffect(() => { advanceRef.current = advance; }, [advance]);

  // The page's own recording when the book's default voice is chosen; otherwise
  // the narration the app's narration service makes for that voice (and caches).
  // Falling back to whatever narration the page already has keeps a page
  // audible instead of silent.
  const pageKey = useCallback(
    (page) => `${page.pageNumber || page.bookPageId || ""}|${voiceRef.current}|${languageRef.current}`,
    []
  );

  const sourceFor = useCallback(async (page) => {
    const key = pageKey(page);
    const cached = generatedRef.current.get(key);
    if (cached) return cached;
    const stored = page.audioUrl || page.narrationUrl || null;
    if (stored && voiceRef.current === DEFAULT_VOICE) return stored;
    const text = flatSentences(page).join(" ").trim();
    if (text) {
      try {
        const res = await base44.functions.invoke("generateReadAlongNarration", {
          bookId,
          text,
          voiceName: voiceRef.current,
          language: languageRef.current,
          guestPassToken,
          bookPageId: page.bookPageId || null,
          pageIndex: page.pageNumber || null,
        });
        const url = (res && res.data && res.data.audioUrl) || null;
        if (url) {
          generatedRef.current.set(key, url);
          return url;
        }
      } catch {
        // No narration for this voice: the page's own audio, or the device.
      }
    }
    return stored;
  }, [bookId, guestPassToken, pageKey]);

  const playIndex = useCallback(async (next) => {
    const page = pagesRef.current[next];
    if (!page) {
      finish();
      return;
    }
    const token = ++tokenRef.current;
    const el = audioRef.current;
    if (el) {
      el.onended = null;
      el.onerror = null;
      el.pause();
    }
    stopSpeech();
    indexRef.current = next;
    setIndex(next);
    setMessage("");
    setLoading(true);
    setPlaying(true);
    playingRef.current = true;

    const src = await sourceFor(page);
    if (token !== tokenRef.current) return;
    setLoading(false);

    if (src) {
      const audio = audioEl();
      engineRef.current = "audio";
      audio.onended = () => advanceRef.current(token);
      audio.onerror = () => {
        if (token !== tokenRef.current) return;
        if (!speakPage(page, token)) {
          setMessage("Narration isn't available for this page just now.");
          playingRef.current = false;
          setPlaying(false);
        }
      };
      audio.src = src;
      if (!sleepRef.current.fading) audio.volume = volumeRef.current;
      audio.playbackRate = speedRate(speedRef.current);
      audio.preservesPitch = true;
      audio.mozPreservesPitch = true;
      audio.webkitPreservesPitch = true;
      const started = audio.play();
      if (started && typeof started.catch === "function") {
        started.catch((err) => {
          if (err && err.name === "AbortError") return;
          if (token !== tokenRef.current) return;
          if (!speakPage(page, token)) {
            setMessage("Narration isn't available for this page just now.");
            playingRef.current = false;
            setPlaying(false);
          }
        });
      }
      return;
    }

    if (!speakPage(page, token)) {
      setMessage("This page has no narration this device can play.");
      playingRef.current = false;
      setPlaying(false);
    }
  }, [audioEl, finish, sourceFor, speakPage, stopSpeech]);
  useEffect(() => { playIndexRef.current = playIndex; }, [playIndex]);

  // The next page is asked for while this one plays, so the page after it
  // starts at once instead of waiting for narration to arrive. A page that
  // already carries its own audio needs no request at all.
  useEffect(() => {
    if (!playing) return;
    const next = (pagesRef.current || [])[index + 1];
    if (!next) return;
    const stored = next.audioUrl || next.narrationUrl || null;
    if (stored && voice === DEFAULT_VOICE) return;
    if (generatedRef.current.has(pageKey(next))) return;
    sourceFor(next).catch(() => {});
  }, [index, playing, voice, pageKey, sourceFor]);

  const pause = useCallback(() => {
    tokenRef.current += 1;
    const el = audioRef.current;
    if (el) {
      el.onended = null;
      el.onerror = null;
      el.pause();
    }
    stopSpeech();
    playingRef.current = false;
    setPlaying(false);
  }, [stopSpeech]);

  const play = useCallback(() => {
    if (playingRef.current) return;
    const el = audioRef.current;
    // A narration file resumes where it was paused; the device's voice starts
    // the page again, since a cancelled utterance cannot be picked back up.
    if (engineRef.current === "audio" && el && el.src && !el.ended && el.currentTime > 0) {
      const token = ++tokenRef.current;
      el.onended = () => advanceRef.current(token);
      playingRef.current = true;
      setPlaying(true);
      setMessage("");
      const started = el.play();
      if (started && typeof started.catch === "function") {
        started.catch(() => {
          if (token !== tokenRef.current) return;
          playingRef.current = false;
          setPlaying(false);
        });
      }
      return;
    }
    playIndex(indexRef.current);
  }, [playIndex]);

  const toggle = useCallback(() => {
    if (playingRef.current) pause();
    else play();
  }, [pause, play]);

  const goTo = useCallback((target) => {
    const last = Math.max(0, pagesRef.current.length - 1);
    const next = Math.max(0, Math.min(last, target));
    if (playingRef.current) {
      playIndex(next);
      return;
    }
    // A page picked while paused is where play begins: the file left over from
    // the page before it must not resume in its place.
    const el = audioRef.current;
    if (el) {
      el.onended = null;
      el.onerror = null;
      el.pause();
    }
    tokenRef.current += 1;
    engineRef.current = null;
    indexRef.current = next;
    setIndex(next);
  }, [playIndex]);

  const next = useCallback(() => goTo(indexRef.current + 1), [goTo]);
  const prev = useCallback(() => goTo(indexRef.current - 1), [goTo]);

  // A new pace reaches the file as it plays; the device's voice cannot change
  // pace mid-sentence, so it speaks the current page again at the new pace.
  const prevSpeedRef = useRef(speed);
  useEffect(() => {
    const el = audioRef.current;
    if (el) {
      el.playbackRate = speedRate(speed);
      el.preservesPitch = true;
    }
    if (prevSpeedRef.current === speed) return;
    prevSpeedRef.current = speed;
    if (playingRef.current && engineRef.current === "speech") playIndexRef.current(indexRef.current);
  }, [speed]);

  // A new voice is heard from the page on screen.
  const prevVoiceRef = useRef(voice);
  useEffect(() => {
    if (prevVoiceRef.current === voice) return;
    prevVoiceRef.current = voice;
    if (playingRef.current) playIndexRef.current(indexRef.current);
  }, [voice]);

  useEffect(() => {
    const el = audioRef.current;
    if (el && !sleepRef.current.fading) el.volume = volume;
  }, [volume]);

  const clearSleepTimers = useCallback(() => {
    const sleep = sleepRef.current;
    if (sleep.tick) clearInterval(sleep.tick);
    if (sleep.fade) clearInterval(sleep.fade);
    sleep.tick = null;
    sleep.fade = null;
    sleep.deadline = 0;
    sleep.fading = false;
  }, []);

  const stopForSleep = useCallback(() => {
    clearSleepTimers();
    tokenRef.current += 1;
    const el = audioRef.current;
    if (el) {
      el.onended = null;
      el.onerror = null;
      el.pause();
      el.volume = volumeRef.current;
    }
    stopSpeech();
    playingRef.current = false;
    setPlaying(false);
    setSleepMinutes(null);
    setRemainingMs(0);
  }, [clearSleepTimers, stopSpeech]);

  // The last seconds fade out rather than cutting off mid-sentence.
  const startFade = useCallback(() => {
    const sleep = sleepRef.current;
    if (sleep.fading) return;
    sleep.fading = true;
    const el = audioRef.current;
    const base = volumeRef.current;
    let step = 0;
    sleep.fade = setInterval(() => {
      step += 1;
      if (el) el.volume = Math.max(0, base * (1 - step / FADE_STEPS));
      if (step >= FADE_STEPS) stopForSleep();
    }, Math.max(120, FADE_MS / FADE_STEPS));
  }, [stopForSleep]);

  const setSleep = useCallback((minutes) => {
    clearSleepTimers();
    if (!minutes) {
      setSleepMinutes(null);
      setRemainingMs(0);
      const el = audioRef.current;
      if (el) el.volume = volumeRef.current;
      return;
    }
    setSleepMinutes(minutes);
    const deadline = Date.now() + minutes * 60000;
    sleepRef.current.deadline = deadline;
    setRemainingMs(minutes * 60000);
    sleepRef.current.tick = setInterval(() => {
      const left = deadline - Date.now();
      setRemainingMs(Math.max(0, left));
      if (left <= 0) stopForSleep();
      else if (left <= FADE_MS) startFade();
    }, 1000);
  }, [clearSleepTimers, startFade, stopForSleep]);

  // Leaving the page silences the narration and the timer with it.
  useEffect(() => () => {
    clearSleepTimers();
    tokenRef.current += 1;
    const el = audioRef.current;
    if (el) {
      el.onended = null;
      el.onerror = null;
      el.pause();
    }
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  }, [clearSleepTimers]);

  return {
    index,
    page: (pages || [])[index] || null,
    playing,
    loading,
    message,
    sleepMinutes,
    remainingMs,
    play,
    pause,
    toggle,
    next,
    prev,
    goTo,
    setSleep,
  };
}