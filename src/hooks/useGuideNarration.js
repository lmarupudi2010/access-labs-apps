import { useCallback, useEffect, useRef, useState } from "react";

// Read-for-me narration over the guide's blocks. One utterance per block, so
// the reader always knows which block is being spoken, can start anywhere, and
// can carry on after a pause.
function textOf(block) {
  if (!block || (block.t !== "h" && block.t !== "p")) return "";
  return String(block.x || "").replace(/\s+/g, " ").trim();
}

export default function useGuideNarration(blocks, lang = "en-US") {
  const [activeIndex, setActiveIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRateState] = useState(1);

  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const rateRef = useRef(1);
  const langRef = useRef(lang);
  langRef.current = lang;
  // Every start or stop bumps this, so a late callback from a cancelled
  // utterance can never restart the reading.
  const runRef = useRef(0);
  const indexRef = useRef(-1);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  const speak = useCallback((from, run) => {
    if (run !== runRef.current) return;
    const list = blocksRef.current || [];
    let index = from;
    while (index < list.length && !textOf(list[index])) index += 1;
    if (index >= list.length) {
      runRef.current += 1;
      indexRef.current = -1;
      setPlaying(false);
      setPaused(false);
      setActiveIndex(-1);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(textOf(list[index]));
    utterance.rate = rateRef.current;
    utterance.lang = langRef.current;
    const next = () => {
      if (run !== runRef.current) return;
      indexRef.current = index;
      speak(index + 1, run);
    };
    utterance.onend = next;
    utterance.onerror = next;

    indexRef.current = index;
    setActiveIndex(index);
    window.speechSynthesis.speak(utterance);
  }, []);

  const start = useCallback(
    (from = 0) => {
      if (!supported) return;
      runRef.current += 1;
      const run = runRef.current;
      window.speechSynthesis.cancel();
      setPlaying(true);
      setPaused(false);
      speak(from, run);
    },
    [speak, supported]
  );

  const stop = useCallback(() => {
    if (!supported) return;
    runRef.current += 1;
    indexRef.current = -1;
    window.speechSynthesis.cancel();
    setPlaying(false);
    setPaused(false);
    setActiveIndex(-1);
  }, [supported]);

  const togglePause = useCallback(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    if (synth.paused) {
      synth.resume();
      setPaused(false);
    } else {
      synth.pause();
      setPaused(true);
    }
  }, [supported]);

  const setRate = useCallback(
    (value) => {
      rateRef.current = value;
      setRateState(value);
      // Carry on from the same block at the new speed.
      if (playing && indexRef.current >= 0) start(indexRef.current);
    },
    [playing, start]
  );

  // Leaving the page stops the voice.
  useEffect(() => {
    if (!supported) return undefined;
    const cancel = () => window.speechSynthesis.cancel();
    window.addEventListener("beforeunload", cancel);
    return () => {
      window.removeEventListener("beforeunload", cancel);
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  return { activeIndex, playing, paused, rate, supported, start, stop, togglePause, setRate };
}