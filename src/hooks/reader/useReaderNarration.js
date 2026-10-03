import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { flatSentences } from "@/lib/readerPages";
import { computeWordOffsets } from "@/lib/readerNarration";
import {
  pickPreferredVoice,
  preferQualityVoices,
  speechPitch,
  SPEECH_RATE,
} from "@/lib/browserSpeech";
import { speedRate } from "@/lib/readerSpeeds";

// The reader's narration engine for one page at a time: the device's own voice
// speaks the page by default (free, and the voice's word boundaries drive the
// live highlight). A parent's own recording wins over it, and pre-recorded /
// cached backend narration stays as the fallback for a device without speech —
// plus the play/pause/stop controls, pace, mute/volume and the voice picker.
//
// Word highlighting is driven by the highlighting hook: device speech reports
// each word as it is spoken, and audio playback reports its position through
// the loaded timings.
export default function useReaderNarration({
  audioRef,
  pagesRef,
  pageIndexRef,
  pageIndex,
  bookId,
  speed,
  speedRef,
  pitchRef,
  narrationVoiceRef,
  languageRef,
  autoReadRef,
  activeRecordingRef,
  recordingTracksRef,
  narrationAudioUrl,
  setNarrationAudioUrl,
  narrationAudioUrlRef,
  highlightSentence,
  highlightWord,
  resetHighlights,
  onAdvance,
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  // True while the device's voice holds this page — speaking, or stopped part-way
  // through it waiting to resume. A held pause is not a finished page: pressing
  // play speaks the rest of the page from the word it stopped on.
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [narrationLoading, setNarrationLoading] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [browserVoices, setBrowserVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState("");

  const playingRef = useRef(false);
  const pausedRef = useRef(false);
  const stoppedRef = useRef(true);
  const narrationFetchIdRef = useRef(0);
  const wordOffsetsRef = useRef([]);
  const selectedVoiceURIRef = useRef("");
  const onAdvanceRef = useRef(onAdvance);
  // Which engine is narrating right now: "speech" (the device's own voices) or
  // "audio" (a parent's recording / an already-recorded file). Pause and resume
  // must reach the engine that is actually talking.
  const engineRef = useRef(null);
  const speakPageRef = useRef(() => {});
  // Character offset, in the page's own text, of the word the voice last reported.
  // A pause stops the voice and keeps this position; play speaks the rest of the
  // page from it.
  const speechPosRef = useRef(0);
  // Bumped whenever an utterance is retired (a new segment, a pause, a teardown),
  // so the stopped utterance's own boundary/end/error events can never be mistaken
  // for the new one's.
  const speechTokenRef = useRef(0);

  const ttsSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    onAdvanceRef.current = onAdvance;
  });

  useEffect(() => { playingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { selectedVoiceURIRef.current = selectedVoiceURI; }, [selectedVoiceURI]);

  // Keep the audio element at the selected pace.
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speedRate(speed);
    }
  }, [speed, audioRef]);

  // Device narration cannot change pace mid-sentence, so picking a new pace
  // restarts the page's narration at the new speed.
  useEffect(() => {
    if (!ttsSupported || engineRef.current !== "speech") return;
    if (!playingRef.current && !pausedRef.current) return;
    const page = pagesRef.current[pageIndexRef.current];
    if (!page) return;
    setIsPaused(false);
    pausedRef.current = false;
    setIsPlaying(true);
    playingRef.current = true;
    speakPageRef.current(page);
  }, [speed, ttsSupported, pagesRef, pageIndexRef]);

  // Load browser speechSynthesis voices for the in-reader voice select.
  // These are browser-provided system voices — separate from the five-voice
  // server TTS whitelist used for the companion chat narration feature.
  useEffect(() => {
    if (!ttsSupported) return;
    const load = () => {
      const all = window.speechSynthesis.getVoices();
      if (!all || !all.length) return;
      // Offer the device's best voices only, and auto-select one, so narration
      // sounds right with no setup: the highest-quality voice for the reader's
      // language when the device has one.
      const offered = preferQualityVoices(all, languageRef.current);
      setBrowserVoices(offered);
      setSelectedVoiceURI((prev) => {
        if (prev && offered.some((v) => v.voiceURI === prev)) return prev;
        const best = pickPreferredVoice(all, languageRef.current);
        return best ? best.voiceURI : (offered[0] ? offered[0].voiceURI : "");
      });
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      if (ttsSupported) window.speechSynthesis.onvoiceschanged = null;
    };
  }, [ttsSupported]);

  // Device narration needs both the API and an installed voice: the API exists in
  // every modern browser, but a browser with no voices installed speaks nothing.
  // Such a device must fall back to recorded/ingested audio instead of going
  // silent, so every "can we speak?" decision asks this rather than the API.
  const deviceVoiceCount = useCallback(() => {
    if (!ttsSupported) return 0;
    if (browserVoices.length) return browserVoices.length;
    try {
      return window.speechSynthesis.getVoices().length;
    } catch {
      return 0;
    }
  }, [ttsSupported, browserVoices]);

  // Cleanup speech on unmount.
  useEffect(() => {
    return () => {
      if (ttsSupported) window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  // Invalidate whatever is in flight and stop the audio element without
  // touching the React state the spread renders from. Restarting a page that
  // was simply idle used to run the full state clear again, which re-rendered
  // the whole spread a second time for no visible change.
  const cancelPendingPlayback = useCallback(() => {
    stoppedRef.current = true;
    narrationFetchIdRef.current += 1; // invalidate any in-flight backend narration
    setNarrationLoading(false);
    // Retire the current utterance so its late events cannot reach the next one,
    // and forget its position: a stop, a page turn or a replay starts at the first
    // word of the page.
    speechTokenRef.current += 1;
    speechPosRef.current = 0;
    if (ttsSupported) {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending || synth.paused) synth.cancel();
      if (synth.paused) synth.resume();
    }
    setIsSpeaking(false);
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
      } catch {}
    }
  }, [ttsSupported, audioRef]);

  const stopAll = useCallback(() => {
    cancelPendingPlayback();
    setNarrationAudioUrl(null);
    narrationAudioUrlRef.current = null;
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.currentTime = 0;
      } catch {}
    }
    resetHighlights();
  }, [cancelPendingPlayback, audioRef, setNarrationAudioUrl, narrationAudioUrlRef, resetHighlights]);

  // Speak the page, or the part of it still unspoken: `fromChar` is the character
  // offset, in the page's own text, the voice must start from. That is how the
  // reader resumes a paused page — never the engine's own pause()/resume(), which
  // hangs in WebKit/Chromium and can leave the page silent for good.
  const speakPage = useCallback((page, options) => {
    const fromChar = Math.max(0, Number(options && options.fromChar) || 0);
    if (!ttsSupported) {
      setIsPlaying(false);
      playingRef.current = false;
      return;
    }
    const synth = window.speechSynthesis;
    // Retire the outgoing utterance before cancelling it: the cancel fires its own
    // end/boundary/error events and none of them may touch the segment started
    // here. cancel() can also leave the engine flagged as paused, which would
    // swallow the utterance queued right after it.
    speechTokenRef.current += 1;
    const token = speechTokenRef.current;
    const alive = () => token === speechTokenRef.current && !stoppedRef.current;
    synth.cancel();
    if (synth.paused) synth.resume();
    const { fullText, offsets } = computeWordOffsets(page);
    const spokenText = fromChar > 0 ? fullText.slice(fromChar) : fullText;
    if (!spokenText.trim()) {
      setIsSpeaking(false);
      highlightSentence(-1);
      highlightWord(-1);
      setIsPlaying(false);
      playingRef.current = false;
      if (autoReadRef.current) onAdvanceRef.current(true);
      return;
    }
    wordOffsetsRef.current = offsets;
    speechPosRef.current = fromChar;
    const u = new SpeechSynthesisUtterance(spokenText);
    // Pace and pitch tuned for children's storybook reading (pitch 1.0–1.1).
    u.rate = speedRate(speedRef.current, SPEECH_RATE);
    u.pitch = speechPitch(pitchRef.current);
    const list = browserVoices.length ? browserVoices : window.speechSynthesis.getVoices();
    const voice =
      list.find((v) => v.voiceURI === selectedVoiceURIRef.current) ||
      pickPreferredVoice(list, languageRef.current);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang || undefined;
    }
    // Live word sync: the voice reports the character range it is speaking, so
    // the highlighted word follows the narration as it is spoken — no audio file
    // and no ingested timing needed.
    u.onboundary = (e) => {
      if (!alive()) return;
      if (e.name && e.name !== "word") return;
      // The voice reports its position inside the segment being spoken, so it is
      // shifted by that segment's start to sit back on the page's own text — the
      // space both the highlight lookup and a later pause work in.
      const charIndex = fromChar + (Number(e.charIndex) || 0);
      const entry =
        offsets.find((o) => charIndex >= o.start && charIndex < o.end) ||
        offsets.find((o) => o.start >= charIndex);
      if (!entry) return;
      speechPosRef.current = entry.start;
      highlightWord(entry.wi);
      highlightSentence(entry.si);
    };
    u.onend = () => {
      if (!alive()) return;
      highlightSentence(-1);
      highlightWord(-1);
      setIsPlaying(false);
      setIsSpeaking(false);
      playingRef.current = false;
      if (autoReadRef.current) onAdvanceRef.current(true);
    };
    u.onerror = () => {
      if (!alive()) return;
      setIsPlaying(false);
      setIsSpeaking(false);
      playingRef.current = false;
    };
    synth.speak(u);
    setIsSpeaking(true);
  }, [ttsSupported, browserVoices, speedRef, pitchRef, languageRef, autoReadRef, highlightSentence, highlightWord]);

  useEffect(() => {
    speakPageRef.current = speakPage;
  }, [speakPage]);

  const fetchBackendNarration = useCallback(async (page) => {
    const text = flatSentences(page).join(" ").trim();
    if (!text) return null;
    // Offline: read pre-cached narration from the offline library so karaoke
    // audio + timings play without a network call.
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      try {
        const { getOfflineNarration } = await import("@/lib/offlineLibrary");
        const cached = await getOfflineNarration(bookId, page.pageNumber, narrationVoiceRef.current, languageRef.current);
        if (cached && cached.audioUrl) {
          return { audioUrl: cached.audioUrl, wordTimings: cached.wordTimings, sentenceTimings: cached.sentenceTimings };
        }
      } catch {}
    }
    const fetchId = ++narrationFetchIdRef.current;
    setNarrationLoading(true);
    try {
      const res = await base44.functions.invoke("generateReadAlongNarration", {
        bookId,
        text,
        voiceName: narrationVoiceRef.current,
        language: languageRef.current,
        bookPageId: page.bookPageId || null,
        pageIndex: page.pageNumber || null,
      });
      if (fetchId !== narrationFetchIdRef.current) return null; // stale
      const data = res?.data || {};
      // Freshly generated narration carries estimated pacing, which is not
      // read-along timing: highlighting stays off until a timing record for this
      // page+language is loaded by the timing lookup.
      return data.audioUrl || null;
    } catch {
      if (fetchId !== narrationFetchIdRef.current) return null;
      return null;
    } finally {
      if (fetchId === narrationFetchIdRef.current) setNarrationLoading(false);
    }
  }, [bookId, narrationVoiceRef, languageRef]);

  // Point the shared audio element at a source and start it. `ttsFallback`
  // keeps the previous behaviour: a source that refuses to play falls back to
  // browser speech (never for a parent's own recording).
  const playAudioSource = useCallback((src, page, { ttsFallback }) => {
    const audio = audioRef.current;
    if (!audio) return;
    engineRef.current = "audio";
    audio.src = src;
    audio.muted = muted;
    audio.volume = volume;
    audio.currentTime = 0;
    audio.play().catch(() => {
      setAudioFailed(true);
      if (ttsFallback && deviceVoiceCount() > 0) {
        engineRef.current = "speech";
        speakPage(page);
      } else {
        setIsPlaying(false);
        playingRef.current = false;
      }
    });
  }, [audioRef, muted, volume, deviceVoiceCount, speakPage]);

  // Warm the next page while this one is on screen, so a turn starts straight
  // away. A page whose narration is already ingested is merely fetched by an
  // off-screen audio element (bandwidth only); a page that still needs dynamic
  // generation is generated in the background only while narration is actually
  // running — that listener is certain to reach it, and the url it returns
  // plays instantly on arrival.
  const prefetchedRef = useRef({ key: null, audio: null });
  const prefetchWarmedRef = useRef(new Set());
  const warmedAudioRef = useRef(new Map());

  useEffect(() => {
    const next = pagesRef.current[pageIndex + 1];
    if (!next) return;
    // Device narration needs no audio file, so warming the next page would only
    // ask the server for narration nobody is going to play. A parent's own
    // recording is still warmed as before.
    if (deviceVoiceCount() > 0 && !activeRecordingRef.current) return;
    const ingested =
      (recordingTracksRef.current && recordingTracksRef.current[next.pageNumber]) ||
      next.narrationUrl ||
      next.audioUrl ||
      null;
    if (ingested) {
      if (prefetchedRef.current.key === ingested) return;
      const audio = new Audio();
      audio.preload = "auto";
      audio.src = ingested;
      audio.load();
      prefetchedRef.current = { key: ingested, audio };
      return;
    }
    if (!isPlaying) return;
    const warmKey = `${next.pageNumber}|${narrationVoiceRef.current}|${languageRef.current}`;
    if (prefetchWarmedRef.current.has(warmKey)) return;
    const text = flatSentences(next).join(" ").trim();
    if (!text) return;
    prefetchWarmedRef.current.add(warmKey);
    base44.functions
      .invoke("generateReadAlongNarration", {
        bookId,
        text,
        voiceName: narrationVoiceRef.current,
        language: languageRef.current,
        bookPageId: next.bookPageId || null,
        pageIndex: next.pageNumber || null,
      })
      .then((res) => {
        const url = (res && res.data && res.data.audioUrl) || null;
        if (url) warmedAudioRef.current.set(warmKey, url);
      })
      .catch(() => {});
  }, [pageIndex, isPlaying, bookId, pagesRef, recordingTracksRef, narrationVoiceRef, languageRef, deviceVoiceCount]);

  const playCurrentPage = useCallback(() => {
    const page = pagesRef.current[pageIndexRef.current];
    if (!page) return;
    // Tear down only what is actually running. Clearing the audio and
    // highlight state again for an idle page re-rendered the spread a second
    // time — same page, same DOM, one extra render.
    if (playingRef.current || pausedRef.current || narrationAudioUrlRef.current) stopAll();
    else cancelPendingPlayback();
    setAudioFailed(false);
    stoppedRef.current = false;
    setIsPlaying(true);
    setIsPaused(false);
    playingRef.current = true;
    // Recording mode (parent's own narration) overrides pre-recorded + TTS.
    const recSrc = activeRecordingRef.current
      ? (recordingTracksRef.current[page.pageNumber] || null)
      : null;
    // Pre-ingested narration — the page's own Cloudflare R2 url, or one warmed
    // in the background for this page — plays straight away, with no backend
    // round-trip and no waiting spinner.
    const narrationKey = `${page.pageNumber}|${narrationVoiceRef.current}|${languageRef.current}`;
    const warmedUrl = warmedAudioRef.current.get(narrationKey) || null;
    const ingestedSrc = page.narrationUrl || page.audioUrl || warmedUrl || null;
    const audioSrc = recSrc || ingestedSrc;
    // Device narration leads: the reader's own voice speaks the page and reports
    // each word as it is spoken, so there is nothing to fetch and no server
    // cost. A parent's own recording still wins, and a device without speech
    // falls through to the recorded/ingested audio below exactly as before.
    if (!recSrc && deviceVoiceCount() > 0) {
      engineRef.current = "speech";
      speakPage(page);
      return;
    }
    if (audioSrc) {
      if (warmedUrl && audioSrc === warmedUrl) {
        // A warmed url is treated exactly like a freshly fetched one, so the
        // page's timing lookup still runs.
        setNarrationAudioUrl(warmedUrl);
        narrationAudioUrlRef.current = warmedUrl;
      }
      playAudioSource(audioSrc, page, { ttsFallback: !recSrc });
      return;
    }
    // No pre-recorded narration: use backend narration with the selected
    // voice. The spinner shown by the play button is the only visible change —
    // the spread itself is never unmounted or re-keyed. Falls back to browser
    // TTS if the backend call fails/empty.
    fetchBackendNarration(page).then((url) => {
      if (stoppedRef.current) return;
      if (url) {
        setNarrationAudioUrl(url);
        narrationAudioUrlRef.current = url;
        playAudioSource(url, page, { ttsFallback: true });
      } else if (deviceVoiceCount() > 0) {
        speakPage(page);
      } else {
        setAudioFailed(true);
        setIsPlaying(false);
        playingRef.current = false;
      }
    });
  }, [stopAll, cancelPendingPlayback, muted, volume, deviceVoiceCount, speakPage, playAudioSource, fetchBackendNarration, audioRef, pagesRef, pageIndexRef, activeRecordingRef, recordingTracksRef, narrationVoiceRef, languageRef, setNarrationAudioUrl, narrationAudioUrlRef]);

  const markPlaying = useCallback(() => {
    setIsPlaying(true);
    setIsPaused(false);
    playingRef.current = true;
  }, []);

  // Pause device narration by stopping the voice outright and remembering the word
  // it had reached. The engine's own pause()/resume() is the path that hangs in
  // WebKit/Chromium, so the rest of the page is re-spoken from that word instead —
  // the highlight stays frozen where it was until the voice reports the next one.
  const pauseSpeech = useCallback(() => {
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;
    speechTokenRef.current += 1; // the cancelled utterance's events are now stale
    synth.cancel();
    if (synth.paused) synth.resume();
    setIsPlaying(false);
    setIsPaused(true);
    setIsSpeaking(true); // this page is still held, at the word it stopped on
    playingRef.current = false;
  }, [ttsSupported]);

  // Resume: speak what is left of the page from the word the pause stopped on, as
  // its own utterance. Nothing else is cleared, so the highlight rests on the
  // paused word until the voice reports the word it starts on.
  const resumeSpeech = useCallback(() => {
    const page = pagesRef.current[pageIndexRef.current];
    if (!page) return;
    setIsPaused(false);
    setIsPlaying(true);
    setIsSpeaking(true);
    playingRef.current = true;
    stoppedRef.current = false;
    speakPage(page, { fromChar: speechPosRef.current });
  }, [pagesRef, pageIndexRef, speakPage]);

  // Play / pause / resume. Device narration never rides the engine's own pause and
  // resume; a pause stops the voice, and play speaks the rest of the page afresh.
  const togglePlayPause = useCallback(() => {
    const speechEngine = engineRef.current === "speech" && ttsSupported;

    if (speechEngine) {
      if (isPaused) {
        resumeSpeech();
        return;
      }
      // `isSpeaking` covers the tick before the engine reports itself speaking.
      if (window.speechSynthesis.speaking || isSpeaking) {
        pauseSpeech();
        return;
      }
      // Completely stopped: the page starts again from its first word.
      playCurrentPage();
      return;
    }

    if (isPlaying) {
      if (audioRef.current) audioRef.current.pause();
      setIsPlaying(false);
      setIsPaused(true);
      return;
    }
    if (isPaused) {
      if (audioRef.current) audioRef.current.play().catch(() => {});
      setIsPaused(false);
      setIsPlaying(true);
      return;
    }
    playCurrentPage();
  }, [isPlaying, isPaused, isSpeaking, ttsSupported, audioRef, playCurrentPage, pauseSpeech, resumeSpeech]);

  const stop = useCallback(() => {
    stopAll();
    setIsPlaying(false);
    setIsPaused(false);
  }, [stopAll]);

  const restart = useCallback(() => {
    setIsPaused(false);
    setIsPlaying(true);
    playCurrentPage();
  }, [playCurrentPage]);

  // Restart only when narration is actually running (voice/recording switches).
  const restartIfActive = useCallback(() => {
    if (isPlaying || isPaused) restart();
  }, [isPlaying, isPaused, restart]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    if (audioRef.current) audioRef.current.muted = next;
  }, [muted, audioRef]);

  const changeVolume = useCallback((v) => {
    setVolume(v);
    if (audioRef.current) audioRef.current.volume = v;
  }, [audioRef]);

  const changeBrowserVoice = useCallback((uri) => {
    setSelectedVoiceURI(uri);
    selectedVoiceURIRef.current = uri;
    if (isPlaying || isPaused) {
      setIsPaused(false);
      setIsPlaying(true);
      playCurrentPage();
    }
  }, [isPlaying, isPaused, playCurrentPage]);

  const onAudioEnded = useCallback(() => {
    highlightSentence(-1);
    highlightWord(-1);
    setIsPlaying(false);
    playingRef.current = false;
    setNarrationAudioUrl(null);
    narrationAudioUrlRef.current = null;
    if (autoReadRef.current) onAdvanceRef.current(true);
  }, [highlightSentence, highlightWord, autoReadRef, setNarrationAudioUrl, narrationAudioUrlRef]);

  const onAudioError = useCallback(() => {
    setAudioFailed(true);
    setIsPlaying(false);
    playingRef.current = false;
  }, []);

  const clearAudioFailed = useCallback(() => setAudioFailed(false), []);

  return {
    isPlaying,
    isPaused,
    isSpeaking,
    playingRef,
    narrationLoading,
    audioFailed,
    ttsSupported,
    muted,
    volume,
    browserVoices,
    selectedVoiceURI,
    playCurrentPage,
    togglePlayPause,
    markPlaying,
    stop,
    stopAll,
    restart,
    restartIfActive,
    toggleMute,
    changeVolume,
    changeBrowserVoice,
    clearAudioFailed,
    onAudioEnded,
    onAudioError,
  };
}