import { useCallback, useEffect, useRef, useState } from "react";
import { loadReaderPreference, saveReaderPreference } from "@/lib/readerPreferences";
import { isReducedMotion } from "@/lib/readerStyles";
import {
  getLanguagePreference,
  hasLanguagePreference,
  setLanguagePreference,
} from "@/lib/languagePreference";
import { DEFAULT_VOICE } from "@/lib/voices";
import { SPEEDS, speedRate } from "@/lib/readerSpeeds";
import useSyncedRef from "@/hooks/useSyncedRef";

// Owns every saved reader preference (narration voice, pace, pitch, auto-read,
// text styling, language) for the signed-in reader. Each value is mirrored in
// a ref so narration reads the value in force at call time, and so a change is
// persisted with the value it just set (state is still stale in that tick).
export default function useReaderPreferences({ userId, onRestart }) {
  const [speed, setSpeed] = useState("normal");
  const [pitch, setPitch] = useState(1);
  const [narrationVoice, setNarrationVoice] = useState(DEFAULT_VOICE);
  const [autoRead, setAutoRead] = useState(false);
  const [dyslexiaFont, setDyslexiaFont] = useState(false);
  const [fontSize, setFontSize] = useState("medium");
  const [lineSpacing, setLineSpacing] = useState("normal");
  const [backgroundTint, setBackgroundTint] = useState("none");
  const [reducedMotionPref, setReducedMotionPref] = useState(false);
  const [language, setLanguage] = useState(() => getLanguagePreference());

  const speedRef = useSyncedRef(speed);
  const pitchRef = useSyncedRef(pitch);
  const narrationVoiceRef = useSyncedRef(narrationVoice);
  const autoReadRef = useSyncedRef(autoRead);
  const dyslexiaFontRef = useSyncedRef(dyslexiaFont);
  const fontSizeRef = useSyncedRef(fontSize);
  const lineSpacingRef = useSyncedRef(lineSpacing);
  const backgroundTintRef = useSyncedRef(backgroundTint);
  const reducedMotionRef = useSyncedRef(reducedMotionPref);
  const languageRef = useSyncedRef(language);
  const userIdRef = useSyncedRef(userId);
  const prefLoadedRef = useRef(false);
  const onRestartRef = useRef(onRestart);

  useEffect(() => {
    onRestartRef.current = onRestart;
  });

  // Persist reader preferences (voice, auto-read, rate) for logged-in users.
  const persistPreference = useCallback((overrides = {}) => {
    if (!userIdRef.current || !prefLoadedRef.current) return;
    const rate = speedRate(speedRef.current);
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
  }, [userIdRef, speedRef, pitchRef, narrationVoiceRef, autoReadRef, dyslexiaFontRef, fontSizeRef, lineSpacingRef, backgroundTintRef, reducedMotionRef]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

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

  const changeSpeed = useCallback((key) => {
    setSpeed(key);
    speedRef.current = key;
    persistPreference({ rate: speedRate(key, 0.9) });
  }, [persistPreference, speedRef]);

  const toggleAuto = useCallback(() => {
    const next = !autoRead;
    setAutoRead(next);
    autoReadRef.current = next;
    persistPreference({ autoNext: next });
  }, [autoRead, persistPreference, autoReadRef]);

  // Read-to-Me mode turns auto-read on, Read-by-Myself turns it off.
  const enableAutoRead = useCallback((value) => {
    setAutoRead(value);
    autoReadRef.current = value;
  }, [autoReadRef]);

  // Reader settings panel: apply every field it returned, persist what changed,
  // and restart narration when the narration voice changed mid-playback.
  const applySettings = useCallback((newPrefs) => {
    const changed = {};
    if (newPrefs.voiceName !== undefined && newPrefs.voiceName !== narrationVoiceRef.current) {
      setNarrationVoice(newPrefs.voiceName);
      narrationVoiceRef.current = newPrefs.voiceName;
      changed.voiceName = newPrefs.voiceName;
    }
    if (newPrefs.speed !== undefined && newPrefs.speed !== speedRef.current) {
      setSpeed(newPrefs.speed);
      speedRef.current = newPrefs.speed;
      changed.rate = speedRate(newPrefs.speed);
    }
    if (newPrefs.pitch !== undefined && newPrefs.pitch !== pitchRef.current) {
      setPitch(newPrefs.pitch);
      pitchRef.current = newPrefs.pitch;
      changed.pitch = newPrefs.pitch;
    }
    if (newPrefs.autoNext !== undefined && newPrefs.autoNext !== autoReadRef.current) {
      setAutoRead(newPrefs.autoNext);
      autoReadRef.current = newPrefs.autoNext;
      changed.autoNext = newPrefs.autoNext;
    }
    if (newPrefs.dyslexiaFont !== undefined) { setDyslexiaFont(newPrefs.dyslexiaFont); dyslexiaFontRef.current = newPrefs.dyslexiaFont; changed.dyslexiaFont = newPrefs.dyslexiaFont; }
    if (newPrefs.fontSize !== undefined) { setFontSize(newPrefs.fontSize); fontSizeRef.current = newPrefs.fontSize; changed.fontSize = newPrefs.fontSize; }
    if (newPrefs.lineSpacing !== undefined) { setLineSpacing(newPrefs.lineSpacing); lineSpacingRef.current = newPrefs.lineSpacing; changed.lineSpacing = newPrefs.lineSpacing; }
    if (newPrefs.backgroundTint !== undefined) { setBackgroundTint(newPrefs.backgroundTint); backgroundTintRef.current = newPrefs.backgroundTint; changed.backgroundTint = newPrefs.backgroundTint; }
    if (newPrefs.reducedMotion !== undefined) { setReducedMotionPref(newPrefs.reducedMotion); reducedMotionRef.current = newPrefs.reducedMotion; changed.reducedMotion = newPrefs.reducedMotion; }
    if (newPrefs.language !== undefined && newPrefs.language !== languageRef.current) {
      setLanguage(newPrefs.language);
      languageRef.current = newPrefs.language;
      setLanguagePreference(newPrefs.language);
      changed.language = newPrefs.language;
    }
    if (Object.keys(changed).length > 0) persistPreference(changed);
    if (changed.voiceName) onRestartRef.current();
  }, [persistPreference, speedRef, pitchRef, narrationVoiceRef, autoReadRef, dyslexiaFontRef, fontSizeRef, lineSpacingRef, backgroundTintRef, reducedMotionRef, languageRef]);

  return {
    speed, speedRef,
    pitch, pitchRef,
    narrationVoice, narrationVoiceRef,
    autoRead, autoReadRef,
    dyslexiaFont, fontSize, lineSpacing, backgroundTint, reducedMotionPref,
    reducedMotionRef,
    language, languageRef,
    persistPreference,
    changeSpeed,
    toggleAuto,
    enableAutoRead,
    applySettings,
  };
}