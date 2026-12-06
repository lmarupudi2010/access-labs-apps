import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Pause, Play, Volume2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { VOICES, DEFAULT_VOICE, normalizeVoice } from "@/lib/voices";
import { SPEEDS, DEFAULT_SPEED, speedRate } from "@/lib/readerSpeeds";
import PlainTerm from "@/components/shared/PlainTerm";

// The one part of the read-along a visitor can try before signing up: the same
// twenty seconds of one free story, in each of the five narrator voices, at each
// of the three reading speeds. The recordings are stored (nothing is generated
// when someone presses play) and the pace is the reader's own rate applied to
// the recording, so what a visitor hears is what the reader really does.
export default function HearTheDifference() {
  const [samples, setSamples] = useState(null);
  const [voice, setVoice] = useState(DEFAULT_VOICE);
  const [speed, setSpeed] = useState(DEFAULT_SPEED);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    base44.entities.NarrationSample
      .list("sortOrder", 20)
      .then((page) => {
        if (cancelled) return;
        setSamples(Array.isArray(page) ? page : page?.items || []);
      })
      .catch(() => { if (!cancelled) setSamples([]); });
    return () => { cancelled = true; };
  }, []);

  const list = samples || [];
  const sample = list.find((row) => normalizeVoice(row.voice) === voice) || list[0] || null;
  const activeSpeed = SPEEDS.find((s) => s.key === speed) || SPEEDS[1];
  const activeVoice = VOICES.find((v) => v.key === (sample ? normalizeVoice(sample.voice) : voice));

  // Changing the voice swaps the recording; changing the pace re-times the same
  // recording. Either way playback carries on if it was already going.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speedRate(speed);
    if (playing) audio.play().catch(() => setPlaying(false));
  }, [speed, playing, sample?.audioUrl]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio || !ready) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    setFailed(false);
    audio.playbackRate = speedRate(speed);
    audio.play().then(() => setPlaying(true)).catch(() => setFailed(true));
  };

  // The player is always on the page: the Play button never disappears while the
  // recordings load, or before the first one has been made.
  const ready = Boolean(sample && sample.audioUrl);

  return (
    <section id="hear-the-difference" className="scroll-mt-24 border-y border-border bg-secondary/40">
      <div className="container-pad mx-auto max-w-pad py-10 md:py-16">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-12">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-primary">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Hear the difference
            </p>
            <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight text-foreground text-balance md:text-4xl">
              Twenty seconds, five voices, three speeds
            </h2>
            <p className="mt-2 text-muted-foreground">
              {sample ? (
                <>
                  A sample from{" "}
                  <Link
                    to={`/books/${sample.bookSlug || sample.bookId}`}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    {sample.bookTitle}
                  </Link>
                  , one of our free half stories.
                </>
              ) : (
                "A sample from one of our free half stories."
              )}{" "}
              Press play, then change the voice or the pace — exactly the controls your child gets.
              No sign-in needed.
            </p>
            <PlainTerm term="word-level narration" className="mt-2" />
          </div>

          <div className="rounded-3xl border border-border bg-card p-4 soft-shadow sm:p-5">
            <div className="flex items-center gap-3">
              {/* A labelled pill rather than a bare circle, so the play button is
                  unmistakable on a phone. */}
              <button
                type="button"
                onClick={toggle}
                disabled={!ready}
                aria-label={playing ? "Pause the sample" : "Play the sample"}
                className="inline-flex h-14 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                <span className="text-sm font-bold">{playing ? "Pause" : "Play"}</span>
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-foreground">
                  {activeVoice?.label || "Narrator"}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {activeSpeed.label} · {activeSpeed.sub}
                </p>
              </div>
            </div>

            <audio
              ref={audioRef}
              src={sample?.audioUrl || undefined}
              preload="none"
              onEnded={() => setPlaying(false)}
              onError={() => { setPlaying(false); setFailed(true); }}
            />

            <div className="mt-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Voice</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {VOICES.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setVoice(v.key)}
                    aria-pressed={voice === v.key}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      voice === v.key
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:border-primary/40"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Reading speed</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SPEEDS.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setSpeed(s.key)}
                    aria-pressed={speed === s.key}
                    title={s.sub}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      speed === s.key
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:border-primary/40"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {failed && (
              <p role="alert" className="mt-3 text-xs text-destructive">
                That sample didn&rsquo;t play. Please press play again.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}