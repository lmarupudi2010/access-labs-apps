import { useCallback, useEffect, useRef, useState } from "react";
import { loadReaderPreference, saveReaderPreference } from "@/lib/readerPreferences";
import { isReducedMotion } from "@/lib/readerStyles";
import {
  getLanguagePreference,
  hasLanguagePreference,
  setLanguagePreference,
} from "@/lib/languagePreference";
import { DEFAULT_VOICE } from "@/lib/voices";
import { DEFAULT_SPEED, speedForRate, speedRate } from "@/lib/readerSpeeds";
import useSyncedRef from "@/hooks/useSyncedRef";

// Owns every saved reader preference (narration voice, pace, pitch, auto-read,
// typeface, text spacing, highlight, tint, page turning, captions, language) for
// the signed-in reader — per child profile, so a child's accessibility settings
// follow them to any device. Each value is mirrored in a ref so narration reads
// the value in force at call time, and so a change is persisted with the value
// it just set (state is still stale in that tick).
export default function useReaderPreferences({ userId, profileId = null, onRestart }) {
  const [speed, setSpeed] = useState(DEFAULT_SPEED);
  const [pitch, setPitch] = useState(1);
  const [narrationVoice, setNarrationVoice] = useState(DEFAULT_VOICE);
  const [autoRead, setAutoRead] = useState(false);
  const [typeface, setTypeface] = useState("default");
  const [fontSize, setFontSize] = useState("medium");
  const [textSpacing, setTextSpacing] = useState("normal");
  const [highlightStyle, setHighlightStyle] = useState("word");
  const [highlightColor, setHighlightColor] = useState("gold");
  const [backgroundTint, setBackgroundTint] = useState("none");
  const [pageTurn, setPageTurn] = useState("swipe");
  const [captions, setCaptions] = useState(true);
  const [reducedMotionPref, setReducedMotionPref] = useState(false);
  const [language, setLanguage] = useState(() => getLanguagePreference());

  const speedRef = useSyncedRef(speed);
  const pitchRef = useSyncedRef(pitch);
  const narrationVoiceRef = useSyncedRef(narrationVoice);
  const autoReadRef = useSyncedRef(autoRead);
  const typefaceRef = useSyncedRef(typeface);
  const fontSizeRef = useSyncedRef(fontSize);
  const textSpacingRef = useSyncedRef(textSpacing);
  const highlightStyleRef = useSyncedRef(highlightStyle);
  const highlightColorRef = useSyncedRef(highlightColor);
  const backgroundTintRef = useSyncedRef(backgroundTint);
  const pageTurnRef = useSyncedRef(pageTurn);
  const captionsRef = useSyncedRef(captions);
  const reducedMotionRef = useSyncedRef(reducedMotionPref);
  const languageRef = useSyncedRef(language);
  const userIdRef = useSyncedRef(userId);
  const profileIdRef = useSyncedRef(profileId);
  const prefLoadedRef = useRef(false);
  const onRestartRef = useRef(onRestart);

  useEffect(() => {
    onRestartRef.current = onRestart;
  });

  // Persist reader preferences for logged-in readers, against the child profile
  // in view so the settings belong to that child and not the device.
  const persistPreference = useCallback((overrides = {}) => {
    if (!userIdRef.current || !prefLoadedRef.current) return;
    const rate = speedRate(speedRef.current);
    saveReaderPreference(
      userIdRef.current,
      {
        voiceName: narrationVoiceRef.current,
        autoNext: autoReadRef.current,
        rate,
        pitch: pitchRef.current,
        typeface: typefaceRef.current,
        fontSize: fontSizeRef.current,
        textSpacing: textSpacingRef.current,
        highlightStyle: highlightStyleRef.current,
        highlightColor: highlightColorRef.current,
        backgroundTint: backgroundTintRef.current,
        pageTurn: pageTurnRef.current,
        captions: captionsRef.current,
        ...overrides,
        reducedMotion: reducedMotionRef.current,
      },
      profileIdRef.current
    ).catch(() => {});
  }, [userIdRef, profileIdRef, speedRef, pitchRef, narrationVoiceRef, autoReadRef, typefaceRef, fontSizeRef, textSpacingRef, highlightStyleRef, highlightColorRef, backgroundTintRef, pageTurnRef, captionsRef, reducedMotionRef]);

  // Load this profile's saved preferences on mount (and whenever the profile
  // changes), falling back to each control's default when nothing is stored.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const pref = await loadReaderPreference(userId, profileId);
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
          // The stored rate maps onto one of the three paces, so the chosen
          // speed is restored on every visit and every page.
          const key = speedForRate(pref.rate);
          setSpeed(key);
          speedRef.current = key;
        }
        if (typeof pref.pitch === "number") { setPitch(pref.pitch); pitchRef.current = pref.pitch; }
        // `dyslexiaFont` is the older on/off switch; it maps onto the typeface
        // control so a record saved before this existed still reads correctly.
        const storedTypeface = pref.typeface || (pref.dyslexiaFont ? "dyslexia" : "default");
        setTypeface(storedTypeface);
        typefaceRef.current = storedTypeface;
        if (pref.fontSize) { setFontSize(pref.fontSize); fontSizeRef.current = pref.fontSize; }
        const storedSpacing = pref.textSpacing || (pref.lineSpacing === "relaxed" ? "wide" : "normal");
        setTextSpacing(storedSpacing);
        textSpacingRef.current = storedSpacing;
        if (pref.highlightStyle) { setHighlightStyle(pref.highlightStyle); highlightStyleRef.current = pref.highlightStyle; }
        if (pref.highlightColor) { setHighlightColor(pref.highlightColor); highlightColorRef.current = pref.highlightColor; }
        if (pref.backgroundTint) { setBackgroundTint(pref.backgroundTint); backgroundTintRef.current = pref.backgroundTint; }
        if (pref.pageTurn) { setPageTurn(pref.pageTurn); pageTurnRef.current = pref.pageTurn; }
        if (typeof pref.captions === "boolean") { setCaptions(pref.captions); captionsRef.current = pref.captions; }
        if (typeof pref.reducedMotion === "boolean") { setReducedMotionPref(pref.reducedMotion); reducedMotionRef.current = pref.reducedMotion; }
        if (pref.language && !hasLanguagePreference()) { setLanguage(pref.language); languageRef.current = pref.language; setLanguagePreference(pref.language); }
      }
      prefLoadedRef.current = true;
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, profileId]);

  // Apply the reduced-motion body class so existing reader HTML needs no
  // changes — the class controls animations via CSS.
  useEffect(() => {
    const body = document.body;
    body.classList.toggle("reader-reduced-motion", isReducedMotion(reducedMotionPref));
    return () => {
      body.classList.remove("reader-reduced-motion");
    };
  }, [reducedMotionPref]);

  const changeSpeed = useCallback((key) => {
    setSpeed(key);
    speedRef.current = key;
    persistPreference({ rate: speedRate(key) });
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
    if (newPrefs.typeface !== undefined) { setTypeface(newPrefs.typeface); typefaceRef.current = newPrefs.typeface; changed.typeface = newPrefs.typeface; }
    if (newPrefs.fontSize !== undefined) { setFontSize(newPrefs.fontSize); fontSizeRef.current = newPrefs.fontSize; changed.fontSize = newPrefs.fontSize; }
    if (newPrefs.textSpacing !== undefined) { setTextSpacing(newPrefs.textSpacing); textSpacingRef.current = newPrefs.textSpacing; changed.textSpacing = newPrefs.textSpacing; }
    if (newPrefs.highlightStyle !== undefined) { setHighlightStyle(newPrefs.highlightStyle); highlightStyleRef.current = newPrefs.highlightStyle; changed.highlightStyle = newPrefs.highlightStyle; }
    if (newPrefs.highlightColor !== undefined) { setHighlightColor(newPrefs.highlightColor); highlightColorRef.current = newPrefs.highlightColor; changed.highlightColor = newPrefs.highlightColor; }
    if (newPrefs.backgroundTint !== undefined) { setBackgroundTint(newPrefs.backgroundTint); backgroundTintRef.current = newPrefs.backgroundTint; changed.backgroundTint = newPrefs.backgroundTint; }
    if (newPrefs.pageTurn !== undefined) { setPageTurn(newPrefs.pageTurn); pageTurnRef.current = newPrefs.pageTurn; changed.pageTurn = newPrefs.pageTurn; }
    if (newPrefs.captions !== undefined) { setCaptions(newPrefs.captions); captionsRef.current = newPrefs.captions; changed.captions = newPrefs.captions; }
    if (newPrefs.reducedMotion !== undefined) { setReducedMotionPref(newPrefs.reducedMotion); reducedMotionRef.current = newPrefs.reducedMotion; changed.reducedMotion = newPrefs.reducedMotion; }
    if (newPrefs.language !== undefined && newPrefs.language !== languageRef.current) {
      setLanguage(newPrefs.language);
      languageRef.current = newPrefs.language;
      setLanguagePreference(newPrefs.language);
      changed.language = newPrefs.language;
    }
    if (Object.keys(changed).length > 0) persistPreference(changed);
    if (changed.voiceName) onRestartRef.current();
  }, [persistPreference, speedRef, pitchRef, narrationVoiceRef, autoReadRef, typefaceRef, fontSizeRef, textSpacingRef, highlightStyleRef, highlightColorRef, backgroundTintRef, pageTurnRef, captionsRef, reducedMotionRef, languageRef]);

  return {
    speed, speedRef,
    pitch, pitchRef,
    narrationVoice, narrationVoiceRef,
    autoRead, autoReadRef,
    typeface, fontSize, textSpacing,
    highlightStyle, highlightColor,
    backgroundTint,
    pageTurn, pageTurnRef,
    captions,
    reducedMotionPref,
    reducedMotionRef,
    language, languageRef,
    persistPreference,
    changeSpeed,
    toggleAuto,
    enableAutoRead,
    applySettings,
  };
}