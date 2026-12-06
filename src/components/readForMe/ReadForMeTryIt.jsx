import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Pause, Play } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { DEFAULT_VOICE, normalizeVoice, VOICES } from "@/lib/voices";
import { DEFAULT_SPEED, SPEEDS, speedRate } from "@/lib/readerSpeeds";

// A short line used only to show word-by-word highlighting. It is not the
// transcript of the stored voice clip.
const SAMPLE_LINE = "A voice reads each word while it lights up on the page.";
const WORDS = SAMPLE_LINE.split(/\s+/);
// How long one word stays lit at Normal. Slow and Fast use the reader's own rates.
const WORD_MS_AT_NORMAL = 320;
// The stored clips are about twenty seconds. A press plays only the opening.
const PREVIEW_SECONDS = 8;

function stopSpeech() {
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

export default function ReadForMeTryIt() {
  const [samples, setSamples] = useState(null);
  const [voice, setVoice] = useState(DEFAULT_VOICE);
  const [speed, setSpeed] = useState(DEFAULT_SPEED);
  const [playing, setPlaying] = useState(false);
  const [activeWord, setActiveWord] = useState(-1);
  const [failed, setFailed] = useState(false);
  const [deviceVoice, setDeviceVoice] = useState(false);
  const audioRef = useRef(null);
  const timerRef = useRef(null);
  const speakToken = useRef(0);

  useEffect(() => {
    let cancelled = false;
    base44.entities.NarrationSample
      .list("sortOrder", 20)
      .then((page) => {
        if (cancelled) return;
        setSamples(Array.isArray(page) ? page : page?.items || []);
      })
      .catch(() => {
        if (!cancelled) setSamples([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => () => {
    clearInterval(timerRef.current);
    audioRef.current?.pause();
    stopSpeech();
  }, []);

  const list = samples || [];
  const sample = list.find((row) => normalizeVoice(row.voice) === voice) || null;
  const loaded = samples !== null;
  const activeSpeed = SPEEDS.find((item) => item.key === speed) || SPEEDS[1];
  const activeVoice = VOICES.find((item) => item.key === voice);

  function clearHighlight() {
    clearInterval(timerRef.current);
    timerRef.current = null;
    setActiveWord(-1);
  }

  function startHighlight(rate) {
    clearInterval(timerRef.current);
    let index = 0;
    setActiveWord(0);
    const ms = Math.max(120, Math.round(WORD_MS_AT_NORMAL / rate));
    timerRef.current = setInterval(() => {
      index += 1;
      if (index >= WORDS.length) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        setActiveWord(-1);
        return;
      }
      setActiveWord(index);
    }, ms);
  }

  function stopPlayback() {
    speakToken.current += 1;
    clearHighlight();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
    stopSpeech();
    setPlaying(false);
    setDeviceVoice(false);
  }

  function speakLine(rate) {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      setFailed(true);
      setPlaying(false);
      return;
    }
    const token = speakToken.current + 1;
    speakToken.current = token;
    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(SAMPLE_LINE);
    utterance.rate = rate;
    utterance.onend = () => {
      if (speakToken.current === token) setPlaying(false);
    };
    utterance.onerror = () => {
      if (speakToken.current !== token) return;
      setPlaying(false);
      setFailed(true);
      clearHighlight();
    };
    setDeviceVoice(true);
    setFailed(false);
    setPlaying(true);
    startHighlight(rate);
    window.speechSynthesis.speak(utterance);
  }

  function playVoice(nextVoice, nextSpeed) {
    const row = list.find((item) => normalizeVoice(item.voice) === nextVoice);
    const rate = speedRate(nextSpeed);
    const audio = audioRef.current;
    setFailed(false);
    speakToken.current += 1;
    stopSpeech();
    setDeviceVoice(false);

    if (!row?.audioUrl || !audio) {
      speakLine(rate);
      return;
    }

    const nextSrc = row.audioUrl;
    if (audio.getAttribute("src") !== nextSrc) {
      audio.src = nextSrc;
    }
    audio.playbackRate = rate;
    audio.currentTime = 0;
    audio.play().then(() => {
      setPlaying(true);
      startHighlight(rate);
    }).catch(() => {
      setPlaying(false);
      setFailed(true);
      clearHighlight();
    });
  }

  function onVoice(nextVoice) {
    if (playing && voice === nextVoice) {
      stopPlayback();
      return;
    }
    setVoice(nextVoice);
    playVoice(nextVoice, speed);
  }

  function onSpeed(nextSpeed) {
    setSpeed(nextSpeed);
    const rate = speedRate(nextSpeed);
    const audio = audioRef.current;
    if (playing && audio && !deviceVoice && sample?.audioUrl) {
      audio.playbackRate = rate;
      startHighlight(rate);
      return;
    }
    playVoice(voice, nextSpeed);
  }

  function onToggle() {
    if (playing) {
      stopPlayback();
      return;
    }
    playVoice(voice, speed);
  }

  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-5" aria-label="Try Read for Me">
      <h2 className="font-display text-lg font-extrabold text-foreground">Try it</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Press a voice to hear a short sample. Press a speed to hear that voice faster or slower.
        The line below lights up one word at a time at the pace you picked.
      </p>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onToggle}
          disabled={!loaded}
          aria-label={playing ? "Pause the sample" : "Play the sample"}
          className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          <span className="text-sm font-bold">{playing ? "Pause" : "Play"}</span>
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-foreground">{activeVoice?.label || "Narrator"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {activeSpeed.label} · {activeSpeed.sub}
          </p>
        </div>
      </div>

      <audio
        ref={audioRef}
        preload="none"
        onTimeUpdate={(event) => {
          if (event.currentTarget.currentTime >= PREVIEW_SECONDS) {
            event.currentTarget.pause();
            setPlaying(false);
          }
        }}
        onEnded={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          setFailed(true);
          clearHighlight();
        }}
      />

      <div className="mt-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Voice</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {VOICES.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onVoice(item.key)}
              disabled={!loaded}
              aria-pressed={voice === item.key}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                voice === item.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:border-primary/40"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Reading speed</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SPEEDS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onSpeed(item.key)}
              disabled={!loaded}
              aria-pressed={speed === item.key}
              title={item.sub}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                speed === item.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:border-primary/40"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <p
        className="mt-4 font-display text-lg leading-relaxed text-foreground"
        aria-label={SAMPLE_LINE}
      >
        {WORDS.map((word, index) => (
          <span
            key={`${word}-${index}`}
            className={index === activeWord ? "rounded px-0.5 font-bold" : undefined}
            style={index === activeWord ? { background: "rgba(176, 138, 62, 0.26)" } : undefined}
            data-active={index === activeWord ? "1" : undefined}
          >
            {word}{" "}
          </span>
        ))}
      </p>

      {sample?.bookTitle && (
        <p className="mt-2 text-xs text-muted-foreground">
          Voice sample from{" "}
          <Link
            to={`/books/${sample.bookSlug || sample.bookId}`}
            className="font-semibold text-primary underline underline-offset-2"
          >
            {sample.bookTitle}
          </Link>
          .
        </p>
      )}

      {deviceVoice && (
        <p className="mt-2 text-xs text-muted-foreground">
          The narrator recordings are not available, so this line uses this device&apos;s voice.
        </p>
      )}

      {failed && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          That sample didn&apos;t play. Please press play again.
        </p>
      )}
    </section>
  );
}
