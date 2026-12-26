import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getReaderTextStyles, isReducedMotion, HIGHLIGHT_COLORS } from "@/lib/readerStyles";
import { getActiveProfileId } from "@/lib/readerProfiles";
import { getSceneTheme, pageThemeName } from "@/lib/readerThemes";
import { saveProgress } from "@/lib/readerProgress";
import { awardCompletionBadge } from "@/lib/badges";
import { logBookReadEvent } from "@/lib/bookReadEvents";
import { promoPassToken } from "@/lib/promoPass";
import { flatSentences } from "@/lib/readerPages";
import { isColoringBook } from "@/lib/coloringBooks";
import { readSavedMode, saveMode } from "@/lib/readerMode";
import { base44 } from "@/api/base44Client";
import useSyncedRef from "@/hooks/useSyncedRef";
import useReaderPages from "@/hooks/reader/useReaderPages";
import useReaderPreferences from "@/hooks/reader/useReaderPreferences";
import useReaderHighlighting from "@/hooks/reader/useReaderHighlighting";
import useReaderNarration from "@/hooks/reader/useReaderNarration";
import useReaderRecordings from "@/hooks/reader/useReaderRecordings";
import useReaderPdf from "@/hooks/reader/useReaderPdf";
import useSelfPace from "@/hooks/useSelfPace";
import { speedRate } from "@/lib/readerSpeeds";
import ReaderStartScreen from "@/components/reader/ReaderStartScreen";
import ReaderNoVoicePanel from "@/components/reader/ReaderNoVoicePanel";
import ReaderSettingsPanel from "@/components/reader/ReaderSettingsPanel";
import CompanionPanel from "@/components/reader/CompanionPanel";
import RecordingStudio from "@/components/reader/RecordingStudio";
import ReaderTopBar from "@/components/reader/ReaderTopBar";
import ReaderNarrationBar from "@/components/reader/ReaderNarrationBar";
import ReaderStage from "@/components/reader/ReaderStage";
import ReaderFooterBar from "@/components/reader/ReaderFooterBar";
import ReaderCompletion from "@/components/reader/ReaderCompletion";
import ReaderPdfPane from "@/components/reader/ReaderPdfPane";
import ReaderLoadingScreen from "@/components/reader/ReaderLoadingScreen";
import ReaderEmptyScreen from "@/components/reader/ReaderEmptyScreen";
import EditionReader from "@/components/reader/EditionReader";
import WordGlossaryCard from "@/components/reader/WordGlossaryCard";
import AudioModeOverlay from "@/components/reader/AudioModeOverlay";
import OfflineReaderNotice from "@/components/reader/OfflineReaderNotice";
import ReaderPageTurnButtons from "@/components/reader/ReaderPageTurnButtons";
import ReaderLongFormFooter from "@/components/reader/ReaderLongFormFooter";
import IllustrationLightbox from "@/components/reader/IllustrationLightbox";
import ReaderContentsDrawer from "@/components/reader/ReaderContentsDrawer";
import ReadForMePlayer from "@/components/reader/ReadForMePlayer";
import { readForMeAudioOf } from "@/lib/readForMeAudio";
import { DEFAULT_VOICE } from "@/lib/voices";
import { computeWordOffsets } from "@/lib/readerNarration";
import { chapterOpenings } from "@/lib/readerContents";

// Focused, full-screen page-by-page reader. Receives already-entitled content
// from the orchestrator (ReadAlong.jsx), so no protected text is mounted before
// access is confirmed. This component owns the reading session — which spread
// is on screen, the page turn, completion — and composes the pieces that do the
// rest: page building (useReaderPages), saved preferences (useReaderPreferences),
// highlighting and timing (useReaderHighlighting), narration
// (useReaderNarration), the parent's recordings (useReaderRecordings) and the
// source PDF pane (useReaderPdf).
export default function PageReader({
  book,
  content,
  userId,
  initialPage = 1,
  pdfSignedUrl,
  onExit,
  // A printed QR scan opens straight into Read for Me instead of the chooser.
  autoListen = false,
  // A strip that belongs to the reader's own layout — a free-week pass notice,
  // for example. It is laid out in the flow on a long book, so it can never
  // cover the page.
  notice = null,
  // A line shown under the page text on every page, such as the monthly book
  // cap's sample notice. It sits in the page itself, so it never covers controls.
  inlineNotice = null,
  // A way to the other edition of this book, offered in the header.
  languageSwitch = null,
  // The books either side of this one in its series, offered in the control
  // panel so a reader can go straight on to the next title.
  prevBook = null,
  nextBook = null,
  // Last page index a guest may open. The next page asks them to sign in.
  freeUntilIndex = null,
  onPassHalfway = null,
}) {
  const [mode, setMode] = useState(null); // null = chooser, "readToMe", "readByMyself"
  // The mode this book was last read in, offered again on the chooser.
  const savedMode = useMemo(() => readSavedMode(book?.id), [book?.id]);
  const [completed, setCompleted] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState([]);
  const [showSettings, setShowSettings] = useState(false);
  const [showCompanion, setShowCompanion] = useState(false);
  const [showQuiz, setShowQuiz] = useState(false);
  const [showEndCard, setShowEndCard] = useState(false);
  // The end-of-story check: the book's approved questions, loaded when the last
  // page is turned. Empty for a book with nothing approved, so a child never
  // meets a draft. checkDone lets the check hand over to the completion screen.
  const [checkQuestions, setCheckQuestions] = useState([]);
  const [checkDone, setCheckDone] = useState(false);
  // Active CSS 3D page-turn: { from, dir } while a spread is flipping.
  const [flip, setFlip] = useState(null);
  // Holds the narration audio URL for the current page. It lives here because
  // the highlighting hook (declared before the narration engine) reads it,
  // while the narration engine writes it.
  const [narrationAudioUrl, setNarrationAudioUrl] = useState(null);
  // The word a reader tapped in the story text, with the sentence it came from:
  // the tap-a-word glossary card is open while this holds a word.
  const [glossary, setGlossary] = useState(null);
  // The current page's illustration shown on its own, enlarged. Holds the image
  // URL while the lightbox is open.
  const [enlarged, setEnlarged] = useState(null);
  // Listening mode: narration with the screen dimmed, its own sleep timer and
  // lock-screen transport. It drives the same narration as the on-screen bar.
  const [showAudioMode, setShowAudioMode] = useState(false);
  // Contents for a long book: the chapter openings, in a drawer.
  const [showContents, setShowContents] = useState(false);

  const audioRef = useRef(null);
  const narrationAudioUrlRef = useRef(null);
  const flipTimerRef = useRef(null);
  // The one scroll area a long book has: the whole page (picture and text)
  // moves inside it, so a new page always starts at its top.
  const scrollRef = useRef(null);
  const touchStartRef = useRef(null);
  const navRef = useRef({ next: () => {}, prev: () => {}, play: () => {} });
  // Auto-hide chrome: the top bar, controls and edge chevrons fade out after
  // 3s of inactivity and reappear on mouse move, touch or key press. The thin
  // gold progress line at the viewport top stays visible throughout.
  const [chromeVisible, setChromeVisible] = useState(true);
  const inactivityRef = useRef(null);
  const showChrome = useCallback(() => {
    setChromeVisible(true);
    if (inactivityRef.current) clearTimeout(inactivityRef.current);
    // A scan keeps the controls up a little longer, so the Play button is there
    // to tap on a phone that blocks autoplay.
    inactivityRef.current = setTimeout(() => setChromeVisible(false), autoListen ? 9000 : 3000);
  }, [autoListen]);
  // Bridges: hooks declared earlier (pages, recordings, preferences) call into
  // callbacks that are only defined further down.
  const restartRef = useRef(() => {});
  const stopAllRef = useRef(() => {});
  const advanceRef = useRef(() => {});

  // Reading settings belong to the child profile in view, so they follow that
  // child to any device. Switching profile reloads the reader, which re-reads them.
  const profileId = useMemo(() => getActiveProfileId(), []);
  const prefs = useReaderPreferences({ userId, profileId, onRestart: () => restartRef.current() });
  // English / Español for this book only. The switch exists only when every page
  // carries a Spanish translation (book.hasSpanishEdition); English stays the
  // default and the saved reader language is never rewritten.
  const [spanish, setSpanish] = useState(false);
  const spanishAvailable = !!book?.hasSpanishEdition;
  // The book's own language when it is neither English nor Spanish. Narration
  // then looks for a voice of that language instead of reading the text with an
  // English voice, which would only be gibberish.
  const bookLanguage = String(book?.language || "en").toLowerCase().slice(0, 2) || "en";
  const readLanguage =
    spanishAvailable && spanish ? "es" : bookLanguage === "en" ? "en" : bookLanguage;
  const readLanguageRef = useSyncedRef(readLanguage);
  // Languages the narration server can voice. Telugu is one of them: the server
  // falls back to the speech model behind the AI gateway for it, so a phone with
  // no Telugu voice installed still hears the page. Only a language outside this
  // set depends on a voice installed on the device itself.
  const SERVER_SPOKEN_LANGUAGES = ["en", "es", "te"];
  const needsDeviceVoice = !SERVER_SPOKEN_LANGUAGES.includes(readLanguage);
  // Whether this device can speak the language itself. Tracked for every
  // language, because it decides whether the reader must offer a way out when a
  // page can be voiced by neither the device nor the server.
  const [deviceVoiceMissing, setDeviceVoiceMissing] = useState(false);
  useEffect(() => {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
    const findVoice = () =>
      !!(
        synth &&
        (synth.getVoices() || []).some((v) =>
          String(v.lang || "").toLowerCase().startsWith(readLanguage)
        )
      );
    const update = () => setDeviceVoiceMissing(!findVoice());
    update();
    if (!synth || !synth.addEventListener) return undefined;
    synth.addEventListener("voiceschanged", update);
    return () => synth.removeEventListener("voiceschanged", update);
  }, [needsDeviceVoice, readLanguage]);
  const pagesApi = useReaderPages({
    content,
    book,
    userId,
    language: readLanguage,
    initialPage,
    onStopAudio: () => stopAllRef.current(),
  });
  // A book whose pages carry their own recordings (the Telugu edition stores one
  // per page) is read aloud from those files on any device, with no voice
  // needed from the phone. Only a book with nothing stored depends on a voice
  // installed here, and only then does the reader say so.
  const hasStoredNarration = pagesApi.pages.some((p) => p.audioUrl || p.narrationUrl);
  // Nothing blocks the play button. A press always tries the page's own
  // recording, then this device's voice, then narration generated on the server,
  // and the no-voice panel appears only after all three have failed.
  // The "how to add the voice" steps stay folded until they are asked for.
  const [voiceHelpOpen, setVoiceHelpOpen] = useState(false);
  // A long book (over 100 pages) is set out and navigated like a book: book-page
  // type, a contents drawer, a short pause between pages, paragraph taps.
  const longForm = pagesApi.pages.length > 100;
  const chapters = useMemo(
    () => (longForm ? chapterOpenings(pagesApi.pages) : []),
    [longForm, pagesApi.pages]
  );
  const recs = useReaderRecordings({
    bookId: book?.id,
    userId,
    onActiveChange: () => restartRef.current(),
  });
  const timings = useReaderHighlighting({
    audioRef,
    pagesRef: pagesApi.pagesRef,
    pageIndexRef: pagesApi.pageIndexRef,
    pageIndex: pagesApi.pageIndex,
    pages: pagesApi.pages,
    setPages: pagesApi.setPages,
    bookId: book?.id,
    narrationVoice: prefs.narrationVoice,
    narrationVoiceRef: prefs.narrationVoiceRef,
    languageRef: readLanguageRef,
    narrationAudioUrl,
    recordingTracks: recs.recordingTracks,
  });
  const playedPagesRef = useRef(new Set());
  const markPagePlayed = useCallback(() => {
    const page = pagesApi.pagesRef.current[pagesApi.pageIndexRef.current];
    if (page?.pageNumber != null) playedPagesRef.current.add(page.pageNumber);
    else playedPagesRef.current.add(pagesApi.pageIndexRef.current + 1);
  }, [pagesApi.pagesRef, pagesApi.pageIndexRef]);

  const narration = useReaderNarration({
    audioRef,
    pagesRef: pagesApi.pagesRef,
    pageIndexRef: pagesApi.pageIndexRef,
    pageIndex: pagesApi.pageIndex,
    bookId: book?.id,
    speed: prefs.speed,
    speedRef: prefs.speedRef,
    pitchRef: prefs.pitchRef,
    narrationVoiceRef: prefs.narrationVoiceRef,
    languageRef: readLanguageRef,
    autoReadRef: prefs.autoReadRef,
    activeRecordingRef: recs.activeRecordingRef,
    recordingTracksRef: recs.recordingTracksRef,
    narrationAudioUrl,
    setNarrationAudioUrl,
    narrationAudioUrlRef,
    highlightSentence: timings.highlightSentence,
    highlightWord: timings.highlightWord,
    resetHighlights: timings.resetHighlights,
    onAdvance: (auto) => {
      markPagePlayed();
      advanceRef.current(auto);
    },
    // A long book pauses for a moment between pages instead of running on.
    autoAdvanceDelayMs: longForm ? 1400 : 0,
    // A language the narration server cannot speak: this device's own voice is
    // the only engine, so no narration is ever requested for it.
    preferDeviceVoice: needsDeviceVoice,
  });
  const pdf = useReaderPdf(pdfSignedUrl, pagesApi.pageIndex);

  const {
    stopAll,
    playCurrentPage,
    playFrom,
    restartIfActive,
    togglePlayPause,
    clearAudioFailed,
    markPlaying,
    playingRef,
  } = narration;
  const { resetHighlights } = timings;

  // Every play control goes through here, and every press runs the whole fallback
  // chain, so the button never simply does nothing.
  const playNarration = useCallback(() => togglePlayPause(), [togglePlayPause]);
  const replayPage = useCallback(() => playCurrentPage(), [playCurrentPage]);
  // What Read-for-Me can play: the book's recorded tracks and on-demand
  // narration for the rest. Only an entitled reader or an approved sample
  // receives it, with the pages it belongs to. The recordings are of the
  // book's own text, so the Spanish view reads every page on demand.
  const readForMeAudio = useMemo(() => {
    const audio = readForMeAudioOf(content);
    if (!(spanishAvailable && spanish)) return audio;
    return { ...audio, tracks: [], pagesWithAudio: 0, pageSynced: false, available: audio.onDemand };
  }, [content, spanishAvailable, spanish]);
  // A recorded page plays the book's own recording, which is the default voice:
  // a parent's recording or another chosen voice would otherwise play in its
  // place. A page read on demand keeps the voice the reader chose.
  const playReadForMe = useCallback(() => {
    if (recs.activeRecordingRef.current) recs.selectRecording("");
    const current = pagesApi.pagesRef.current[pagesApi.pageIndexRef.current];
    const recorded = readForMeAudio.tracks.some((track) => track.pageNumber === current?.pageNumber);
    if (recorded && prefs.narrationVoiceRef.current !== DEFAULT_VOICE) {
      prefs.applySettings({ voiceName: DEFAULT_VOICE });
    }
    playCurrentPage();
  }, [recs, prefs, pagesApi.pagesRef, pagesApi.pageIndexRef, readForMeAudio, playCurrentPage]);
  // A- / A+ step the text through the four saved sizes.
  const stepFontSize = (dir) => {
    const steps = ["small", "medium", "large", "xlarge"];
    const at = Math.max(0, steps.indexOf(prefs.fontSize));
    const next = steps[Math.min(steps.length - 1, Math.max(0, at + dir))];
    if (next !== prefs.fontSize) prefs.applySettings({ fontSize: next });
  };

  // Everything the spread renders from is memoized. The spread is one span per
  // word, so it must stay exactly as it is while narration state changes:
  // starting, pausing or loading audio now only touches the controls.
  const page = pagesApi.pages[pagesApi.pageIndex];
  const hasAudio = !!(recs.recordingTracks[page?.pageNumber] || page?.audioUrl || narrationAudioUrl);
  const sceneTheme = useMemo(() => getSceneTheme(pageThemeName(page)), [page]);
  // Read by Myself sets the page like a classroom book: big, clear type.
  const selfRead = mode === "readByMyself";
  const textStyles = useMemo(() => getReaderTextStyles({
    typeface: prefs.typeface,
    fontSize: prefs.fontSize,
    textSpacing: prefs.textSpacing,
    backgroundTint: prefs.backgroundTint,
  }, { classroom: selfRead, longForm, language: readLanguage }), [prefs.typeface, prefs.fontSize, prefs.textSpacing, prefs.backgroundTint, selfRead, longForm, readLanguage]);
  // The pages that carry an illustration of their own, so the enlarged view can
  // step from one picture to the next without leaving the book.
  const withArt = useMemo(
    () => pagesApi.pages.map((p, i) => (p.ownIllustrationUrl ? i : -1)).filter((i) => i >= 0),
    [pagesApi.pages]
  );
  // Tapping a word opens the glossary card for it. The word and the sentence it
  // sits in come straight from the spread, so the meaning is looked up in the
  // sense the child actually met the word in.
  const onWordTap = useCallback((wi, word, sentence) => {
    const clean = String(word || "").replace(/[^A-Za-z'’\-]/g, "").trim();
    if (clean.length < 2) return;
    setGlossary({ wi, word: clean, context: String(sentence || "").trim() });
  }, []);
  // In a long book a tap on a paragraph starts the narration from that paragraph
  // instead of from the top of the page.
  const onParagraphTap = useCallback((wi) => {
    if (mode !== "readToMe") return;
    showChrome();
    const current = pagesApi.pagesRef.current[pagesApi.pageIndexRef.current];
    const { offsets } = computeWordOffsets(current);
    const entry = offsets[wi];
    playFrom(entry ? entry.start : 0);
  }, [mode, showChrome, pagesApi.pagesRef, pagesApi.pageIndexRef, playFrom]);
  // The card's "Read from here" keeps the old tap-to-jump behaviour, and is only
  // offered on pages that carry real word timings for the audio playing.
  const wordSeek = useCallback(() => {
    if (glossary && timings.handleWordClick(glossary.wi)) markPlaying();
  }, [glossary, timings.handleWordClick, markPlaying]);
  // A page that nothing can voice right now: the device has no voice for the
  // book's language and the page has no recorded narration, or (where the server
  // can speak the language) its narration could not be fetched. The panel below
  // replaces the old paragraph, which named the problem but left the reader
  // stuck.
  const noVoicePanel = useMemo(() => {
    // English already has its own notice below, and its voice is on nearly every
    // device: the panel is for a language this device may well not have.
    if (readLanguage === "en") return null;
    if (hasStoredNarration || isColoringBook(book)) return null;
    if (deviceVoiceMissing && narration.audioFailed) return "failed";
    return null;
  }, [readLanguage, hasStoredNarration, book, deviceVoiceMissing, narration.audioFailed]);
  // One tap out of the dead end: switch to Read by Myself and let the pages turn
  // on their own pace, so the story keeps moving without any voice at all.
  const readByMyselfNow = () => {
    setVoiceHelpOpen(false);
    handleModeSelect("readByMyself");
    prefs.enableAutoRead(true);
  };
  const pageNotice = useMemo(() => (
    <>
      {narration.audioFailed && !noVoicePanel && (
        <p className="mt-4 text-sm text-muted-foreground">
          The voice is not available right now. Read by Myself, or try again.
        </p>
      )}
      {!narration.ttsSupported && !hasAudio && (
        <p className="mt-4 text-sm text-muted-foreground">
          Audio read-aloud isn't supported in this browser, but you can read the page yourself.
        </p>
      )}
      {readLanguage === "es" && narration.missingVoiceFor === "es" && (
        <p className="mt-4 text-sm text-muted-foreground">
          This device has no Spanish voice installed, so the Spanish pages can't be read aloud
          here. The Spanish text is shown in full — you can read it yourself.
        </p>
      )}
      {/* Telugu is read by the recorded narration the server stores on the page,
          or by the device's own voice. When neither is there, the panel offers
          Read by Myself and the steps for adding the voice — never a silent
          play button. */}
      {noVoicePanel && (
        <ReaderNoVoicePanel
          language={readLanguage}
          reason={noVoicePanel}
          expanded={voiceHelpOpen}
          onToggle={() => setVoiceHelpOpen((open) => !open)}
          onReadByMyself={readByMyselfNow}
        />
      )}
      {readLanguage === "en" &&
        narration.ttsSupported &&
        !hasAudio &&
        narration.browserVoices.length === 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            This device has no reading voice installed. Use Read by Myself to read the pages, or
            install a voice in your device settings.
          </p>
        )}
      {inlineNotice && <div className="mt-4">{inlineNotice}</div>}
    </>
  ), [narration.audioFailed, narration.ttsSupported, narration.browserVoices.length, hasAudio, readLanguage, narration.missingVoiceFor, noVoicePanel, voiceHelpOpen, inlineNotice]);

  useEffect(() => {
    restartRef.current = restartIfActive;
    stopAllRef.current = stopAll;
  });

  // Popularity signal: one "read_open" per book per session — never on a page
  // turn. Signed-in readers only (anonymous sessions are skipped silently),
  // and a failed write never blocks the reader.
  useEffect(() => {
    logBookReadEvent({
      bookId: book?.id,
      userId,
      eventType: "read_open",
      source: "readToMe",
      language: prefs.languageRef.current,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id, userId]);

  useEffect(() => () => {
    if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
  }, []);

  // One page, one scroll: turning the page puts the reader back at its top.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [pagesApi.pageIndex]);

  // After the last page, ask the server for this book's approved check. Nothing
  // approved means nothing to show, and the completion screen follows as before.
  useEffect(() => {
    if (!completed || !book?.id) return;
    let alive = true;
    base44.functions
      .invoke("bookCheck", { action: "questions", bookId: book.id, passToken: promoPassToken() })
      .then((response) => {
        if (alive) setCheckQuestions(response?.data?.questions || []);
      })
      .catch(async () => {
        // Offline: use the check saved with the downloaded copy, so a child can
        // still answer it and have the result sync later.
        if (!alive) return;
        try {
          const { getOfflineQuestions } = await import("@/lib/offlineLibrary");
          const stored = await getOfflineQuestions(book.id);
          if (alive) setCheckQuestions(stored || []);
        } catch {
          if (alive) setCheckQuestions([]);
        }
      });
    return () => {
      alive = false;
    };
  }, [completed, book?.id]);

  const completeBook = useCallback(() => {
    const total = pagesApi.pagesRef.current.length;
    // A finished badge is only for a book whose pages were really read or played.
    if (total > 0 && playedPagesRef.current.size < total) return;
    narration.stop();
    setCompleted(true);
    if (userId && pagesApi.pagesRef.current.length > 0) {
      saveProgress({
        bookId: book.id,
        bookSlug: book.slug,
        userId,
        page: pagesApi.pagesRef.current.length,
        highestPage: pagesApi.pagesRef.current.length,
        total: pagesApi.pagesRef.current.length,
        completed: true,
      }).catch(() => {});
      // Automatically award the completion badge + any newly-earned milestones.
      awardCompletionBadge(book.id, userId)
        .then((res) => {
          if (res && res.newlyEarned && res.newlyEarned.length) setEarnedBadges(res.newlyEarned);
        })
        .catch(() => {});
      // One "read_complete" per book per session, logged when the story is
      // actually finished (the completion screen).
      logBookReadEvent({
        bookId: book.id,
        userId,
        eventType: "read_complete",
        source: "readToMe",
        language: prefs.languageRef.current,
      });
    }
  }, [narration, pagesApi.pagesRef, book?.id, userId, prefs.languageRef]);

  useEffect(() => {
    playedPagesRef.current = new Set();
  }, [book?.id]);

  // Leaving the reader saves the page it is on, so the shelf and the reader's
  // resume point follow them out. The copy on this device is written at once;
  // the account's copy goes when the request gets through.
  useEffect(() => {
    if (!book?.id) return undefined;
    const saveOnExit = () => {
      const total = pagesApi.pagesRef.current.length;
      if (!total) return;
      saveProgress({
        bookId: book.id,
        bookSlug: book.slug,
        userId,
        page: pagesApi.pageIndexRef.current + 1,
        highestPage: pagesApi.pageIndexRef.current + 1,
        total,
        completed: false,
      }).catch(() => {});
    };
    window.addEventListener("pagehide", saveOnExit);
    return () => window.removeEventListener("pagehide", saveOnExit);
  }, [book?.id, book?.slug, userId, pagesApi.pagesRef, pagesApi.pageIndexRef]);

  const goToPage = useCallback((next, { keepPlaying = false } = {}) => {
    const lastFree = Number.isInteger(freeUntilIndex) ? freeUntilIndex : null;
    if (lastFree !== null && next > lastFree) {
      onPassHalfway?.();
      return;
    }
    stopAll();
    const clamped = Math.max(0, Math.min(next, (pagesApi.pagesRef.current.length || 1) - 1));
    const from = pagesApi.pageIndexRef.current;
    // One spread at a time, using the art-book flip engine's CSS 3D
    // page-turn: the outgoing spread rotates away (rotateY) over the
    // incoming one. Skipped for reduced motion, and for PDF books whose live
    // canvas cannot be duplicated into the outgoing layer (those cut).
    if (clamped !== from && !isReducedMotion(prefs.reducedMotionRef.current) && !pdfSignedUrl) {
      setFlip({ from, dir: clamped > from ? "fwd" : "bwd" });
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
      flipTimerRef.current = setTimeout(() => {
        setFlip(null);
        flipTimerRef.current = null;
      }, 320);
    }
    pagesApi.pageIndexRef.current = clamped;
    pagesApi.setPageIndex(clamped);
    resetHighlights();
    clearAudioFailed();
    setGlossary(null);
    if (userId && pagesApi.pagesRef.current.length > 0) {
      saveProgress({
        bookId: book.id,
        bookSlug: book.slug,
        userId,
        page: clamped + 1,
        highestPage: clamped + 1,
        total: pagesApi.pagesRef.current.length,
        completed: false,
      }).catch(() => {});
    }
    // Read by Myself never narrates: a page turned by the reader stays silent.
    if (keepPlaying && mode === "readToMe") {
      setTimeout(() => playCurrentPage(), 60);
    }
  }, [stopAll, resetHighlights, clearAudioFailed, playCurrentPage, pagesApi.pagesRef, pagesApi.pageIndexRef, pagesApi.setPageIndex, prefs.reducedMotionRef, pdfSignedUrl, book?.id, userId, mode, freeUntilIndex, onPassHalfway]);

  // Give the player the page's own file as soon as the page is on screen, so
  // play has a source to start. A page that is already playing keeps the
  // source the narration engine just assigned.
  useEffect(() => {
    const audio = audioRef.current;
    const src = page?.audioUrl;
    if (!audio || !src || narration.isPlaying || narration.isPaused) return;
    let absolute = src;
    try {
      absolute = new URL(src, window.location.href).href;
    } catch {}
    if (audio.src === absolute) return;
    audio.preload = "auto";
    audio.src = src;
  }, [page?.audioUrl, pagesApi.pageIndex, mode, narration.isPlaying, narration.isPaused, audioRef]);

  const advancePage = useCallback((auto) => {
    const next = pagesApi.pageIndexRef.current + 1;
    if (next >= pagesApi.pagesRef.current.length) {
      // The end of a sample is not the end of the book: it leads on to the
      // sample's own end screen rather than the finished card.
      if (Number.isInteger(freeUntilIndex)) goToPage(next);
      else completeBook();
      return;
    }
    goToPage(next, { keepPlaying: auto || playingRef.current });
  }, [completeBook, goToPage, pagesApi.pagesRef, pagesApi.pageIndexRef, playingRef, freeUntilIndex]);

  // Read by Myself pacing: with Auto page turn on, a page turns itself when its
  // own narration would have finished, so the text stays in step with the
  // recorded reading pace. It waits while a panel, the lightbox or the end card
  // is open, so nothing turns behind what the reader is looking at.
  const selfPacePage = pagesApi.pages[pagesApi.pageIndex] || null;
  const selfPaceActive =
    mode === "readByMyself" &&
    prefs.autoRead &&
    !completed &&
    !showSettings &&
    !showCompanion &&
    !showAudioMode &&
    !showQuiz &&
    !showEndCard &&
    !enlarged &&
    !glossary &&
    !recs.showStudio;
  useSelfPace({
    page: selfPacePage,
    active: selfPaceActive,
    rate: speedRate(prefs.speed),
    onTurn: () => {
      markPagePlayed();
      advancePage(true);
    },
  });

  const handleNext = () => {
    markPagePlayed();
    if (pagesApi.pageIndex + 1 >= pagesApi.pages.length) {
      if (Number.isInteger(freeUntilIndex)) goToPage(pagesApi.pageIndex + 1);
      else completeBook();
      return;
    }
    goToPage(pagesApi.pageIndex + 1, { keepPlaying: narration.isPlaying || prefs.autoRead });
  };

  const handlePrev = () => {
    if (pagesApi.pageIndex <= 0) return;
    goToPage(pagesApi.pageIndex - 1, { keepPlaying: narration.isPlaying });
  };

  // Step through the book's illustrations from the enlarged view: the spread
  // behind it moves to the same page, so closing returns to that page.
  const stepIllustration = (direction) => {
    const at = withArt.indexOf(pagesApi.pageIndex);
    const target = at >= 0 ? withArt[at + direction] : undefined;
    if (target === undefined) return;
    goToPage(target);
    setEnlarged(pagesApi.pages[target]?.ownIllustrationUrl || null);
  };

  // Tap-to-turn (the "Tap" page-turning method): a tap on the left half of the
  // page goes back, a tap on the right half goes on. A tap on a word still opens
  // its glossary card, and a tap on any control is left to that control.
  const onStageClick = (e) => {
    if (prefs.pageTurnRef.current !== "tap") return;
    // A tap inside a paragraph belongs to the paragraph (it starts narration
    // from there in a long book), never to the page turn.
    if (longForm && e.target.closest("[data-pi]")) return;
    if (e.target.closest("button, a, input, select, textarea, .rs-word")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width / 2) handlePrev();
    else handleNext();
  };

  // Keep the latest navigation handlers in a ref so the key listener below
  // always turns the spread that is actually on screen (never a stale page).
  useEffect(() => {
    navRef.current = { next: handleNext, prev: handlePrev, play: playNarration };
  });

  useEffect(() => {
    advanceRef.current = advancePage;
  });

  // Drive the auto-hide chrome: start the inactivity timer on mount, and keep
  // the chrome pinned visible while a panel or the completion screen is open.
  useEffect(() => {
    showChrome();
    const onActivity = () => showChrome();
    window.addEventListener("mousemove", onActivity);
    window.addEventListener("touchstart", onActivity);
    window.addEventListener("keydown", onActivity);
    return () => {
      if (inactivityRef.current) clearTimeout(inactivityRef.current);
      window.removeEventListener("mousemove", onActivity);
      window.removeEventListener("touchstart", onActivity);
      window.removeEventListener("keydown", onActivity);
    };
  }, [showChrome]);
  useEffect(() => {
    if (showSettings || showCompanion || recs.showStudio || completed || showEndCard) {
      setChromeVisible(true);
      if (inactivityRef.current) clearTimeout(inactivityRef.current);
    } else {
      showChrome();
    }
  }, [showSettings, showCompanion, recs.showStudio, completed, showEndCard, showChrome]);

  // Keyboard navigation — a whole book can be read without a mouse: the arrow
  // keys turn one spread at a time and Space plays or pauses the narration. A
  // key pressed while a panel is open or inside a control is left to that
  // control, so typing and toggling behave normally.
  useEffect(() => {
    const onKey = (e) => {
      if (completed) return;
      if (enlarged) return;
      if (showSettings || showCompanion || showAudioMode || recs.showStudio || showEndCard) return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") { e.preventDefault(); navRef.current.next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); navRef.current.prev(); }
      else if ((e.key === " " || e.key === "Spacebar") && tag !== "BUTTON" && tag !== "A" && mode === "readToMe") {
        e.preventDefault();
        navRef.current.play();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [completed, enlarged, showSettings, showCompanion, showAudioMode, recs.showStudio, showEndCard, mode]);

  // Choosing a mode only decides how narration behaves: the spread on screen —
  // and the page index behind it — is left exactly where it is. Narration is
  // torn down only when it is actually running, because the old unconditional
  // stopAll() cleared the audio state and re-rendered the spread, flashing the
  // page the reader was already looking at.
  const handleModeSelect = (selectedMode) => {
    setMode(selectedMode);
    // Remembered per book, so a reload or a return to this story keeps the mode
    // it was being read in.
    saveMode(book?.id, selectedMode);
    if (selectedMode === "readToMe") {
      prefs.enableAutoRead(true);
      // Choosing Read for Me starts the narration on the page in view, so the
      // mode does what its button promises. Read by Myself never starts it.
      if (!isColoringBook(book) && !narration.isPlaying) {
        try {
          const started = playCurrentPage();
          if (started && typeof started.catch === "function") started.catch(() => {});
        } catch {
          // A browser that refuses audio still lets the page be read on screen.
        }
      }
      return;
    }
    prefs.enableAutoRead(false);
    if (narration.isPlaying || narration.isPaused) narration.stop();
  };

  // A scan asks for audio straight away: once the pages are in, open in Read
  // for Me rather than the chooser. A reader who has already picked a mode for
  // this book keeps their own choice, and a coloring book never narrates.
  useEffect(() => {
    if (!autoListen || mode !== null || savedMode) return;
    if (pagesApi.pagesLoading || pagesApi.pages.length === 0) return;
    if (isColoringBook(book)) return;
    handleModeSelect("readToMe");
  }, [autoListen, mode, savedMode, pagesApi.pagesLoading, pagesApi.pages.length, book]);

  const readAgain = () => {
    setCompleted(false);
    setShowEndCard(false);
    setCheckDone(false);
    setCheckQuestions([]);
    goToPage(0, { keepPlaying: false });
  };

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

  if (pagesApi.pagesLoading) {
    return <ReaderLoadingScreen />;
  }

  if (pagesApi.pages.length === 0) {
    // A book that carries a Read for Me edition is never shown a placeholder:
    // the edition is read in the reader itself. The server names the edition
    // only to a reader whose access it confirmed.
    const editionUrl = String(
      book?.editionUrl || content?.book?.editionUrl || book?.readAlongUrl || ""
    ).trim();
    if (editionUrl) {
      return <EditionReader book={book} userId={userId} onExit={onExit} />;
    }
    return <ReaderEmptyScreen book={book} onExit={onExit} />;
  }

  // Start / cover screen with mode selection (Read to Me / Read by Myself).
  if (mode === null) {
    return (
      <ReaderStartScreen
        book={book}
        bookNoun={longForm ? "book" : "story"}
        pageCount={pagesApi.pages.length}
        onModeSelect={handleModeSelect}
        savedMode={savedMode}
        hasTiming={timings.timingsReady}
      />
    );
  }

  const totalPages = pagesApi.pages.length;
  const progressPct = Math.round(((pagesApi.pageIndex + 1) / totalPages) * 100);
  const hasWordTimings = timings.timingsReady || !!(page?.wordTimings && page.wordTimings.length);
  const outgoingPage = flip ? pagesApi.pages[flip.from] : null;
  // A coloring book has no text to read aloud, so it never offers narration.
  const silent = isColoringBook(book);
  const showNarrationControls =
    !silent && (mode === "readToMe" || narration.isPlaying || narration.isPaused);
  const pdfMedia = pdfSignedUrl
    ? <ReaderPdfPane canvasRef={pdf.canvasRef} loading={pdf.pdfLoading} error={pdf.pdfError} />
    : null;
  // The narration controls (replay, stop, auto-read, speed, voice, volume) in one
  // object, so the floating bar and a long book's footer row show exactly the
  // same set.
  const narrationProps = {
    isPlaying: narration.isPlaying,
    isPaused: narration.isPaused,
    onPlayPause: playNarration,
    autoRead: prefs.autoRead,
    onReplay: replayPage,
    onStop: narration.stop,
    onToggleAuto: prefs.toggleAuto,
    speed: prefs.speed,
    onSpeedChange: prefs.changeSpeed,
    browserVoices: narration.browserVoices,
    selectedVoiceURI: narration.selectedVoiceURI,
    onVoiceChange: narration.changeBrowserVoice,
    narrationLoading: narration.narrationLoading,
    userId,
    recordings: recs.recordings,
    activeRecordingId: recs.activeRecordingId,
    recordingLoading: recs.recordingLoading,
    onSelectRecording: recs.selectRecording,
    onNewRecording: recs.openStudio,
    hasAudio,
    muted: narration.muted,
    volume: narration.volume,
    onToggleMute: narration.toggleMute,
    onVolume: narration.changeVolume,
  };
  // No player when nothing can read the book aloud: a printable, a book with no
  // audio of any kind, or a language neither this device nor the server voices.
  const showReadForMe =
    readForMeAudio.available &&
    mode === "readToMe" &&
    !silent &&
    !noVoicePanel &&
    !completed &&
    !showEndCard &&
    !enlarged;
  const readForMePlayer = showReadForMe ? (
    <ReadForMePlayer
      audio={readForMeAudio}
      pageNumber={page?.pageNumber}
      audioRef={audioRef}
      isPlaying={narration.isPlaying}
      isPaused={narration.isPaused}
      loading={narration.narrationLoading}
      narrationAudioUrl={narrationAudioUrl}
      onPlayPause={playNarration}
      onPlayFromStart={playReadForMe}
      autoTurn={prefs.autoRead}
    />
  ) : null;
  return (
    <div
      className={`reader-shell relative flex flex-col ${
        // A long book is one screen high: the header and the footer hold still,
        // and the page between them is the single scrolling area.
        longForm ? "h-[100dvh] overflow-hidden" : "min-h-screen"
      }`}
      style={{ "--rs-hl-rgb": (HIGHLIGHT_COLORS[prefs.highlightColor] || HIGHLIGHT_COLORS.gold).rgb }}
    >
      {/* Thin gold progress line — always visible, even when chrome is hidden. */}
      <div className="fixed top-0 left-0 right-0 h-[2px] z-40 bg-[#B08A3E]/15">
        <div className="h-full bg-[#B08A3E] transition-all duration-300" style={{ width: `${progressPct}%` }} />
      </div>
      {/* No connection, downloaded copy: say so rather than looking frozen. */}
      <OfflineReaderNotice bookId={book?.id} />

      {/* A pass notice: a slim line above the page on a long book, and the same
          notice floating above a picture book's spread. */}
      {notice && longForm && <div className="shrink-0 px-3 pt-2">{notice}</div>}
      {readForMePlayer && longForm && (
        <div className="flex shrink-0 justify-center px-3 pt-2">{readForMePlayer}</div>
      )}
      {notice && !longForm && (
        <div className="pointer-events-none fixed inset-x-0 top-[4.5rem] z-20 flex justify-center px-4">
          <div className="pointer-events-auto max-w-md">{notice}</div>
        </div>
      )}

      <audio
        ref={audioRef}
        onTimeUpdate={timings.onAudioTime}
        onLoadedMetadata={timings.onAudioLoadedMetadata}
        onEnded={narration.onAudioEnded}
        onError={narration.onAudioError}
        preload="auto"
        className="hidden"
      />

      <ReaderTopBar
        book={book}
        pageIndex={pagesApi.pageIndex}
        totalPages={totalPages}
        progressPct={progressPct}
        onExit={onExit}
        chromeVisible={chromeVisible}
        inline={longForm}
        onOpenContents={longForm ? () => setShowContents(true) : null}
        bookNoun={longForm ? "book" : "story"}
        showSpanish={spanishAvailable}
        language={readLanguage}
        mode={mode}
        onModeChange={handleModeSelect}
        languageSwitch={languageSwitch}
        onLanguageChange={(code) => {
          // The page list is rebuilt in the new language at the same page index,
          // so the reader keeps their place; narration stops and any stale
          // "no Spanish voice" note is cleared.
          narration.stop();
          narration.clearMissingVoiceFor();
          setSpanish(code === "es");
        }}
      >
        {!completed && !showEndCard && (
          <ReaderNarrationBar
            chapters={chapters}
            pageIndex={pagesApi.pageIndex}
            totalPages={totalPages}
            onJump={(index) => goToPage(index)}
            onPrev={handlePrev}
            onNext={handleNext}
            speed={prefs.speed}
            onSpeedChange={prefs.changeSpeed}
            isPlaying={narration.isPlaying || narration.isPaused}
            onPlayPause={playNarration}
            loading={narration.narrationLoading}
            disabled={silent}
            fontSize={prefs.fontSize}
            onFontStep={stepFontSize}
            highlightOn={prefs.highlightStyle !== "off"}
            onToggleHighlight={() =>
              prefs.applySettings({
                highlightStyle: prefs.highlightStyle === "off" ? "word" : "off",
              })
            }
          />
        )}
      </ReaderTopBar>

      {/* Edge page-navigation chevrons — fade with the chrome. A long book has
          its own Back / Next in the footer row, so no chevron sits over the card. */}
      {!completed && !showEndCard && !longForm && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            disabled={pagesApi.pageIndex <= 0}
            aria-label="Previous page"
            className={`reader-chrome fixed left-3 top-1/2 -translate-y-1/2 z-30 inline-flex items-center justify-center w-11 h-11 rounded-full reader-ghost ${chromeVisible ? "" : "reader-chrome-hidden"}`}
          >
            <ChevronLeft className="w-6 h-6" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label={pagesApi.pageIndex + 1 >= totalPages ? "Finish book" : "Next page"}
            className={`reader-chrome fixed right-3 top-1/2 -translate-y-1/2 z-30 inline-flex items-center justify-center w-11 h-11 rounded-full reader-ghost ${chromeVisible ? "" : "reader-chrome-hidden"}`}
          >
            <ChevronRight className="w-6 h-6" strokeWidth={1.5} />
          </button>
        </>
      )}

      {/* Page content */}
      {/* Canvas: the open book sits centred in the viewport, on a warm wash that
          fades into the page background. */}
      <main
        ref={longForm ? scrollRef : undefined}
        className={
          longForm && !completed
            ? "min-h-0 flex-1 overflow-y-auto overscroll-contain"
            : "flex-1 overflow-y-auto reader-shell"
        }
      >
        <div
          className={
            completed
              ? "container-pad mx-auto max-w-4xl py-10 pt-24"
              : longForm
                ? "flex min-h-full w-full items-stretch justify-center px-3 py-2 sm:px-4 sm:py-3"
                : `min-h-full w-full flex items-center justify-center px-4 pt-32 md:pt-36 ${
                    readForMePlayer ? "pb-[25rem] md:pb-[24rem]" : "pb-80 md:pb-72"
                  }`
          }
        >
          {completed ? (
            <ReaderCompletion
              book={book}
              bookNoun={longForm ? "book" : "story"}
              userId={userId}
              earnedBadges={earnedBadges}
              discussionQuestions={content?.book?.discussionQuestions || []}
              showEndCard={showEndCard}
              showQuiz={showQuiz}
              checkQuestions={checkQuestions}
              checkDone={checkDone}
              voiceURI={narration.selectedVoiceURI}
              onCheckDone={() => setCheckDone(true)}
              onReadAgain={readAgain}
              onOpenQuiz={() => setShowQuiz(true)}
              onCloseQuiz={() => setShowQuiz(false)}
              onContinueEndCard={() => setShowEndCard(false)}
            />
          ) : (
            <ReaderStage
              page={page}
              pageIndex={pagesApi.pageIndex}
              outgoingPage={outgoingPage}
              flip={flip}
              media={pdfMedia}
              theme={sceneTheme}
              author={book?.author}
              textStyles={textStyles}
              activeSentence={
                mode === "readToMe" && prefs.highlightStyle === "line" ? timings.activeSentence : -1
              }
              activeWord={
                mode === "readToMe" && prefs.highlightStyle === "word" ? timings.activeWord : -1
              }
              onWordTap={longForm ? null : onWordTap}
              onParagraphTap={longForm ? onParagraphTap : null}
              longForm={longForm}
              notice={pageNotice}
              onIllustrationTap={(src) => {
                showChrome();
                setEnlarged(src);
              }}
              onStageClick={onStageClick}
              onTouchStart={prefs.pageTurn === "swipe" ? onTouchStart : undefined}
              onTouchEnd={prefs.pageTurn === "swipe" ? onTouchEnd : undefined}
              fill={longForm}
            />
          )}
        </div>
      </main>

      {/* Back / Next Page stay on screen in both reading modes. A long book puts
          them, with the page position, in a footer row under the page card. */}
      {!completed && !showEndCard && !enlarged && !longForm && (
        <ReaderPageTurnButtons
          onPrev={handlePrev}
          onNext={handleNext}
          atStart={pagesApi.pageIndex <= 0}
          atEnd={pagesApi.pageIndex + 1 >= totalPages}
          page={pagesApi.pageIndex + 1}
          total={totalPages}
          classroom={selfRead}
        />
      )}
      {/* Read-for-Me sits just under the spread, above Back / Next, and fades
          with the rest of the chrome so it never stays over the page. */}
      {readForMePlayer && !longForm && (
        <div
          className={`reader-chrome fixed inset-x-0 bottom-[17.5rem] md:bottom-[18.5rem] z-30 flex justify-center px-4 ${
            chromeVisible ? "" : "reader-chrome-hidden"
          }`}
        >
          {readForMePlayer}
        </div>
      )}

      {!completed && !showEndCard && longForm && (
        <ReaderLongFormFooter
          book={book}
          prevBook={prevBook}
          nextBook={nextBook}
          page={pagesApi.pageIndex + 1}
          total={totalPages}
          onPrev={handlePrev}
          onNext={handleNext}
          atStart={pagesApi.pageIndex <= 0}
          atEnd={pagesApi.pageIndex + 1 >= totalPages}
          onOpenCompanion={() => setShowCompanion(true)}
          onOpenSettings={() => setShowSettings(true)}
          onOpenAudioMode={() => setShowAudioMode(true)}
          showAudioMode={showNarrationControls}
          showNarration={showNarrationControls}
          narration={narrationProps}
        />
      )}

      {/* Bottom controls — a long book carries these in its footer row instead,
          so nothing floats over the text. */}
      {!completed && !showEndCard && !longForm && (
        <ReaderFooterBar
          book={book}
          prevBook={prevBook}
          nextBook={nextBook}
          progressPct={progressPct}
          onOpenSettings={() => setShowSettings(true)}
          onOpenCompanion={() => setShowCompanion(true)}
          onOpenAudioMode={() => setShowAudioMode(true)}
          showNarrationControls={showNarrationControls}
          chromeVisible={chromeVisible}
          narration={narrationProps}
        />
      )}

      {enlarged && (
        <IllustrationLightbox
          src={enlarged}
          alt={page?.illustrationAlt || `Illustration for page ${pagesApi.pageIndex + 1}`}
          pageNumber={pagesApi.pageIndex + 1}
          totalPages={totalPages}
          onPrev={() => stepIllustration(-1)}
          onNext={() => stepIllustration(1)}
          canPrev={withArt.indexOf(pagesApi.pageIndex) > 0}
          canNext={
            withArt.indexOf(pagesApi.pageIndex) >= 0 &&
            withArt.indexOf(pagesApi.pageIndex) < withArt.length - 1
          }
          onClose={() => setEnlarged(null)}
        />
      )}

      {glossary && !completed && !showEndCard && (
        <WordGlossaryCard
          word={glossary.word}
          context={glossary.context}
          language={prefs.language}
          ageBand={book?.ageRange}
          onReadFromHere={hasWordTimings ? wordSeek : null}
          onClose={() => setGlossary(null)}
        />
      )}

      {recs.showStudio && (
        <RecordingStudio
          book={book}
          pages={pagesApi.pages.map((p) => ({ pageNumber: p.pageNumber, text: flatSentences(p).join(" ") }))}
          onClose={recs.closeStudio}
          onSaved={recs.onRecordingSaved}
        />
      )}

      {/* Listening mode. Uses the reader's own narration and paging. */}
      <AudioModeOverlay
        open={showAudioMode && !completed}
        book={book}
        pages={pagesApi.pages}
        pageIndex={pagesApi.pageIndex}
        onClose={() => setShowAudioMode(false)}
        onJump={(i) => goToPage(i, { keepPlaying: true })}
        onNext={handleNext}
        onPrev={handlePrev}
        isPlaying={narration.isPlaying}
        isPaused={narration.isPaused}
        isLoading={narration.narrationLoading}
        onPlayPause={playNarration}
        hasRecordedAudio={
          Object.keys(recs.recordingTracks || {}).length > 0 ||
          pagesApi.pages.some((p) => p.audioUrl)
        }
        changeVolume={narration.changeVolume}
        volume={narration.volume}
        onStop={narration.stop}
      />

      {showContents && longForm && (
        <ReaderContentsDrawer
          chapters={chapters}
          pageIndex={pagesApi.pageIndex}
          onJump={(index) => {
            setShowContents(false);
            goToPage(index);
          }}
          onClose={() => setShowContents(false)}
        />
      )}

      <CompanionPanel
        open={showCompanion && !completed}
        onClose={() => setShowCompanion(false)}
        page={page}
        pageIndex={pagesApi.pageIndex}
        totalPages={totalPages}
      />

      <ReaderSettingsPanel
        open={showSettings}
        onClose={() => setShowSettings(false)}
        browserVoices={narration.browserVoices}
        selectedVoiceURI={narration.selectedVoiceURI}
        onVoiceChange={narration.changeBrowserVoice}
        prefs={{
          voiceName: prefs.narrationVoice,
          speed: prefs.speed,
          pitch: prefs.pitch,
          autoNext: prefs.autoRead,
          typeface: prefs.typeface,
          fontSize: prefs.fontSize,
          textSpacing: prefs.textSpacing,
          highlightStyle: prefs.highlightStyle,
          highlightColor: prefs.highlightColor,
          backgroundTint: prefs.backgroundTint,
          pageTurn: prefs.pageTurn,
          reducedMotion: prefs.reducedMotionPref,
          // The edition actually on screen, so the voice row names Telugu when the
          // Telugu pages are open rather than the reader's saved preference.
          language: readLanguage,
        }}
        onChange={prefs.applySettings}
      />
    </div>
  );
}