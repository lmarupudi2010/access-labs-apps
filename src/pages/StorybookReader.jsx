import React, { useEffect, useRef, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  X,
  BookOpen,
  Sparkles,
  Moon,
  Gauge,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { getProgress, saveProgress } from "@/lib/readerProgress";
import { computeSentenceTimings } from "@/lib/storybookReader";
import { SPEEDS as READER_SPEEDS, speedRate } from "@/lib/readerSpeeds";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";
import ActivityScreen from "@/components/storybook/ActivityScreen";
import { authorCreditName } from "@/lib/authors";

// Full-screen, mobile-first read-along for an imported storybook. Each page
// shows the illustration + story text, with the built-in warm narrator. Since
// GenerateSpeech has no timing data, sentence highlighting is estimated from
// the narration duration and distributed by character count. Includes:
//   - play/pause, prev/next, replay, adjustable narration speed
//   - a sleep timer (off / 5 / 10 / 15 min / end of story)
//   - resume from the last page read (ReadingProgress, scoped to the user)
//   - durable narration cache (page.narrationUrl persisted after first play)
//   - AI-generated end-of-book activities on completion

// One shared set of paces for every player in the app (Slow 0.60 / Normal 1.00
// / Fast 1.35), so no player drifts onto its own near-identical values.
const SPEEDS = READER_SPEEDS;

const SLEEP_OPTIONS = [
  { key: "off", label: "Sleep timer", mins: 0 },
  { key: "5", label: "5 min", mins: 5 },
  { key: "10", label: "10 min", mins: 10 },
  { key: "15", label: "15 min", mins: 15 },
  { key: "end", label: "End of story", mins: 0, endOfStory: true },
];

export default function StorybookReader() {
  const { id } = useParams();
  const { user } = useAuth();
  const [book, setBook] = useState(null);
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageIndex, setPageIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState("normal");
  const [activeSentence, setActiveSentence] = useState(-1);
  const [completed, setCompleted] = useState(false);
  const [narrationLoading, setNarrationLoading] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const [sleepKey, setSleepKey] = useState("off");
  const [sleepRemaining, setSleepRemaining] = useState(null);

  const audioRef = useRef(null);
  const pageIndexRef = useRef(0);
  const pagesRef = useRef([]);
  const userIdRef = useRef(user?.id);
  const speedRef = useRef("normal");
  const stoppedRef = useRef(true);
  const activeSentenceRef = useRef(-1);
  const narrationUrlRef = useRef({});
  const narrationDurRef = useRef({});
  const fetchIdRef = useRef(0);
  const sleepTimerRef = useRef(null);
  const endOfStorySleepRef = useRef(false);

  // Load book + pages; resume from saved progress.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const b = await base44.entities.Storybook.get(id);
        if (cancelled) return;
        setBook(b);
        const ps = await base44.entities.StorybookPage.filter({ storybookId: id });
        if (cancelled) return;
        const sorted = (ps || []).sort((a, b) => a.pageNumber - b.pageNumber);
        pagesRef.current = sorted;
        setPages(sorted);
        const urlMap = {};
        const durMap = {};
        for (const p of sorted) {
          if (p.narrationUrl) {
            urlMap[p.pageNumber] = p.narrationUrl;
            durMap[p.pageNumber] = p.durationMs || 0;
          }
        }
        narrationUrlRef.current = urlMap;
        narrationDurRef.current = durMap;
        if (user?.id && sorted.length) {
          const prog = await getProgress(id);
          if (cancelled) return;
          if (prog && (prog.currentPage || prog.highestPage)) {
            const start = Math.max(
              0,
              Math.min((prog.currentPage || prog.highestPage) - 1, sorted.length - 1)
            );
            setPageIndex(start);
            pageIndexRef.current = start;
          }
        }
      } catch {
        /* not found / no access */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      stopAll();
      clearSleep();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    userIdRef.current = user?.id;
  }, [user?.id]);

  useEffect(() => {
    speedRef.current = speed;
    if (audioRef.current) {
      audioRef.current.playbackRate = speedRate(speed);
      // Pitch stays put: a faster pace must not turn the narrator shrill.
      audioRef.current.preservesPitch = true;
      audioRef.current.mozPreservesPitch = true;
      audioRef.current.webkitPreservesPitch = true;
    }
  }, [speed]);

  const stopAll = useCallback(() => {
    stoppedRef.current = true;
    fetchIdRef.current += 1;
    setNarrationLoading(false);
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {}
    }
    setActiveSentence(-1);
    activeSentenceRef.current = -1;
    setIsPlaying(false);
    setIsPaused(false);
  }, []);

  const clearSleep = useCallback(() => {
    if (sleepTimerRef.current) {
      clearInterval(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
    setSleepRemaining(null);
  }, []);

  const startSleep = useCallback(
    (key) => {
      clearSleep();
      setSleepKey(key);
      const opt = SLEEP_OPTIONS.find((o) => o.key === key);
      if (!opt) return;
      if (opt.endOfStory) {
        endOfStorySleepRef.current = true;
        return;
      }
      endOfStorySleepRef.current = false;
      if (opt.mins > 0) {
        const end = Date.now() + opt.mins * 60000;
        setSleepRemaining(opt.mins * 60000);
        sleepTimerRef.current = setInterval(() => {
          const rem = end - Date.now();
          if (rem <= 0) {
            clearSleep();
            stopAll();
          } else {
            setSleepRemaining(rem);
          }
        }, 1000);
      }
    },
    [clearSleep, stopAll]
  );

  const fetchNarration = useCallback(
    async (page) => {
      const text = (page.pageText || "").trim();
      if (!text) return null;
      if (narrationUrlRef.current[page.pageNumber]) {
        return narrationUrlRef.current[page.pageNumber];
      }
      const fetchId = ++fetchIdRef.current;
      setNarrationLoading(true);
      try {
        const res = await base44.functions.invoke("generateStorybookNarration", {
          storybookId: id,
          pageNumber: page.pageNumber,
        });
        if (fetchId !== fetchIdRef.current) return null;
        const d = res?.data || res;
        const url = d?.audioUrl || null;
        if (url) {
          narrationUrlRef.current[page.pageNumber] = url;
          narrationDurRef.current[page.pageNumber] = d?.durationMs || 0;
        }
        return url;
      } catch {
        return null;
      } finally {
        if (fetchId === fetchIdRef.current) setNarrationLoading(false);
      }
    },
    [id]
  );

  const playPage = useCallback(
    (pageIdx) => {
      const page = pagesRef.current[pageIdx];
      if (!page) return;
      stopAll();
      setAudioFailed(false);
      stoppedRef.current = false;
      setIsPlaying(true);
      setIsPaused(false);

      const startAudio = (url) => {
        const audio = audioRef.current;
        if (!audio || !url) {
          setAudioFailed(true);
          setIsPlaying(false);
          return;
        }
        audio.src = url;
        audio.playbackRate = speedRate(speedRef.current);
        audio.preservesPitch = true;
        audio.mozPreservesPitch = true;
        audio.webkitPreservesPitch = true;
        audio.currentTime = 0;
        audio.play().catch(() => {
          setAudioFailed(true);
          setIsPlaying(false);
        });
      };

      const url = narrationUrlRef.current[page.pageNumber];
      if (url) {
        startAudio(url);
        return;
      }
      fetchNarration(page).then((u) => {
        if (stoppedRef.current) return;
        startAudio(u);
      });
    },
    [stopAll, fetchNarration]
  );

  const goToPage = useCallback(
    (next, { keepPlaying = false } = {}) => {
      stopAll();
      const clamped = Math.max(0, Math.min(next, pagesRef.current.length - 1));
      pageIndexRef.current = clamped;
      setPageIndex(clamped);
      setActiveSentence(-1);
      activeSentenceRef.current = -1;
      setAudioFailed(false);
      if (userIdRef.current && pagesRef.current.length) {
        saveProgress({
          bookId: id,
          userId: userIdRef.current,
          page: clamped + 1,
          highestPage: clamped + 1,
          total: pagesRef.current.length,
          completed: false,
        }).catch(() => {});
      }
      if (keepPlaying) setTimeout(() => playPage(clamped), 60);
    },
    [stopAll, playPage, id]
  );

  const completeBook = useCallback(() => {
    stopAll();
    setCompleted(true);
    if (userIdRef.current && pagesRef.current.length) {
      saveProgress({
        bookId: id,
        userId: userIdRef.current,
        page: pagesRef.current.length,
        highestPage: pagesRef.current.length,
        total: pagesRef.current.length,
        completed: true,
      }).catch(() => {});
    }
  }, [stopAll, id]);

  const advance = useCallback(() => {
    const next = pageIndexRef.current + 1;
    if (next >= pagesRef.current.length) {
      completeBook();
      return;
    }
    goToPage(next, { keepPlaying: true });
  }, [goToPage, completeBook]);

  const onAudioTime = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const t = audio.currentTime * 1000;
    const page = pagesRef.current[pageIndexRef.current];
    if (!page) return;
    const dur =
      narrationDurRef.current[page.pageNumber] ||
      page.durationMs ||
      Math.max(2000, (page.pageText || "").length * (1000 / 15));
    const timings = computeSentenceTimings(page.pageText, dur);
    let si = -1;
    for (let i = 0; i < timings.length; i++) {
      if (t >= timings[i].start && t < timings[i].end) {
        si = i;
        break;
      }
      if (t >= timings[i].end) si = i;
    }
    if (si !== activeSentenceRef.current) {
      setActiveSentence(si);
      activeSentenceRef.current = si;
    }
  };

  const onAudioEnded = () => {
    setActiveSentence(-1);
    activeSentenceRef.current = -1;
    setIsPlaying(false);
    if (endOfStorySleepRef.current && pageIndexRef.current >= pagesRef.current.length - 1) {
      clearSleep();
      return;
    }
    advance();
  };

  const onAudioError = () => {
    setAudioFailed(true);
    setIsPlaying(false);
  };

  const handlePlayPause = () => {
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      setIsPaused(true);
      return;
    }
    if (isPaused) {
      audioRef.current?.play().catch(() => {});
      setIsPaused(false);
      setIsPlaying(true);
      return;
    }
    playPage(pageIndexRef.current);
  };

  const handleNext = () => {
    if (pageIndex + 1 >= pages.length) {
      completeBook();
      return;
    }
    goToPage(pageIndex + 1, { keepPlaying: isPlaying });
  };

  const handlePrev = () => {
    if (pageIndex <= 0) return;
    goToPage(pageIndex - 1, { keepPlaying: isPlaying });
  };

  const handleReplay = () => playPage(pageIndexRef.current);

  const readAgain = () => {
    setCompleted(false);
    goToPage(0, { keepPlaying: false });
  };

  if (loading) return <PageLoader />;

  if (!book || !pages.length) {
    return (
      <PageShell setting={null}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">Storybook not found</h1>
          <p className="mt-2 text-muted-foreground">
            This storybook isn’t available. It may have been removed.
          </p>
          <Link
            to="/storybooks"
            className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to storybooks
          </Link>
        </div>
      </PageShell>
    );
  }

  const page = pages[pageIndex];
  const totalPages = pages.length;
  const progressPct = Math.round(((pageIndex + 1) / totalPages) * 100);
  const dur =
    narrationDurRef.current[page.pageNumber] ||
    page.durationMs ||
    Math.max(2000, (page.pageText || "").length * (1000 / 15));
  const timings = computeSentenceTimings(page.pageText, dur);
  const rendered = timings.map((seg, si) => (
    <span
      key={si}
      className="rs-sentence"
      data-si={si}
      data-active={si === activeSentence ? "1" : undefined}
    >
      {seg.text}{" "}
    </span>
  ));

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <audio
        ref={audioRef}
        onTimeUpdate={onAudioTime}
        onEnded={onAudioEnded}
        onError={onAudioError}
        preload="auto"
        className="hidden"
      />

      <header className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
        <div className="container-pad mx-auto max-w-4xl flex items-center gap-3 py-3">
          <Link
            to="/storybooks"
            aria-label="Exit reader"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-5 h-5" /> Exit
          </Link>
          <div className="min-w-0 flex-1 text-center px-2">
            <h1 className="font-extrabold text-foreground truncate text-base md:text-lg">
              {book.title}
            </h1>
            {authorCreditName(book.author) && (
              <p className="text-xs text-muted-foreground truncate">by {authorCreditName(book.author)}</p>
            )}
          </div>
          <div className="w-16 text-right text-xs font-semibold text-muted-foreground tabular-nums">
            {pageIndex + 1} / {totalPages}
          </div>
        </div>
        <div className="h-1 w-full bg-muted">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="container-pad mx-auto max-w-4xl py-6">
          {completed ? (
            <ActivityScreen book={book} onReadAgain={readAgain} />
          ) : (
            <div key={pageIndex} className="rs-page-enter grid md:grid-cols-2 gap-6 md:gap-10 items-start">
              <div className="rounded-2xl overflow-hidden bg-muted soft-shadow aspect-[4/3] flex items-center justify-center">
                {page.illustrationUrl ? (
                  <Image
                    src={page.illustrationUrl}
                    alt={`${book.title} — page ${pageIndex + 1}`}
                    className="w-full h-full"
                    fittingType="fit"
                  />
                ) : (
                  <BookOpen className="w-16 h-16 text-muted-foreground/30" strokeWidth={1.5} />
                )}
              </div>
              <div className="rs-text text-xl md:text-2xl leading-relaxed text-foreground">
                {rendered.length ? (
                  rendered
                ) : (
                  <div className="flex items-center justify-center py-10 text-muted-foreground/40">
                    <Sparkles className="w-6 h-6" />
                  </div>
                )}
                {audioFailed && (
                  <p className="mt-4 text-sm text-muted-foreground">
                    Audio for this page isn’t available right now, but you can still read along.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {!completed && (
        <footer className="sticky bottom-0 z-30 bg-background/95 backdrop-blur border-t border-border">
          <div className="container-pad mx-auto max-w-4xl py-3 flex flex-wrap items-center justify-center gap-2 md:gap-3">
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
              onClick={handlePlayPause}
              aria-label={isPlaying ? "Pause narration" : "Play narration"}
              className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={pageIndex + 1 >= totalPages ? "Finish book" : "Next page"}
              className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay this page"
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-muted-foreground" />
              <select
                value={speed}
                onChange={(e) => setSpeed(e.target.value)}
                aria-label="Narration speed"
                className="h-9 rounded-lg bg-muted px-2 text-sm font-semibold text-foreground border-0 focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {SPEEDS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <Moon className="w-4 h-4 text-muted-foreground" />
              <select
                value={sleepKey}
                onChange={(e) => startSleep(e.target.value)}
                aria-label="Sleep timer"
                className="h-9 rounded-lg bg-muted px-2 text-sm font-semibold text-foreground border-0 focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {SLEEP_OPTIONS.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
              {sleepRemaining != null && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {Math.ceil(sleepRemaining / 60000)}m
                </span>
              )}
            </div>

            {narrationLoading && (
              <span className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            )}
          </div>
        </footer>
      )}
    </div>
  );
}