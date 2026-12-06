import { useCallback, useEffect, useRef, useState } from "react";
import { computeEffectiveTimings } from "@/lib/readerPages";
import { getReadAlongTiming } from "@/lib/readAlongTiming";
import { hasRealWordTimings } from "@/lib/readerNarration";
import useSyncedRef from "@/hooks/useSyncedRef";

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Sentence/word highlighting that rides along with narration, plus the timing
// side of the reader: rescaled cached timings, the one-shot cached-timing
// lookup, and click-to-jump on a word.
//
// Karaoke highlighting follows real read-along timing only: a page marked with
// server-generated proportional estimates ('estimated_proportional') is not
// read-along timing, so it plays with no highlighting — and still gets one
// chance to load genuine cached timing for its page+voice+language.
export default function useReaderHighlighting({
  audioRef,
  pagesRef,
  pageIndexRef,
  pageIndex,
  pages,
  setPages,
  bookId,
  narrationVoice,
  narrationVoiceRef,
  languageRef,
  narrationAudioUrl,
  recordingTracks,
}) {
  const [activeSentence, setActiveSentence] = useState(-1);
  const [activeWord, setActiveWord] = useState(-1);
  const [timingsReady, setTimingsReady] = useState(false);
  const activeSentenceRef = useSyncedRef(activeSentence);
  const activeWordRef = useSyncedRef(activeWord);
  const estimatedTimingsRef = useRef(null);

  const highlightSentence = useCallback((si) => {
    setActiveSentence(si);
    activeSentenceRef.current = si;
    if (si >= 0) {
      const el = document.querySelector(`[data-si="${si}"]`);
      if (el) el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
    }
  }, [activeSentenceRef]);

  const highlightWord = useCallback((wi) => {
    activeWordRef.current = wi;
    setActiveWord(wi);
    if (wi >= 0) {
      const el = document.querySelector(`[data-wi="${wi}"]`);
      if (el) el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "nearest", inline: "nearest" });
    }
  }, [activeWordRef]);

  // Clear every highlight and any pacing computed from the last audio file.
  const resetHighlights = useCallback(() => {
    setActiveSentence(-1);
    setActiveWord(-1);
    activeSentenceRef.current = -1;
    activeWordRef.current = -1;
    estimatedTimingsRef.current = null;
    setTimingsReady(false);
  }, [activeSentenceRef, activeWordRef]);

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
    // An edition split into pages is paced from the page's own words against the
    // real audio duration, which keeps the highlight in step with the narration.
    const editionPaced = page.timingSource === "edition_proportional";
    if (!hasRealWordTimings(page) && !editionPaced) {
      estimatedTimingsRef.current = null;
      setTimingsReady(false);
      return;
    }
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    if (!duration) return;
    const { sentenceTimings, wordTimings } = computeEffectiveTimings(page, duration);
    estimatedTimingsRef.current = { pageIndex: pageIndexRef.current, sentenceTimings, wordTimings };
    setTimingsReady(!!(wordTimings && wordTimings.length));
  }, [audioRef, pagesRef, pageIndexRef]);

  // Fetch cached word timings for the current page when it has an audio source
  // but no timings yet (e.g. pre-recorded narration without intake timings).
  // Falls back to proportional pacing in onAudioLoadedMetadata when absent.
  useEffect(() => {
    const page = pages[pageIndex];
    if (!page || !bookId) return;
    // Only skip when the page already holds real (non-estimated) timings — a page
    // carrying server estimates still gets a chance to load real cached read-along
    // timing. A lookup that already ran is not repeated for the same page.
    if (hasRealWordTimings(page) || page.timingSource === "edition_proportional" || page.timingLookupDone) return;
    const audioSrc = recordingTracks[page.pageNumber] || page.audioUrl || narrationAudioUrl;
    if (!audioSrc) return;
    let cancelled = false;
    (async () => {
      const cached = await getReadAlongTiming(bookId, page.pageNumber, narrationVoiceRef.current, languageRef.current);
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
  }, [pageIndex, pages, bookId, narrationVoice, narrationAudioUrl, recordingTracks]);

  const onAudioTime = useCallback(() => {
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
  }, [audioRef, pageIndexRef, activeSentenceRef, activeWordRef, highlightSentence, highlightWord]);

  const onAudioLoadedMetadata = useCallback(() => {
    refreshEffectiveTimings();
  }, [refreshEffectiveTimings]);

  const handleWordClick = useCallback((wi) => {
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
      return true; // caller marks playback as running again
    }
    return false;
  }, [audioRef, pagesRef, pageIndexRef]);

  return {
    activeSentence,
    activeWord,
    timingsReady,
    highlightSentence,
    highlightWord,
    resetHighlights,
    refreshEffectiveTimings,
    onAudioTime,
    onAudioLoadedMetadata,
    handleWordClick,
  };
}