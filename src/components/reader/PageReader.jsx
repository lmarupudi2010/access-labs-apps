import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Repeat,
  Volume2,
  VolumeX,
  X,
  BookOpen,
  Settings,
} from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import {
  buildPagesFromStory,
  buildPagesFromBookPages,
  buildTranslationPages,
  flatSentences,
  isUrl,
} from "@/lib/readerPages";
import { saveProgress } from "@/lib/readerProgress";
import { loadReaderPreference, saveReaderPreference } from "@/lib/readerPreferences";
import { awardCompletionBadge } from "@/lib/badges";
import { base44 } from "@/api/base44Client";
import CompletionScreen from "@/components/reader/CompletionScreen";
import ReaderStartScreen from "@/components/reader/ReaderStartScreen";
import EndCard from "@/components/reader/EndCard";
import { VOICES, DEFAULT_VOICE } from "@/lib/voices";
import { listRecordings, getRecordingPlayback } from "@/lib/userRecordings";
import RecordingPicker from "@/components/reader/RecordingPicker";
import RecordingStudio from "@/components/reader/RecordingStudio";
import ReaderSettingsPanel from "@/components/reader/ReaderSettingsPanel";
import SpreadPage from "@/components/reader/SpreadPage";
import ReadToMeButton from "@/components/reader/ReadToMeButton";
import QuizPanel from "@/components/reader/QuizPanel";
import { getReaderTextStyles, isReducedMotion } from "@/lib/readerStyles";
import { pageThemeName, getSceneTheme } from "@/lib/readerThemes";
import { computeEffectiveTimings } from "@/lib/readerPages";
import { getReadAlongTiming } from "@/lib/readAlongTiming";
import { LANGUAGE_NAMES } from "@/lib/languages";
import { getLanguagePreference, hasLanguagePreference, setLanguagePreference } from "@/lib/languagePreference";
import { logBookReadEvent } from "@/lib/bookReadEvents";

const SPEEDS = [
  { key: "slow", label: "Slow", rate: 0.75 },
  { key: "normal", label: "Normal", rate: 0.9 },
  { key: "fast", label: "Fast", rate: 1.1 },
];

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Karaoke highlighting follows real read-along timing only. Server-generated
// proportional estimates ('estimated_proportional') are not read-along timing,
// so a page carrying them plays its narration with no word highlighting.
function hasRealWordTimings(page) {
  if (!page || !page.wordTimings || !page.wordTimings.length) return false;
  return (
    page.timingSource !== "estimated_proportional" &&
    page.source !== "estimated_proportional"
  );
}

// Focused, full-screen page-by-page reader. Receives already-entitled content
// from the orchestrator (ReadAlong.jsx), so no protected text is mounted before
// access is confirmed. Handles narration (audio file or browser TTS), sentence
// / word highlighting, page navigation, progress saving, and completion.
export default function PageReader({ book, content, userId, initialPage = 1, pdfSignedUrl, onExit }) {
  const [pages, setPages] = useState([]);
  const [pagesLoading, setPagesLoading] = useState(true);
  const [pageIndex, setPageIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [autoRead, setAutoRead] = useState(false);
  const [speed, setSpeed] = useState("normal");
  const [narrationVoice, setNarrationVoice] = useState(DEFAULT_VOICE);
  const [narrationAudioUrl, setNarrationAudioUrl] = useState(null);
  const [narrationLoading, setNarrationLoading] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [activeSentence, setActiveSentence] = useState(-1);
  const [activeWord, setActiveWord] = useState(-1);
  const [completed, setCompleted] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState([]);
  const [audioFailed, setAudioFailed] = useState(false);
  const [recordings, setRecordings] = useState([]);
  const [activeRecordingId, setActiveRecordingId] = useState("");
  const [recordingTracks, setRecordingTracks] = useState({});
  const [recordingLoading, setRecordingLoading] = useState(false);
  const [showStudio, setShowStudio] = useState(false);
  const [pitch, setPitch] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [showQuiz, setShowQuiz] = useState(false);
  const [dyslexiaFont, setDyslexiaFont] = useState(false);
  const [fontSize, setFontSize] = useState("medium");
  const [lineSpacing, setLineSpacing] = useState("normal");
  const [backgroundTint, setBackgroundTint] = useState("none");
  const [reducedMotionPref, setReducedMotionPref] = useState(false);
  const [language, setLanguage] = useState(() => getLanguagePreference());
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const [mode, setMode] = useState(null); // null = start screen, "readToMe", "readByMyself"
  const [browserVoices, setBrowserVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState("");
  const [showEndCard, setShowEndCard] = useState(false);
  const [timingsReady, setTimingsReady] = useState(false);
  // Active CSS 3D page-turn: { from, dir } while a spread is flipping.
  const [flip, setFlip] = useState(null);

  const audioRef = useRef(null);
  const canvasRef = useRef(null);
  const pdfDocRef = useRef(null);
  const pdfRenderTaskRef = useRef(null);
  const pageIndexRef = useRef(0);
  const autoReadRef = useRef(false);
  const speedRef = useRef("normal");
  const narrationVoiceRef = useRef(DEFAULT_VOICE);
  const narrationAudioUrlRef = useRef(null);
  const narrationFetchIdRef = useRef(0);
  const playingRef = useRef(false);
  const stoppedRef = useRef(true);
  const activeSentenceRef = useRef(-1);
  const activeWordRef = useRef(-1);
  const estimatedTimingsRef = useRef(null);
  const activeRecordingRef = useRef(null);
  const recordingTracksRef = useRef({});
  const pagesRef = useRef([]);
  const userIdRef = useRef(userId);
  const bookIdRef = useRef(book?.id);
  const initialPageRef = useRef(initialPage);
  const prefLoadedRef = useRef(false);
  const pitchRef = useRef(1);
  const dyslexiaFontRef = useRef(false);
  const fontSizeRef = useRef("medium");
  const lineSpacingRef = useRef("normal");
  const backgroundTintRef = useRef("none");
  const reducedMotionRef = useRef(false);
  const languageRef = useRef(getLanguagePreference());
  const firstBuildRef = useRef(true);
  const wordOffsetsRef = useRef([]);
  const fullTextRef = useRef("");
  const selectedVoiceURIRef = useRef("");
  const flipTimerRef = useRef(null);
  const touchStartRef = useRef(null);
  const pdfSignedUrlRef = useRef(pdfSignedUrl);
  const navRef = useRef({ next: () => {}, prev: () => {}, play: () => {} });

  const ttsSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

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

  useEffect(() => { selectedVoiceURIRef.current = selectedVoiceURI; }, [selectedVoiceURI]);

  // Build the page list once content arrives, and rebuild when the narration
  // language changes (Hindi pilot uses a parallel story text).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setPagesLoading(true);
      let built = [];
      const rawPages = content.pages || [];
      const cover = (content.book && content.book.coverImageUrl) || book?.coverImageUrl || null;
      const translations = (content.book && content.book.translations) || {};
      const translationText = translations[languageRef.current]?.text || "";
      const useTranslation = languageRef.current !== "en" && !!translationText;
      if (useTranslation) {
        let html = translationText;
        if (isUrl(html)) {
          try {
            const res = await fetch(html);
            html = await res.text();
          } catch {
            html = "";
          }
        }
        // Spread the translation over the source book's spreads so the flip
        // navigation and per-spread art stay in step in any language.
        const sourcePages = rawPages.length > 0 ? buildPagesFromBookPages(rawPages, cover) : [];
        built = sourcePages.length > 0
          ? buildTranslationPages(html, sourcePages)
          : buildPagesFromStory(html, cover);
      } else if (rawPages.length > 0) {
        built = buildPagesFromBookPages(rawPages, cover);
      } else {
        const st = (content.book && content.book.storyText) || "";
        if (hasText(st)) {
          let html = st;
          if (isUrl(st)) {
            try {
              const res = await fetch(st);
              html = await res.text();
            } catch {
              html = "";
            }
          }
          built = buildPagesFromStory(html, cover);
        }
      }
      if (cancelled) return;
      pagesRef.current = built;
      setPages(built);
      const start = firstBuildRef.current
        ? Math.max(0, Math.min((initialPageRef.current || 1) - 1, (built.length || 1) - 1))
        : Math.min(pageIndexRef.current, Math.max(0, (built.length || 1) - 1));
      pageIndexRef.current = start;
      setPageIndex(start);
      setPagesLoading(false);
      if (firstBuildRef.current && userId && built.length > 0) {
        saveProgress({
          bookId: book.id,
          userId,
          page: start + 1,
          highestPage: start + 1,
          total: built.length,
          completed: false,
        }).catch(() => {});
      }
      firstBuildRef.current = false;
    })();
    return () => {
      cancelled = true;
      stopAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  // Popularity signal: one "read_open" per book per session — never on a page
  // turn. Signed-in readers only (anonymous sessions are skipped silently),
  // and a failed write never blocks the reader.
  useEffect(() => {
    logBookReadEvent({
      bookId: book?.id,
      userId,
      eventType: "read_open",
      source: "readToMe",
      language: languageRef.current,
    });
  }, [book?.id, userId]);

  // Keep refs in sync with state.
  useEffect(() => { pageIndexRef.current = pageIndex; }, [pageIndex]);
  useEffect(() => { autoReadRef.current = autoRead; }, [autoRead]);
  useEffect(() => { speedRef.current = speed; }, [speed]);
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = SPEEDS.find((s) => s.key === speed)?.rate ?? 1;
    }
  }, [speed]);
  useEffect(() => { narrationVoiceRef.current = narrationVoice; }, [narrationVoice]);
  useEffect(() => { narrationAudioUrlRef.current = narrationAudioUrl; }, [narrationAudioUrl]);
  useEffect(() => { playingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { activeSentenceRef.current = activeSentence; }, [activeSentence]);
  useEffect(() => { activeWordRef.current = activeWord; }, [activeWord]);
  useEffect(() => { recordingTracksRef.current = recordingTracks; }, [recordingTracks]);
  useEffect(() => { userIdRef.current = userId; }, [userId]);
  useEffect(() => { pitchRef.current = pitch; }, [pitch]);
  useEffect(() => { dyslexiaFontRef.current = dyslexiaFont; }, [dyslexiaFont]);
  useEffect(() => { fontSizeRef.current = fontSize; }, [fontSize]);
  useEffect(() => { lineSpacingRef.current = lineSpacing; }, [lineSpacing]);
  useEffect(() => { backgroundTintRef.current = backgroundTint; }, [backgroundTint]);
  useEffect(() => { reducedMotionRef.current = reducedMotionPref; }, [reducedMotionPref]);
  useEffect(() => { languageRef.current = language; }, [language]);
  useEffect(() => { pdfSignedUrlRef.current = pdfSignedUrl; }, [pdfSignedUrl]);

  // Persist reader preferences (voice, auto-read, rate) for logged-in users.
  const persistPreference = useCallback((overrides = {}) => {
    if (!userIdRef.current || !prefLoadedRef.current) return;
    const rate = SPEEDS.find((s) => s.key === speedRef.current)?.rate ?? 1;
    saveReaderPreference(userIdRef.current, {
      voiceName: narrationVoiceRef.current,
      autoNext: autoReadRef.current,
      rate,
      pitch: pitchRef.current,
      dyslexiaFont: dyslexiaFontRef.current,
      fontSize: fontSizeRef.current,
      lineSpacing: lineSpacingRef.current,
      backgroundTint: backgroundTintRef.current,
      ...overrides,
      reducedMotion: reducedMotionRef.current,
    }).catch(() => {});
  }, []);

  // Load the user's private voice recordings for this book (premium perk).
  useEffect(() => {
    if (!userId || !book?.id) return;
    let cancelled = false;
    (async () => {
      const list = await listRecordings(book.id);
      if (!cancelled) setRecordings(list || []);
    })();
    return () => { cancelled = true; };
  }, [userId, book?.id]);

  // Load saved preferences on mount for logged-in users.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const pref = await loadReaderPreference(userId);
      if (cancelled) return;
      if (pref) {
        if (pref.voiceName) {
          setNarrationVoice(pref.voiceName);
          narrationVoiceRef.current = pref.voiceName;
        }
        if (typeof pref.autoNext === "boolean") {
          setAutoRead(pref.autoNext);
          autoReadRef.current = pref.autoNext;
        }
        if (typeof pref.rate === "number") {
          let best = SPEEDS[0];
          let bestDiff = Infinity;
          for (const s of SPEEDS) {
            const d = Math.abs(s.rate - pref.rate);
            if (d < bestDiff) { bestDiff = d; best = s; }
          }
          setSpeed(best.key);
          speedRef.current = best.key;
        }
        if (typeof pref.pitch === "number") { setPitch(pref.pitch); pitchRef.current = pref.pitch; }
        if (typeof pref.dyslexiaFont === "boolean") { setDyslexiaFont(pref.dyslexiaFont); dyslexiaFontRef.current = pref.dyslexiaFont; }
        if (pref.fontSize) { setFontSize(pref.fontSize); fontSizeRef.current = pref.fontSize; }
        if (pref.lineSpacing) { setLineSpacing(pref.lineSpacing); lineSpacingRef.current = pref.lineSpacing; }
        if (pref.backgroundTint) { setBackgroundTint(pref.backgroundTint); backgroundTintRef.current = pref.backgroundTint; }
        if (typeof pref.reducedMotion === "boolean") { setReducedMotionPref(pref.reducedMotion); reducedMotionRef.current = pref.reducedMotion; }
        if (pref.language && !hasLanguagePreference()) { setLanguage(pref.language); languageRef.current = pref.language; setLanguagePreference(pref.language); }
      }
      prefLoadedRef.current = true;
    })();
    return () => { cancelled = true; };
  }, [userId]);

  // Load the source PDF (pdf.js) for two-pane PDF-imported books. The signed
  // URL is minted server-side only after access is confirmed.
  useEffect(() => {
    if (!pdfSignedUrl) {
      setPdfDoc(null);
      pdfDocRef.current = null;
      return;
    }
    let cancelled = false;
    setPdfLoading(true);
    setPdfError(false);
    (async () => {
      try {
        const lib = await import("pdfjs-dist");
        lib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const doc = await lib.getDocument({ url: pdfSignedUrl }).promise;
        if (cancelled) {
          try { await doc.destroy(); } catch {}
          return;
        }
        pdfDocRef.current = doc;
        setPdfDoc(doc);
      } catch {
        if (!cancelled) setPdfError(true);
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      if (pdfRenderTaskRef.current) { try { pdfRenderTaskRef.current.cancel(); } catch {} }
    };
  }, [pdfSignedUrl]);

  // Render the current PDF page to the left-pane canvas.
  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    (async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const pageNum = pageIndex + 1;
      if (pageNum < 1 || pageNum > pdfDoc.numPages) return;
      try {
        if (pdfRenderTaskRef.current) { try { pdfRenderTaskRef.current.cancel(); } catch {} }
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;
        const containerW = canvas.parentElement?.clientWidth || 400;
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(2.5, Math.max(0.3, containerW / base.width));
        const viewport = page.getViewport({ scale });
        const ctx = canvas.getContext("2d");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = "100%";
        canvas.style.height = "auto";
        const task = page.render({ canvasContext: ctx, viewport });
        pdfRenderTaskRef.current = task;
        await task.promise;
      } catch {
        /* render cancelled or failed — ignore */
      }
    })();
    return () => { cancelled = true; };
  }, [pdfDoc, pageIndex]);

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
    setActiveSentence(-1);
    setActiveWord(-1);
    activeSentenceRef.current = -1;
    activeWordRef.current = -1;
    estimatedTimingsRef.current = null;
    setTimingsReady(false);
  }, [ttsSupported]);

  const highlightSentence = useCallback((si) => {
    setActiveSentence(si);
    activeSentenceRef.current = si;
    if (si >= 0) {
      const el = document.querySelector(`[data-si="${si}"]`);
      if (el) el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
    }
  }, []);

  const highlightWord = useCallback((wi) => {
    activeWordRef.current = wi;
    setActiveWord(wi);
    if (wi >= 0) {
      const el = document.querySelector(`[data-wi="${wi}"]`);
      if (el) el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "nearest", inline: "nearest" });
    }
  }, []);

  // Compute the effective sentence/word timings for the current page from the
  // real audio duration: use cached timings (rescaled to the true duration) when
  // present, otherwise fall back to proportional pacing weighted by word length.
  const refreshEffectiveTimings = useCallback(() => {
    const audio = audioRef.current;
    const page = pagesRef.current[pageIndexRef.current];
    if (!audio || !page) return;
    // Karaoke highlighting follows real read-along timing only. A page holding
    // server-generated estimates (timingSource/source 'estimated_proportional')
    // is not read-along timing: narration plays with no highlighting, and no
    // proportional pacing is invented for it.
    if (!hasRealWordTimings(page)) {
      estimatedTimingsRef.current = null;
      setTimingsReady(false);
      return;
    }
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    if (!duration) return;
    const { sentenceTimings, wordTimings } = computeEffectiveTimings(page, duration);
    estimatedTimingsRef.current = { pageIndex: pageIndexRef.current, sentenceTimings, wordTimings };
    setTimingsReady(!!(wordTimings && wordTimings.length));
  }, []);

  // Fetch cached word timings for the current page when it has an audio source
  // but no timings yet (e.g. pre-recorded narration without intake timings).
  // Falls back to proportional pacing in onAudioLoadedMetadata when absent.
  useEffect(() => {
    const page = pages[pageIndex];
    if (!page || !book?.id) return;
    // Only skip when the page already holds real (non-estimated) timings — a page
    // carrying server estimates still gets a chance to load real cached read-along
    // timing. A lookup that already ran is not repeated for the same page.
    if (hasRealWordTimings(page) || page.timingLookupDone) return;
    const audioSrc = recordingTracks[page.pageNumber] || page.audioUrl || narrationAudioUrl;
    if (!audioSrc) return;
    let cancelled = false;
    (async () => {
      const cached = await getReadAlongTiming(book.id, page.pageNumber, narrationVoiceRef.current, languageRef.current);
      if (cancelled || !cached || !cached.wordTimings || !cached.wordTimings.length) return;
      const idx = pagesRef.current.findIndex((p) => p.pageNumber === page.pageNumber);
      if (idx < 0) return;
      const estimated = cached.source === "estimated_proportional";
      pagesRef.current[idx] = {
        ...pagesRef.current[idx],
        timingLookupDone: true,
        // An estimated cache entry is not read-along timing: the page keeps
        // playing narration with no highlighting, and is never re-fetched.
        ...(estimated
          ? { timingSource: "estimated_proportional" }
          : { wordTimings: cached.wordTimings, source: cached.source || "readalong_timing" }),
      };
      setPages([...pagesRef.current]);
      if (!estimated && idx === pageIndexRef.current) refreshEffectiveTimings();
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageIndex, pages, book?.id, narrationVoice, narrationAudioUrl, recordingTracks]);

  const completeBook = useCallback(() => {
    stopAll();
    setCompleted(true);
    setIsPlaying(false);
    setIsPaused(false);
    if (userIdRef.current && pagesRef.current.length > 0) {
      saveProgress({
        bookId: bookIdRef.current,
        userId: userIdRef.current,
        page: pagesRef.current.length,
        highestPage: pagesRef.current.length,
        total: pagesRef.current.length,
        completed: true,
      }).catch(() => {});
      // Automatically award the completion badge + any newly-earned milestones.
      awardCompletionBadge(bookIdRef.current, userIdRef.current)
        .then((res) => {
          if (res && res.newlyEarned && res.newlyEarned.length) setEarnedBadges(res.newlyEarned);
        })
        .catch(() => {});
      // One "read_complete" per book per session, logged when the story is
      // actually finished (the completion screen).
      logBookReadEvent({
        bookId: bookIdRef.current,
        userId: userIdRef.current,
        eventType: "read_complete",
        source: "readToMe",
        language: languageRef.current,
      });
    }
  }, [stopAll]);

  const advancePage = useCallback(
    (auto) => {
      const next = pageIndexRef.current + 1;
      if (next >= pagesRef.current.length) {
        completeBook();
        return;
      }
      goToPage(next, { keepPlaying: auto || playingRef.current });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [completeBook]
  );

  // Pre-compute word character offsets for the page so the Web Speech API
  // onboundary event can map charIndex → word span → highlight. This native
  // approach removes the dependency on ReadAlong_Timing ingestion for
  // word-by-word karaoke highlighting.
  const computeWordOffsets = useCallback((page) => {
    const sentences = flatSentences(page);
    const fullText = sentences.join(" ");
    const offsets = [];
    let charOffset = 0;
    let wordIndex = 0;
    for (let si = 0; si < sentences.length; si++) {
      const words = sentences[si].split(/\s+/).filter(Boolean);
      for (const w of words) {
        offsets.push({ wi: wordIndex, si, start: charOffset, end: charOffset + w.length });
        charOffset += w.length + 1; // +1 for the space between words
        wordIndex++;
      }
    }
    return { fullText, offsets };
  }, []);

  const speakPage = useCallback(
    (page) => {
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
        if (autoReadRef.current) advancePage(true);
        return;
      }
      wordOffsetsRef.current = offsets;
      fullTextRef.current = fullText;
      const u = new SpeechSynthesisUtterance(fullText);
      u.rate = SPEEDS.find((s) => s.key === speedRef.current)?.rate ?? 0.9;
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
        if (autoReadRef.current) advancePage(true);
      };
      u.onerror = () => {
        setIsPlaying(false);
        playingRef.current = false;
      };
      synth.speak(u);
    },
    [ttsSupported, computeWordOffsets, highlightSentence, highlightWord, advancePage, browserVoices]
  );

  const fetchBackendNarration = useCallback(async (page) => {
    const text = flatSentences(page).join(" ").trim();
    if (!text) return null;
    // Offline: read pre-cached narration from the offline library so karaoke
    // audio + timings play without a network call.
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      try {
        const { getOfflineNarration } = await import("@/lib/offlineLibrary");
        const cached = await getOfflineNarration(bookIdRef.current, page.pageNumber, narrationVoiceRef.current, languageRef.current);
        if (cached && cached.audioUrl) {
          return { audioUrl: cached.audioUrl, wordTimings: cached.wordTimings, sentenceTimings: cached.sentenceTimings };
        }
      } catch {}
    }
    const fetchId = ++narrationFetchIdRef.current;
    setNarrationLoading(true);
    try {
      const res = await base44.functions.invoke("generateReadAlongNarration", {
        bookId: bookIdRef.current,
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
  }, [refreshEffectiveTimings]);

  const playCurrentPage = useCallback(
    (fromSentence = 0) => {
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
          if (!recSrc && ttsSupported) speakPage(page, fromSentence);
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
            if (ttsSupported) speakPage(page, fromSentence);
            else {
              setIsPlaying(false);
              playingRef.current = false;
            }
          });
        } else if (ttsSupported) {
          speakPage(page, fromSentence);
        } else {
          setAudioFailed(true);
          setIsPlaying(false);
          playingRef.current = false;
        }
      });
    },
    [stopAll, muted, volume, ttsSupported, speakPage, fetchBackendNarration]
  );

  const goToPage = useCallback(
    (next, { keepPlaying = false } = {}) => {
      stopAll();
      const clamped = Math.max(0, Math.min(next, (pagesRef.current.length || 1) - 1));
      const from = pageIndexRef.current;
      // One spread at a time, using the art-book flip engine's CSS 3D
      // page-turn: the outgoing spread rotates away (rotateY) over the
      // incoming one. Skipped for reduced motion, and for PDF books whose live
      // canvas cannot be duplicated into the outgoing layer (those cut).
      if (
        clamped !== from &&
        !isReducedMotion(reducedMotionRef.current) &&
        !pdfSignedUrlRef.current
      ) {
        setFlip({ from, dir: clamped > from ? "fwd" : "bwd" });
        if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
        flipTimerRef.current = setTimeout(() => {
          setFlip(null);
          flipTimerRef.current = null;
        }, 620);
      }
      pageIndexRef.current = clamped;
      setPageIndex(clamped);
      setActiveSentence(-1);
      setActiveWord(-1);
      activeWordRef.current = -1;
      estimatedTimingsRef.current = null;
      setTimingsReady(false);
      setAudioFailed(false);
      if (userIdRef.current && pagesRef.current.length > 0) {
        saveProgress({
          bookId: bookIdRef.current,
          userId: userIdRef.current,
          page: clamped + 1,
          highestPage: clamped + 1,
          total: pagesRef.current.length,
          completed: false,
        }).catch(() => {});
      }
      if (keepPlaying) {
        setTimeout(() => playCurrentPage(0), 60);
      }
    },
    [stopAll, playCurrentPage]
  );

  // Cleanup speech on unmount.
  useEffect(() => {
    return () => {
      if (ttsSupported) window.speechSynthesis.cancel();
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
      if (pdfRenderTaskRef.current) { try { pdfRenderTaskRef.current.cancel(); } catch {} }
      if (pdfDocRef.current) { try { pdfDocRef.current.destroy(); } catch {} }
    };
  }, [ttsSupported]);

  // Apply body classes for night mode and reduced motion so existing reader
  // HTML needs no changes — the classes control animations and colors via CSS.
  useEffect(() => {
    const body = document.body;
    const isNight = backgroundTint === "night";
    const reduced = isReducedMotion(reducedMotionPref);
    body.classList.toggle("reader-night", isNight);
    body.classList.toggle("reader-reduced-motion", reduced);
    return () => {
      body.classList.remove("reader-night", "reader-reduced-motion");
    };
  }, [backgroundTint, reducedMotionPref]);

  // Keep the latest navigation handlers in a ref so the key listener below
  // always turns the spread that is actually on screen (never a stale page).
  useEffect(() => {
    navRef.current = { next: handleNext, prev: handlePrev, play: handlePlayPause };
  });

  // Keyboard navigation — ArrowLeft / ArrowRight turn one spread at a time.
  useEffect(() => {
    const onKey = (e) => {
      if (completed) return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") { e.preventDefault(); navRef.current.next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); navRef.current.prev(); }
      else if (e.key === " " && mode === "readToMe") { e.preventDefault(); navRef.current.play(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [completed, mode]);

  const handlePlayPause = () => {
    const usingAudio = !!(audioRef.current && (pagesRef.current[pageIndex]?.audioUrl || narrationAudioUrlRef.current));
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
    playCurrentPage(activeSentenceRef.current >= 0 ? activeSentenceRef.current : 0);
  };

  const handleStop = () => {
    stopAll();
    setIsPlaying(false);
    setIsPaused(false);
  };

  const handleModeSelect = (selectedMode) => {
    setMode(selectedMode);
    if (selectedMode === "readToMe") {
      setAutoRead(true);
      autoReadRef.current = true;
    } else {
      setAutoRead(false);
      autoReadRef.current = false;
      stopAll();
    }
  };

  const handleBrowserVoiceChange = (uri) => {
    setSelectedVoiceURI(uri);
    selectedVoiceURIRef.current = uri;
    if (isPlaying || isPaused) {
      setIsPaused(false);
      setIsPlaying(true);
      playCurrentPage(0);
    }
  };

  const handleReplay = () => {
    playCurrentPage(0);
  };

  const handleNext = () => {
    if (pageIndex + 1 >= pages.length) {
      completeBook();
      return;
    }
    goToPage(pageIndex + 1, { keepPlaying: isPlaying || autoRead });
  };

  const handlePrev = () => {
    if (pageIndex <= 0) return;
    goToPage(pageIndex - 1, { keepPlaying: isPlaying });
  };

  const toggleAuto = () => {
    const next = !autoRead;
    setAutoRead(next);
    autoReadRef.current = next;
    persistPreference({ autoNext: next });
  };

  const handleSettingsChange = (newPrefs) => {
    const changed = {};
    if (newPrefs.voiceName !== undefined && newPrefs.voiceName !== narrationVoice) {
      setNarrationVoice(newPrefs.voiceName);
      narrationVoiceRef.current = newPrefs.voiceName;
      changed.voiceName = newPrefs.voiceName;
    }
    if (newPrefs.speed !== undefined && newPrefs.speed !== speed) {
      setSpeed(newPrefs.speed);
      speedRef.current = newPrefs.speed;
      const rate = SPEEDS.find((s) => s.key === newPrefs.speed)?.rate ?? 1;
      if (audioRef.current) audioRef.current.playbackRate = rate;
      changed.rate = rate;
    }
    if (newPrefs.pitch !== undefined && newPrefs.pitch !== pitch) {
      setPitch(newPrefs.pitch);
      pitchRef.current = newPrefs.pitch;
      changed.pitch = newPrefs.pitch;
    }
    if (newPrefs.autoNext !== undefined && newPrefs.autoNext !== autoRead) {
      setAutoRead(newPrefs.autoNext);
      autoReadRef.current = newPrefs.autoNext;
      changed.autoNext = newPrefs.autoNext;
    }
    if (newPrefs.dyslexiaFont !== undefined) { setDyslexiaFont(newPrefs.dyslexiaFont); dyslexiaFontRef.current = newPrefs.dyslexiaFont; changed.dyslexiaFont = newPrefs.dyslexiaFont; }
    if (newPrefs.fontSize !== undefined) { setFontSize(newPrefs.fontSize); fontSizeRef.current = newPrefs.fontSize; changed.fontSize = newPrefs.fontSize; }
    if (newPrefs.lineSpacing !== undefined) { setLineSpacing(newPrefs.lineSpacing); lineSpacingRef.current = newPrefs.lineSpacing; changed.lineSpacing = newPrefs.lineSpacing; }
    if (newPrefs.backgroundTint !== undefined) { setBackgroundTint(newPrefs.backgroundTint); backgroundTintRef.current = newPrefs.backgroundTint; changed.backgroundTint = newPrefs.backgroundTint; }
    if (newPrefs.reducedMotion !== undefined) { setReducedMotionPref(newPrefs.reducedMotion); reducedMotionRef.current = newPrefs.reducedMotion; changed.reducedMotion = newPrefs.reducedMotion; }
    if (newPrefs.language !== undefined && newPrefs.language !== language) { setLanguage(newPrefs.language); languageRef.current = newPrefs.language; setLanguagePreference(newPrefs.language); changed.language = newPrefs.language; }
    if (Object.keys(changed).length > 0) persistPreference(changed);
    if (changed.voiceName && (isPlaying || isPaused)) {
      setIsPaused(false);
      setIsPlaying(true);
      playCurrentPage(0);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (audioRef.current) audioRef.current.muted = next;
  };

  const handleVolume = (e) => {
    const v = Number(e.target.value);
    setVolume(v);
    if (audioRef.current) audioRef.current.volume = v;
  };

  const handleVoiceChange = (key) => {
    setNarrationVoice(key);
    narrationVoiceRef.current = key;
    persistPreference({ voiceName: key });
    if (isPlaying || isPaused) {
      setIsPaused(false);
      setIsPlaying(true);
      playCurrentPage(0);
    }
  };

  const handleSelectRecording = async (recId) => {
    if (!recId) {
      setActiveRecordingId("");
      activeRecordingRef.current = null;
      setRecordingTracks({});
      recordingTracksRef.current = {};
      if (isPlaying || isPaused) playCurrentPage(0);
      return;
    }
    setRecordingLoading(true);
    try {
      const data = await getRecordingPlayback(recId);
      const map = {};
      (data?.tracks || []).forEach((t) => {
        if (t.signedUrl) map[t.pageNumber] = t.signedUrl;
      });
      const rec = recordings.find((r) => r.id === recId) || data?.recording || null;
      setActiveRecordingId(recId);
      activeRecordingRef.current = rec;
      setRecordingTracks(map);
      recordingTracksRef.current = map;
      if (isPlaying || isPaused) playCurrentPage(0);
    } catch {
      setActiveRecordingId("");
      activeRecordingRef.current = null;
      setRecordingTracks({});
      recordingTracksRef.current = {};
    } finally {
      setRecordingLoading(false);
    }
  };

  const onRecordingSaved = async (rec) => {
    setShowStudio(false);
    const list = await listRecordings(book.id);
    setRecordings(list || []);
    if (rec?.id) await handleSelectRecording(rec.id);
  };

  const onAudioTime = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const t = audio.currentTime;
    const est = estimatedTimingsRef.current && estimatedTimingsRef.current.pageIndex === pageIndexRef.current
      ? estimatedTimingsRef.current : null;
    if (!est) return;
    const sentTimings = est.sentenceTimings;
    if (sentTimings && sentTimings.length) {
      let si = -1;
      for (let i = 0; i < sentTimings.length; i++) {
        const s = sentTimings[i];
        if (t >= s.start && t < s.end) { si = i; break; }
        if (t >= s.end) si = i;
      }
      if (si !== activeSentenceRef.current) highlightSentence(si);
    }
    const wordTimings = est.wordTimings;
    if (wordTimings && wordTimings.length) {
      let wi = -1;
      for (let i = 0; i < wordTimings.length; i++) {
        const w = wordTimings[i];
        if (t >= w.start && t < w.end) { wi = i; break; }
        if (t >= w.end) wi = i;
      }
      if (wi !== activeWordRef.current) highlightWord(wi);
    }
  };

  const onAudioLoadedMetadata = () => {
    refreshEffectiveTimings();
  };

  const handleWordClick = (wi) => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    const est = estimatedTimingsRef.current && estimatedTimingsRef.current.pageIndex === pageIndexRef.current
      ? estimatedTimingsRef.current : null;
    const w = (est && est.wordTimings && est.wordTimings[wi]) || pagesRef.current[pageIndexRef.current]?.wordTimings?.[wi];
    if (!w) return;
    const start = Math.max(0, Number(w.start) || 0);
    if (!Number.isFinite(start)) return;
    try { audio.currentTime = start; } catch {}
    if (audio.paused) {
      audio.play().catch(() => {});
      setIsPlaying(true);
      setIsPaused(false);
      playingRef.current = true;
    }
  };

  const onAudioEnded = () => {
    highlightSentence(-1);
    setActiveWord(-1);
    setIsPlaying(false);
    playingRef.current = false;
    setNarrationAudioUrl(null);
    narrationAudioUrlRef.current = null;
    if (autoReadRef.current) advancePage(true);
  };

  const onAudioError = () => {
    setAudioFailed(true);
    setIsPlaying(false);
    playingRef.current = false;
  };

  const readAgain = () => {
    setCompleted(false);
    setShowEndCard(false);
    goToPage(0, { keepPlaying: false });
  };

  if (pagesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (pages.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-center px-4 bg-background">
        <BookOpen className="w-12 h-12 text-muted-foreground/40 mb-4" strokeWidth={1.5} />
        <h1 className="text-2xl font-extrabold text-foreground">Story coming soon</h1>
        <p className="mt-2 text-muted-foreground max-w-md">
          The pages for this book aren't ready yet. Please check back soon.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-6 inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to book
        </button>
      </div>
    );
  }

  // Start / cover screen with mode selection (Read to Me / Read by Myself).
  if (mode === null) {
    return (
      <ReaderStartScreen
        book={book}
        pageCount={pages.length}
        onModeSelect={handleModeSelect}
      />
    );
  }

  const page = pages[pageIndex];
  const totalPages = pages.length;
  const progressPct = Math.round(((pageIndex + 1) / totalPages) * 100);
  const availableLanguages = Object.keys((content.book && content.book.translations) || {})
    .filter((code) => code !== "en" && content.book.translations?.[code]?.text)
    .map((code) => ({ code, nativeName: LANGUAGE_NAMES[code] || code }));
  const hasAudio = !!(recordingTracks[page?.pageNumber] || page?.audioUrl || narrationAudioUrl);
  const hasWordTimings = timingsReady || !!(page?.wordTimings && page.wordTimings.length);
  const sceneThemeName = pageThemeName(page);
  const sceneTheme = getSceneTheme(sceneThemeName);
  const textStyles = getReaderTextStyles({ dyslexiaFont, fontSize, lineSpacing, backgroundTint });
  const outgoingPage = flip ? pages[flip.from] : null;
  const showNarrationControls = mode === "readToMe" || isPlaying || isPaused;
  // Left page of a PDF-imported book: the live source page rendered by pdf.js.
  const pdfMedia = pdfSignedUrl ? (
    <div className="w-full h-full flex items-center justify-center">
      {pdfLoading ? (
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      ) : pdfError ? (
        <BookOpen className="w-16 h-16 text-muted-foreground/30" strokeWidth={1.5} />
      ) : (
        <canvas ref={canvasRef} className="w-full h-auto" />
      )}
    </div>
  ) : null;
  const pageNotice = (
    <>
      {audioFailed && (
        <p className="mt-4 text-sm text-muted-foreground">
          Audio for this page isn't available right now, but you can still read along.
        </p>
      )}
      {!ttsSupported && !hasAudio && (
        <p className="mt-4 text-sm text-muted-foreground">
          Audio read-aloud isn't supported in this browser, but you can read the page yourself.
        </p>
      )}
    </>
  );
  // Swipe left/right to turn one spread at a time (touch devices).
  const onTouchStart = (e) => {
    const t = e.touches && e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches && e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) handleNext();
    else handlePrev();
  };

  // Pre-compute flat sentence + word spans for the current page.
  let flatSi = 0;
  let flatWi = 0;
  const renderedParagraphs = (page?.paragraphs || []).map((p, pi) => {
    const sentenceSpans = (p.sentences || []).map((s) => {
      const si = flatSi++;
      const words = s.split(/\s+/).filter(Boolean);
      const inner = words.map((w) => {
        const wi = flatWi++;
        return (
          <span
            key={wi}
            className="rs-word"
            data-wi={wi}
            data-active={wi === activeWord ? "1" : undefined}
            onClick={hasWordTimings ? () => handleWordClick(wi) : undefined}
            style={hasWordTimings ? { cursor: "pointer" } : undefined}
          >
            {w}{" "}
          </span>
        );
      });
      return (
        <span key={si} className="rs-sentence" data-si={si} data-active={si === activeSentence ? "1" : undefined}>
          {inner}
        </span>
      );
    });
    return (
      <p key={pi} className="mb-4">
        {sentenceSpans}
      </p>
    );
  });

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <audio
        ref={audioRef}
        onTimeUpdate={onAudioTime}
        onLoadedMetadata={onAudioLoadedMetadata}
        onEnded={onAudioEnded}
        onError={onAudioError}
        preload="auto"
        className="hidden"
      />

      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
        <div className="container-pad mx-auto max-w-4xl flex items-center gap-3 py-3">
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit reader"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-5 h-5" /> Exit
          </button>
          <div className="min-w-0 flex-1 text-center px-2">
            <h1 className="font-extrabold text-foreground truncate text-base md:text-lg">{book?.title}</h1>
            {hasText(book?.author) && <p className="text-xs text-muted-foreground truncate">by {book.author}</p>}
          </div>
          <div className="w-16 text-right text-xs font-semibold text-muted-foreground">
            {pageIndex + 1} / {totalPages}
          </div>
        </div>
        {/* Progress bar */}
        <div className="h-1 w-full bg-muted">
          <div className="h-full bg-accent transition-all duration-300" style={{ width: `${progressPct}%` }} />
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1 overflow-y-auto transition-colors duration-500" style={!completed ? { background: sceneTheme?.bg } : undefined}>
        <div className="container-pad mx-auto max-w-4xl py-6">
          {completed ? (
            showEndCard ? (
              <EndCard onContinue={() => setShowEndCard(false)} />
            ) : showQuiz ? (
              <QuizPanel book={book} userId={userId} onBack={() => setShowQuiz(false)} />
            ) : (
              <CompletionScreen
                book={book}
                earnedBadges={earnedBadges}
                discussionQuestions={content?.book?.discussionQuestions || []}
                onReadAgain={readAgain}
                onTryQuiz={() => setShowQuiz(true)}
              />
            )
          ) : (
            <div className="rs-page-enter">
              <div
                className="spread-stage"
                onTouchStart={onTouchStart}
                onTouchEnd={onTouchEnd}
              >
                {/* Incoming spread — rendered first so karaoke queries always
                    find the visible page's spans during a turn. */}
                <div
                  key={`cur-${pageIndex}`}
                  className={`spread-layer ${flip && flip.dir === "bwd" ? "flip-in" : ""}`}
                >
                  <SpreadPage
                    page={page}
                    pageIndex={pageIndex}
                    media={pdfMedia}
                    theme={sceneTheme}
                    textStyles={textStyles}
                    activeSentence={activeSentence}
                    activeWord={activeWord}
                    onWordClick={handleWordClick}
                    hasWordTimings={hasWordTimings}
                    notice={pageNotice}
                  />
                  <div className="mt-6 flex justify-center">
                    <ReadToMeButton
                      onClick={handlePlayPause}
                      isPlaying={isPlaying}
                      isPaused={isPaused}
                      loading={narrationLoading}
                    />
                  </div>
                </div>
                {/* Outgoing spread, rotating away above the incoming one. */}
                {outgoingPage && flip && (
                  <div
                    key={`out-${flip.from}`}
                    className={`spread-layer ${flip.dir === "fwd" ? "flip-out" : ""}`}
                    aria-hidden="true"
                  >
                    <SpreadPage
                      page={outgoingPage}
                      pageIndex={flip.from}
                      theme={getSceneTheme(pageThemeName(outgoingPage))}
                      textStyles={textStyles}
                    />
                  </div>
                )}
              </div>
              {/* Circled page number */}
              <div className="flex justify-center pt-8">
                <div
                  className="flex items-center justify-center font-semibold"
                  style={{
                    width: "36px",
                    height: "36px",
                    border: `2px solid ${sceneTheme.border}`,
                    borderRadius: "50%",
                    fontSize: "14px",
                    color: sceneTheme.accent,
                    background: "rgba(255, 255, 255, 0.7)",
                  }}
                >
                  {pageIndex + 1}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom controls */}
      {!completed && !showEndCard && (
        <footer className="sticky bottom-0 z-30 bg-background/95 backdrop-blur border-t border-border">
          <div className="container-pad mx-auto max-w-4xl py-3 flex flex-wrap items-center justify-center gap-2 md:gap-3">
            {/* Always visible: Back / Next / Settings */}
            <button
              type="button"
              onClick={handlePrev}
              disabled={pageIndex <= 0}
              aria-label="Previous page"
              className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={pageIndex + 1 >= totalPages ? "Finish book" : "Next page"}
              className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
            {showNarrationControls && (
              <>
                <button
                  type="button"
                  onClick={handleReplay}
                  aria-label="Replay this page"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
                >
                  <RotateCcw className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  disabled={!isPlaying && !isPaused}
                  aria-label="Stop narration"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="w-4 h-4 rounded-sm bg-current" />
                </button>
                <button
                  type="button"
                  onClick={toggleAuto}
                  aria-pressed={autoRead}
                  aria-label="Auto-read: turn the page automatically"
                  className={`inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl font-semibold text-sm transition-colors ${
                    autoRead ? "bg-accent text-accent-foreground" : "bg-muted text-foreground hover:bg-muted/70"
                  }`}
                >
                  <Repeat className="w-4 h-4" /> Auto
                </button>
                {/* Speed select */}
                <select
                  value={speed}
                  onChange={(e) => {
                    setSpeed(e.target.value);
                    speedRef.current = e.target.value;
                    const rate = SPEEDS.find((s) => s.key === e.target.value)?.rate ?? 0.9;
                    if (audioRef.current) audioRef.current.playbackRate = rate;
                    persistPreference({ rate });
                  }}
                  aria-label="Reading speed"
                  className="h-11 px-2 rounded-xl bg-muted text-foreground text-sm font-semibold border-0 cursor-pointer hover:bg-muted/70 transition-colors"
                >
                  {SPEEDS.map((s) => (
                    <option key={s.key} value={s.key}>{s.label}</option>
                  ))}
                </select>
                {/* Voice select from browser speechSynthesis voices */}
                {ttsSupported && browserVoices.length > 0 && (
                  <select
                    value={selectedVoiceURI}
                    onChange={(e) => handleBrowserVoiceChange(e.target.value)}
                    aria-label="Narration voice"
                    className="h-11 px-2 rounded-xl bg-muted text-foreground text-sm font-semibold border-0 cursor-pointer hover:bg-muted/70 transition-colors max-w-[140px] truncate"
                  >
                    {browserVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>
                    ))}
                  </select>
                )}
                {narrationLoading && (
                  <span className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                )}
                {userId && (
                  <RecordingPicker
                    recordings={recordings}
                    activeRecordingId={activeRecordingId}
                    loading={recordingLoading}
                    onSelect={handleSelectRecording}
                    onNew={() => setShowStudio(true)}
                  />
                )}
                {hasAudio && (
                  <>
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={muted ? "Unmute" : "Mute"}
                      className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
                    >
                      {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={muted ? 0 : volume}
                      onChange={handleVolume}
                      aria-label="Volume"
                      className="w-20 accent-primary"
                    />
                  </>
                )}
              </>
            )}
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              aria-label="Reader settings"
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </footer>
      )}
      {showStudio && (
        <RecordingStudio
          book={book}
          pages={pages.map((p) => ({ pageNumber: p.pageNumber, text: flatSentences(p).join(" ") }))}
          onClose={() => setShowStudio(false)}
          onSaved={onRecordingSaved}
        />
      )}
      <ReaderSettingsPanel
        open={showSettings}
        onClose={() => setShowSettings(false)}
        prefs={{ voiceName: narrationVoice, speed, pitch, autoNext: autoRead, dyslexiaFont, fontSize, lineSpacing, backgroundTint, reducedMotion: reducedMotionPref, language }}
        availableLanguages={availableLanguages}
        onChange={handleSettingsChange}
      />
    </div>
  );
}