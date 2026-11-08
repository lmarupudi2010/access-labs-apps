import { useCallback, useEffect, useRef, useState } from "react";

const SLEEP_OPTIONS = [5, 10, 15, 30];
const FADE_MS = 8000;

function artworkFor(book) {
  const src = book?.coverImageUrl;
  if (!src) return [];
  const ext = String(src).split("?")[0].split(".").pop().toLowerCase();
  const type = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  return [{ src, sizes: "512x512", type }];
}

// Audio mode's background behaviour: the lock-screen transport (Media Session)
// and the sleep timer. Neither touches how narration is produced — the reader's
// existing play/pause/paging path is called exactly as the on-screen controls
// call it.
export default function useAudioMode({
  open,
  book,
  isPlaying,
  volume = 1,
  changeVolume,
  onPlayPause,
  onJump,
  onNext,
  onPrev,
  onStop,
}) {
  const [sleepMinutes, setSleepMinutes] = useState(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const fadeTimerRef = useRef(null);
  const tickTimerRef = useRef(null);
  const volumeRef = useRef(volume);
  const changeVolumeRef = useRef(changeVolume);
  const onStopRef = useRef(onStop);

  useEffect(() => { volumeRef.current = volume; }, [volume]);
  useEffect(() => { changeVolumeRef.current = changeVolume; }, [changeVolume]);
  useEffect(() => { onStopRef.current = onStop; }, [onStop]);

  const clearSleep = useCallback(() => {
    if (fadeTimerRef.current) {
      clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (tickTimerRef.current) {
      clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    setSleepMinutes(null);
    setRemainingMs(0);
  }, []);

  // Fade the narration out over the last seconds, then stop it and put the
  // reader's volume back where the listener had it.
  const fadeAndStop = useCallback(() => {
    const start = volumeRef.current;
    const steps = 24;
    let step = 0;
    if (tickTimerRef.current) clearInterval(tickTimerRef.current);
    tickTimerRef.current = setInterval(() => {
      step += 1;
      const factor = Math.max(0, 1 - step / steps);
      if (changeVolumeRef.current) changeVolumeRef.current(start * factor);
      if (step >= steps) {
        clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
        onStopRef.current?.();
        if (changeVolumeRef.current) changeVolumeRef.current(start);
        setSleepMinutes(null);
        setRemainingMs(0);
      }
    }, Math.max(80, FADE_MS / steps));
  }, []);

  const startSleep = useCallback(
    (minutes) => {
      clearSleep();
      if (!minutes) return;
      setSleepMinutes(minutes);
      const totalMs = minutes * 60 * 1000;
      setRemainingMs(totalMs);
      const endsAt = Date.now() + totalMs;
      tickTimerRef.current = setInterval(() => {
        setRemainingMs(Math.max(0, endsAt - Date.now()));
      }, 1000);
      fadeTimerRef.current = setTimeout(() => {
        if (tickTimerRef.current) {
          clearInterval(tickTimerRef.current);
          tickTimerRef.current = null;
        }
        fadeAndStop();
      }, totalMs);
    },
    [clearSleep, fadeAndStop]
  );

  // Lock-screen metadata + transport while audio mode is open.
  useEffect(() => {
    if (!open) return;
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new window.MediaMetadata({
        title: book?.title || "Read-along",
        artist: "Access Labs Apps",
        album: book?.title || "Access Labs Apps",
        artwork: artworkFor(book),
      });
    } catch {
      /* MediaMetadata unsupported — the transport handlers still work */
    }
    try {
      ms.setActionHandler("play", () => onPlayPause?.());
      ms.setActionHandler("pause", () => onPlayPause?.());
      ms.setActionHandler("previoustrack", () => onPrev?.());
      ms.setActionHandler("nexttrack", () => onNext?.());
    } catch {
      /* some browsers accept only a subset of actions */
    }
    return () => {
      try {
        ms.setActionHandler("play", null);
        ms.setActionHandler("pause", null);
        ms.setActionHandler("previoustrack", null);
        ms.setActionHandler("nexttrack", null);
        ms.playbackState = "none";
        ms.metadata = null;
      } catch {}
    };
  }, [open, book, onPlayPause, onPrev, onNext]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState = open ? (isPlaying ? "playing" : "paused") : "none";
    } catch {}
  }, [open, isPlaying]);

  useEffect(() => {
    if (!open) clearSleep();
  }, [open, clearSleep]);

  useEffect(() => () => clearSleep(), [clearSleep]);

  return {
    sleepOptions: SLEEP_OPTIONS,
    sleepMinutes,
    remainingMs,
    startSleep,
    clearSleep,
    jumpTo: onJump,
  };
}