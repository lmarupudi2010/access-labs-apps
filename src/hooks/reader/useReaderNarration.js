import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { flatSentences } from "@/lib/readerPages";
import { computeWordOffsets, sentenceSpans } from "@/lib/readerNarration";
import {
  hasVoiceForLanguage,
  pickPreferredVoice,
  preferQualityVoices,
  speechPitch,
  voiceForLanguage,
} from "@/lib/browserSpeech";
import { sentenceGapMs, speedRate } from "@/lib/readerSpeeds";
import { promoPassToken } from "@/lib/promoPass";
import { DEFAULT_VOICE } from "@/lib/voices";

// The reader's narration engine for one page at a time. Play loads the page's
// own audio into the shared audio element and starts it: a parent's recording,
// the page file, a warmed file, or narration fetched for this page. The
// device's own voice is only the fallback when no audio file can be loaded.
// Pause, stop, pace, mute, volume and the voice picker sit on that same element.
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
  // A short pause between one page finishing and the next one starting, so a
  // long book read aloud does not run pages together.
  autoAdvanceDelayMs = 0,
  // A language the narration server has no voice for. The device's own voice is
  // then the only engine: the server is never asked for audio, and with no
  // device voice nothing is played at all.
  preferDeviceVoice = false,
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
  // Language the device cannot speak (e.g. "es" with no Spanish voice
  // installed). Set instead of reading Spanish text with an English voice.
  const [missingVoiceFor, setMissingVoiceFor] = useState(null);

  const playingRef = useRef(false);
  // Paused is held in a ref as well as in state: pause and play read the truth in the
  // ref, never a state value that a render has not committed yet.
  const isPausedRef = useRef(false);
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
  // Absolute character position, in the page's own text, the voice has reached: the
  // sentence it is on, refined to the word whenever the voice reports word boundaries.
  // A pause cancels the speech and this position is what survives it, so play speaks
  // only what is left of the page instead of starting the page over.
  const currentPositionRef = useRef(0);
  // Bumped whenever an utterance is retired (a new segment, a pause, a teardown),
  // so the stopped utterance's own boundary/end/error events can never be mistaken
  // for the new one's.
  const speechTokenRef = useRef(0);
  // The pause between two spoken sentences, held so a stop, a page turn or a
  // pace change can clear it instead of letting it speak into the next state.
  const gapTimerRef = useRef(null);
  // The pause before an automatic page turn, held so a stop or a manual turn
  // cancels it instead of the page moving on after the reader stopped it.
  const advanceTimerRef = useRef(null);
  // Play can be asked for before the audio element is on the page (Read for Me
  // starts during the click that mounts it). The source waits here and plays
  // once the element exists, instead of leaving the player with no source.
  const pendingPlaybackRef = useRef(null);

  const ttsSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    onAdvanceRef.current = onAdvance;
  });

  useEffect(() => { playingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { selectedVoiceURIRef.current = selectedVoiceURI; }, [selectedVoiceURI]);

  // A recorded or ingested narration file plays at the same three paces as the
  // device's voice, with pitch preserved so a faster pace is quicker speech, not
  // a higher voice.
  const paceAudio = useCallback((audio) => {
    if (!audio) return;
    audio.playbackRate = speedRate(speedRef.current);
    audio.preservesPitch = true;
    audio.mozPreservesPitch = true;
    audio.webkitPreservesPitch = true;
  }, [speedRef]);

  // Keep the audio element at the selected pace.
  useEffect(() => {
    paceAudio(audioRef.current);
  }, [speed, audioRef, paceAudio]);

  // Device narration cannot change pace inside an utterance, so a new pace
  // cancels what is being spoken and speaks the sentence the voice is on again,
  // whole, from its first word at the new rate — immediately, on the same page,
  // with no reload and no jump to another page.
  useEffect(() => {
    if (!ttsSupported || engineRef.current !== "speech") return;
    if (!playingRef.current && !isPausedRef.current) return;
    const page = pagesRef.current[pageIndexRef.current];
    if (!page) return;
    setIsPaused(false);
    isPausedRef.current = false;
    setIsPlaying(true);
    playingRef.current = true;
    stoppedRef.current = false;
    speakPageRef.current(page, { fromChar: currentPositionRef.current, atSentence: true });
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

  // Can this device read the page aloud itself, in the language on screen? A
  // device with only English voices must not be handed a Telugu page: the engine
  // would go silent. Those pages use their recorded/generated narration instead,
  // so a book is audible on every device, not only on one with that voice.
  const canSpeakLocally = useCallback(
    (language) => {
      if (deviceVoiceCount() === 0) return false;
      let list = browserVoices;
      if (!list.length) {
        try {
          list = window.speechSynthesis.getVoices();
        } catch {
          return false;
        }
      }
      return hasVoiceForLanguage(list, language);
    },
    [deviceVoiceCount, browserVoices]
  );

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
    if (gapTimerRef.current) {
      clearTimeout(gapTimerRef.current);
      gapTimerRef.current = null;
    }
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    currentPositionRef.current = 0;
    isPausedRef.current = false;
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
    pendingPlaybackRef.current = null;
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

  // The end of a page under auto-advance: move on, after the short pause a long
  // book wants between its pages. A stop, a manual turn or a mode change cancels
  // it, because cancelPendingPlayback clears the timer.
  const scheduleAdvance = useCallback(() => {
    if (!autoReadRef.current) return;
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    if (!autoAdvanceDelayMs) {
      advanceTimerRef.current = null;
      onAdvanceRef.current(true);
      return;
    }
    advanceTimerRef.current = setTimeout(() => {
      advanceTimerRef.current = null;
      if (!stoppedRef.current && autoReadRef.current) onAdvanceRef.current(true);
    }, autoAdvanceDelayMs);
  }, [autoReadRef, autoAdvanceDelayMs]);

  // Speak the page, or the part of it still unspoken. The page is spoken one sentence
  // at a time, because an utterance's own start and end are reported by every engine
  // while word boundaries — the only progress inside a spoken utterance — are missing
  // on some voices and browsers entirely; with no progress at all, a paused page could
  // only ever be resumed from its first word, which is what made pause act like stop.
  // Sentence-sized utterances keep the voice's position trustworthy on every voice, and
  // the word boundaries a voice does report still drive word-by-word highlighting.
  //
  // `fromChar` is the character offset, in the page's own text, the voice must start
  // from — 0 for a fresh page, the paused position when continuing — and it is the base
  // every offset the voice reports for that sentence is measured from.
  const speakPage = useCallback((page, options) => {
    const fromChar = Math.max(0, Number(options && options.fromChar) || 0);
    if (!ttsSupported) {
      setIsPlaying(false);
      playingRef.current = false;
      return;
    }
    const synth = window.speechSynthesis;
    // Retire the queued utterances before cancelling them: the cancel fires their own
    // start/end/boundary/error events and none of them may touch the sentences spoken
    // here. cancel() can also leave the engine flagged as paused, which would swallow
    // the utterances queued right after it.
    speechTokenRef.current += 1;
    const token = speechTokenRef.current;
    const alive = () => token === speechTokenRef.current && !stoppedRef.current;
    synth.cancel();
    if (synth.paused) synth.resume();
    const { fullText, offsets } = computeWordOffsets(page);
    const finish = () => {
      highlightSentence(-1);
      highlightWord(-1);
      setIsPlaying(false);
      setIsSpeaking(false);
      playingRef.current = false;
      scheduleAdvance();
    };
    if (!fullText.trim()) {
      finish();
      return;
    }
    wordOffsetsRef.current = offsets;
    const spans = sentenceSpans(fullText, offsets);
    // Where to start: the sentence holding the requested position (a resume), else the
    // page's first sentence. A position past the last sentence means nothing is left.
    const found = spans.findIndex((s) => fromChar >= s.start && fromChar < s.end);
    if (found < 0 && fromChar > 0) {
      finish();
      return;
    }
    const startAt = Math.max(0, found);
    const within = fromChar > spans[startAt].start ? fromChar - spans[startAt].start : 0;
    // A pace change re-speaks the sentence being spoken from its first word
    // rather than carrying on mid-sentence at a new speed.
    const resumeWithin = options && options.atSentence ? 0 : within;
    currentPositionRef.current = fromChar;
    const list = browserVoices.length ? browserVoices : window.speechSynthesis.getVoices();
    const speakLang = String(languageRef.current || "en").toLowerCase().slice(0, 2);
    // A voice the family picked counts only when it speaks the language on
    // screen: an English pick must never read the Spanish page aloud.
    const picked =
      list.find(
        (v) =>
          v.voiceURI === selectedVoiceURIRef.current &&
          String(v.lang || "").toLowerCase().replace("_", "-").startsWith(speakLang)
      ) || null;
    // Spanish wants a Spanish voice (es-MX, then es-ES, then whatever Spanish
    // voice the device has). With no Spanish voice installed there is nothing
    // honest to play, so say so plainly rather than reading Spanish in English.
    const voice =
      picked || (speakLang === "en" ? pickPreferredVoice(list, "en") : voiceForLanguage(list, speakLang));
    if (!voice) {
      setMissingVoiceFor(speakLang);
      setIsPlaying(false);
      setIsSpeaking(false);
      playingRef.current = false;
      return;
    }
    setMissingVoiceFor(null);
    // Sentences are spoken ONE at a time, with a breath between them that follows
    // the chosen pace (650ms Slow, 300ms Normal, 120ms Fast). Each utterance is
    // built when its turn comes and takes the pace in force at that moment, so a
    // speed chosen mid-story is heard from the next sentence onward and never a
    // value captured when the page started.
    const speakFrom = (index, withinSentence) => {
      if (!alive()) return;
      const span = spans[index];
      if (!span) {
        finish();
        return;
      }
      // A resumed sentence is spoken from the word it stopped on; every later
      // sentence is spoken whole.
      const base = withinSentence ? span.start + withinSentence : span.start;
      const text = fullText.slice(base, span.end);
      if (!text.trim()) {
        speakFrom(index + 1, 0);
        return;
      }
      const isLast = index === spans.length - 1;
      const u = new SpeechSynthesisUtterance(text);
      // Rate and pitch stay independent: the pace sets the rate only, and the
      // pitch is whatever the reader chose (1.0 by default), never derived from
      // the pace.
      u.rate = speedRate(speedRef.current);
      u.pitch = speechPitch(pitchRef.current);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang || undefined;
      }
      // The voice has reached this sentence: on its own that is a position a pause can
      // resume from, and it keeps the sentence highlight in step with the narration.
      u.onstart = () => {
        if (!alive()) return;
        currentPositionRef.current = base;
        highlightSentence(span.si);
      };
      // Live word sync, when the voice reports it: the offset is inside the text this
      // utterance was given, so it is shifted by that text's own start to sit back on
      // the page's text — the space both the highlight lookup and a later pause work in.
      u.onboundary = (e) => {
        if (!alive()) return;
        if (e.name && e.name !== "word") return;
        const charIndex = base + (Number(e.charIndex) || 0);
        const entry =
          offsets.find((o) => charIndex >= o.start && charIndex < o.end) ||
          offsets.find((o) => o.start >= charIndex);
        if (!entry) return;
        currentPositionRef.current = entry.start;
        highlightWord(entry.wi);
        highlightSentence(entry.si);
      };
      const nextSentence = () => {
        if (!alive() || isLast) return;
        if (gapTimerRef.current) clearTimeout(gapTimerRef.current);
        gapTimerRef.current = setTimeout(() => {
          gapTimerRef.current = null;
          speakFrom(index + 1, 0);
        }, sentenceGapMs(speedRef.current));
      };
      u.onend = () => {
        if (!alive()) return;
        // The next sentence's own start sets its highlight, so only the word highlight
        // is cleared here.
        highlightWord(-1);
        if (isLast) {
          finish();
          return;
        }
        nextSentence();
      };
      u.onerror = () => {
        if (!alive()) return;
        if (!isLast) {
          // One unreadable sentence must not silence the rest of the page.
          highlightWord(-1);
          nextSentence();
          return;
        }
        highlightSentence(-1);
        highlightWord(-1);
        setIsPlaying(false);
        setIsSpeaking(false);
        playingRef.current = false;
      };
      synth.speak(u);
    };
    speakFrom(startAt, resumeWithin);
    setIsSpeaking(true);
  }, [ttsSupported, browserVoices, speedRef, pitchRef, languageRef, autoReadRef, highlightSentence, highlightWord, scheduleAdvance]);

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
        // A reader who arrived from a printed QR has no account: the pass that
        // opened the book is what entitles this page's narration.
        guestPassToken: promoPassToken(),
        bookPageId: page.bookPageId || null,
        pageIndex: page.pageNumber || null,
        // Present only for a browser holding a free-week pass.
        guestPassToken: promoPassToken(),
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
    if (!src) return;
    // The element is mounted with the reader, one paint after Read for Me is
    // chosen. Hold the source and play it from the effect below.
    if (!audio) {
      pendingPlaybackRef.current = { src, page, ttsFallback };
      return;
    }
    pendingPlaybackRef.current = null;
    engineRef.current = "audio";
    audio.src = src;
    audio.muted = muted;
    audio.volume = volume;
    try {
      audio.currentTime = 0;
    } catch {}
    paceAudio(audio);
    const started = audio.play();
    if (started && typeof started.catch === "function") {
      started.catch((err) => {
        if (err && err.name === "AbortError") return;
        setAudioFailed(true);
        if (ttsFallback && canSpeakLocally(languageRef.current)) {
          engineRef.current = "speech";
          speakPage(page);
        } else {
          setIsPlaying(false);
          playingRef.current = false;
        }
      });
    }
  }, [audioRef, muted, volume, canSpeakLocally, languageRef, speakPage, paceAudio]);

  // Play a source that was requested before the audio element was mounted.
  useEffect(() => {
    const pending = pendingPlaybackRef.current;
    if (!pending || !audioRef.current) return;
    playAudioSource(pending.src, pending.page, { ttsFallback: pending.ttsFallback });
  });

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
    // The page's own recording is the book's default voice; a reader who chose
    // another voice warms that voice instead.
    const ingested =
      (recordingTracksRef.current && recordingTracksRef.current[next.pageNumber]) ||
      (narrationVoiceRef.current === DEFAULT_VOICE ? next.narrationUrl : null) ||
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
    // Device narration needs no audio file, so warming the next page would only
    // ask the server for narration nobody is going to play.
    if (canSpeakLocally(languageRef.current) && !activeRecordingRef.current) return;
    // A language the narration server cannot speak is never generated there.
    if (preferDeviceVoice) return;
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
        guestPassToken: promoPassToken(),
        bookPageId: next.bookPageId || null,
        pageIndex: next.pageNumber || null,
      })
      .then((res) => {
        const url = (res && res.data && res.data.audioUrl) || null;
        if (url) warmedAudioRef.current.set(warmKey, url);
      })
      .catch(() => {});
  }, [pageIndex, isPlaying, bookId, pagesRef, recordingTracksRef, narrationVoiceRef, languageRef, canSpeakLocally, preferDeviceVoice]);

  const playCurrentPage = useCallback(() => {
    const page = pagesRef.current[pageIndexRef.current];
    if (!page) return;
    // Tear down only what is actually running. Clearing the audio and
    // highlight state again for an idle page re-rendered the spread a second
    // time — same page, same DOM, one extra render.
    if (playingRef.current || isPausedRef.current || narrationAudioUrlRef.current) stopAll();
    else cancelPendingPlayback();
    // This press starts the page afresh rather than continuing it: the voice begins
    // at the page's first word, whatever position an earlier pause left behind.
    currentPositionRef.current = 0;
    isPausedRef.current = false;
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
    // The page's own recording was made in the book's default voice. A reader
    // who has chosen another voice asks the server for that voice instead, so
    // the voice picker changes how the page sounds, not just its label.
    const ownAudio =
      (narrationVoiceRef.current === DEFAULT_VOICE ? page.narrationUrl : null) ||
      page.audioUrl ||
      null;
    const ingestedSrc = ownAudio || warmedUrl || null;
    const audioSrc = recSrc || ingestedSrc;
    // The page file plays in the audio element. Device speech is only used
    // when this language has no server voice, or when no file can be loaded.
    // Skipping the file left the player with an empty source, so play did
    // nothing a listener could hear.
    if (!audioSrc && preferDeviceVoice && canSpeakLocally(languageRef.current)) {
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
      } else if (canSpeakLocally(languageRef.current)) {
        speakPage(page);
      } else {
        setAudioFailed(true);
        setIsPlaying(false);
        playingRef.current = false;
      }
    });
  }, [stopAll, cancelPendingPlayback, muted, volume, canSpeakLocally, speakPage, playAudioSource, fetchBackendNarration, audioRef, pagesRef, pageIndexRef, activeRecordingRef, recordingTracksRef, narrationVoiceRef, languageRef, setNarrationAudioUrl, narrationAudioUrlRef, preferDeviceVoice]);

  // Start this page's narration from a given character position — what a tap on a
  // paragraph asks for. The device's voice begins at the sentence holding that
  // position; a device with no voice falls back to the page's own audio.
  const playFrom = useCallback((fromChar) => {
    const page = pagesRef.current[pageIndexRef.current];
    if (!page) return;
    stopAll();
    const start = Math.max(0, Number(fromChar) || 0);
    currentPositionRef.current = start;
    isPausedRef.current = false;
    setAudioFailed(false);
    stoppedRef.current = false;
    setIsPlaying(true);
    setIsPaused(false);
    playingRef.current = true;
    if (canSpeakLocally(languageRef.current)) {
      engineRef.current = "speech";
      speakPage(page, { fromChar: start });
      return;
    }
    playCurrentPage();
  }, [stopAll, canSpeakLocally, languageRef, speakPage, playCurrentPage, pagesRef, pageIndexRef]);

  const markPlaying = useCallback(() => {
    setIsPlaying(true);
    setIsPaused(false);
    playingRef.current = true;
  }, []);

  // Pause device narration: stop the voice outright — the engine's own pause() leaves
  // it hanging in WebKit/Chromium — and keep currentPositionRef, which holds the
  // sentence (or word) the voice had reached. Nothing about the page is cleared, so
  // the highlight rests on the paused word for as long as the pause lasts.
  const pauseSpeech = useCallback(() => {
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;
    isPausedRef.current = true;
    stoppedRef.current = true; // the cancelled utterances' events are now stale
    speechTokenRef.current += 1;
    synth.cancel(); // freezes the voice immediately
    if (synth.paused) synth.resume();
    setIsPlaying(false);
    setIsPaused(true);
    setIsSpeaking(true); // this page is still held, at the position it stopped on
    playingRef.current = false;
  }, [ttsSupported]);

  // Resume: speak only what is left of the page, starting at the position the pause
  // left in currentPositionRef — that is what keeps pause from behaving like stop.
  const resumeSpeech = useCallback(() => {
    const page = pagesRef.current[pageIndexRef.current];
    if (!page) return;
    isPausedRef.current = false;
    setIsPaused(false);
    setIsPlaying(true);
    setIsSpeaking(true);
    playingRef.current = true;
    stoppedRef.current = false;
    speakPage(page, { fromChar: currentPositionRef.current });
  }, [pagesRef, pageIndexRef, speakPage]);

  // Play / pause / resume. Device narration never rides the engine's own pause and
  // resume; a pause stops the voice, and play speaks the rest of the page afresh.
  // The paused flag is read from its ref, never from state, so a play press can never
  // be mistaken for a fresh start in the tick before the pause has re-rendered.
  const togglePlayPause = useCallback(() => {
    const speechEngine = engineRef.current === "speech" && ttsSupported;

    if (speechEngine) {
      if (isPausedRef.current) {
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
      isPausedRef.current = true;
      setIsPaused(true);
      return;
    }
    if (isPausedRef.current) {
      const audio = audioRef.current;
      // A pause with no file loaded is not a resume: load the page and play it.
      if (audio && audio.src) {
        audio.play().catch(() => {});
        isPausedRef.current = false;
        setIsPaused(false);
        setIsPlaying(true);
        return;
      }
      playCurrentPage();
      return;
    }
    playCurrentPage();
  }, [isPlaying, isSpeaking, ttsSupported, audioRef, playCurrentPage, pauseSpeech, resumeSpeech]);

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
    scheduleAdvance();
  }, [highlightSentence, highlightWord, autoReadRef, setNarrationAudioUrl, narrationAudioUrlRef, scheduleAdvance]);

  // A page whose audio file will not load must not leave the reader silent: the
  // device's own voice reads it instead, and only a device with no voice at all
  // is shown the "not available" line.
  const onAudioError = useCallback(() => {
    const page = pagesRef.current[pageIndexRef.current];
    if (page && canSpeakLocally(languageRef.current)) {
      setAudioFailed(false);
      engineRef.current = "speech";
      speakPage(page, { fromChar: 0 });
      return;
    }
    setAudioFailed(true);
    setIsPlaying(false);
    playingRef.current = false;
  }, [canSpeakLocally, languageRef, pagesRef, pageIndexRef, speakPage]);

  const clearAudioFailed = useCallback(() => setAudioFailed(false), []);
  const clearMissingVoiceFor = useCallback(() => setMissingVoiceFor(null), []);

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
    missingVoiceFor,
    clearMissingVoiceFor,
    playCurrentPage,
    playFrom,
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