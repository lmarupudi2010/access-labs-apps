import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { flatSentences } from "@/lib/readerPages";
import { computeWordOffsets, hasRealWordTimings } from "@/lib/readerNarration";
import { speedRate } from "@/lib/readerSpeeds";

// The reader's narration engine for one page at a time: a parent's own
// recording, the book's pre-recorded audio, cached backend narration, and
// browser speech as the last resort — plus the play/pause/stop controls, pace,
// mute/volume and the browser voice picker.
//
// Word highlighting is driven entirely by the highlighting hook: this hook only
// reports what it is playing. A page carrying server-generated timing estimates
// plays through without highlighting.
export default function useReaderNarration({
  audioRef,
  pagesRef,
  pageIndexRef,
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
  const [narrationLoading, setNarrationLoading] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [browserVoices, setBrowserVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState("");

  const playingRef = useRef(false);
  const stoppedRef = useRef(true);
  const narrationFetchIdRef = useRef(0);
  const wordOffsetsRef = useRef([]);
  const selectedVoiceURIRef = useRef("");
  const onAdvanceRef = useRef(onAdvance);

  const ttsSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    onAdvanceRef.current = onAdvance;
  });

  useEffect(() => { playingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { selectedVoiceURIRef.current = selectedVoiceURI; }, [selectedVoiceURI]);

  // Keep the audio element at the selected pace.
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speedRate(speed);
    }
  }, [speed, audioRef]);

  // Load browser speechSynthesis voices for the in-reader voice select.
  // These are browser-provided system voices — separate from the five-voice
  // server TTS whitelist used for the companion chat narration feature.
  useEffect(() => {
    if (!ttsSupported) return;
    const load = () => {
      const v = window.speechSynthesis.getVoices();
      if (v && v.length) {
        setBrowserVoices(v);
        setSelectedVoiceURI((prev) => prev || v[0].voiceURI);
      }
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      if (ttsSupported) window.speechSynthesis.onvoiceschanged = null;
    };
  }, [ttsSupported]);

  // Cleanup speech on unmount.
  useEffect(() => {
    return () => {
      if (ttsSupported) window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  const stopAll = useCallback(() => {
    stoppedRef.current = true;
    narrationFetchIdRef.current += 1; // invalidate any in-flight backend narration
    setNarrationLoading(false);
    setNarrationAudioUrl(null);
    narrationAudioUrlRef.current = null;
    if (ttsSupported) window.speechSynthesis.cancel();
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {}
    }
    resetHighlights();
  }, [ttsSupported, audioRef, setNarrationAudioUrl, narrationAudioUrlRef, resetHighlights]);

  const speakPage = useCallback((page) => {
    if (!ttsSupported) {
      setIsPlaying(false);
      playingRef.current = false;
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const { fullText, offsets } = computeWordOffsets(page);
    if (!fullText.trim()) {
      highlightSentence(-1);
      setIsPlaying(false);
      playingRef.current = false;
      if (autoReadRef.current) onAdvanceRef.current(true);
      return;
    }
    wordOffsetsRef.current = offsets;
    const u = new SpeechSynthesisUtterance(fullText);
    u.rate = speedRate(speedRef.current, 0.9);
    u.pitch = pitchRef.current;
    const voice = browserVoices.find((v) => v.voiceURI === selectedVoiceURIRef.current);
    if (voice) u.voice = voice;
    u.onboundary = (e) => {
      if (stoppedRef.current) return;
      if (e.name && e.name !== "word") return;
      // Highlight only where real (non-estimated) timing exists for this page:
      // browser narration on its own plays through without word highlighting.
      if (!hasRealWordTimings(pagesRef.current[pageIndexRef.current])) return;
      const entry = offsets.find((o) => e.charIndex >= o.start && e.charIndex < o.end);
      if (entry) {
        highlightWord(entry.wi);
        highlightSentence(entry.si);
      }
    };
    u.onend = () => {
      if (stoppedRef.current) return;
      highlightSentence(-1);
      highlightWord(-1);
      setIsPlaying(false);
      playingRef.current = false;
      if (autoReadRef.current) onAdvanceRef.current(true);
    };
    u.onerror = () => {
      setIsPlaying(false);
      playingRef.current = false;
    };
    synth.speak(u);
  }, [ttsSupported, browserVoices, pagesRef, pageIndexRef, speedRef, pitchRef, autoReadRef, highlightSentence, highlightWord]);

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

  const playCurrentPage = useCallback(() => {
    const page = pagesRef.current[pageIndexRef.current];
    if (!page) return;
    stopAll();
    setAudioFailed(false);
    stoppedRef.current = false;
    setIsPlaying(true);
    setIsPaused(false);
    playingRef.current = true;
    // Recording mode (parent's own narration) overrides pre-recorded + TTS.
    const recSrc = activeRecordingRef.current
      ? (recordingTracksRef.current[page.pageNumber] || null)
      : null;
    const audioSrc = recSrc || page.audioUrl || null;
    if (audioSrc) {
      const audio = audioRef.current;
      if (!audio) return;
      audio.src = audioSrc;
      audio.muted = muted;
      audio.volume = volume;
      audio.currentTime = 0;
      audio.play().catch(() => {
        setAudioFailed(true);
        if (!recSrc && ttsSupported) speakPage(page);
        else {
          setIsPlaying(false);
          playingRef.current = false;
        }
      });
      return;
    }
    // No pre-recorded narration: use backend narration with the selected
    // voice. Falls back to browser TTS if the backend call fails/empty.
    fetchBackendNarration(page).then((url) => {
      if (stoppedRef.current) return;
      if (url) {
        const audio = audioRef.current;
        if (!audio) return;
        setNarrationAudioUrl(url);
        narrationAudioUrlRef.current = url;
        audio.src = url;
        audio.muted = muted;
        audio.volume = volume;
        audio.currentTime = 0;
        audio.play().catch(() => {
          setAudioFailed(true);
          if (ttsSupported) speakPage(page);
          else {
            setIsPlaying(false);
            playingRef.current = false;
          }
        });
      } else if (ttsSupported) {
        speakPage(page);
      } else {
        setAudioFailed(true);
        setIsPlaying(false);
        playingRef.current = false;
      }
    });
  }, [stopAll, muted, volume, ttsSupported, speakPage, fetchBackendNarration, audioRef, pagesRef, pageIndexRef, activeRecordingRef, recordingTracksRef, setNarrationAudioUrl, narrationAudioUrlRef]);

  const markPlaying = useCallback(() => {
    setIsPlaying(true);
    setIsPaused(false);
    playingRef.current = true;
  }, []);

  const togglePlayPause = useCallback(() => {
    const usingAudio = !!(audioRef.current && (pagesRef.current[pageIndexRef.current]?.audioUrl || narrationAudioUrlRef.current));
    if (isPlaying) {
      if (usingAudio) {
        audioRef.current.pause();
      } else if (ttsSupported) {
        window.speechSynthesis.pause();
      }
      setIsPlaying(false);
      setIsPaused(true);
      return;
    }
    if (isPaused) {
      if (usingAudio) {
        audioRef.current.play().catch(() => {});
      } else if (ttsSupported) {
        window.speechSynthesis.resume();
      }
      setIsPaused(false);
      setIsPlaying(true);
      return;
    }
    playCurrentPage();
  }, [isPlaying, isPaused, ttsSupported, audioRef, pagesRef, pageIndexRef, narrationAudioUrlRef, playCurrentPage]);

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