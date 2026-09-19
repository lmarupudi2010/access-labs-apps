import React, { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Play, Pause, Square, BookOpen, Gauge, Lock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useAuth } from "@/lib/AuthContext";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";

const SPEEDS = [
  { key: "slow", label: "Slow", rate: 0.7 },
  { key: "normal", label: "Normal", rate: 1 },
  { key: "fast", label: "Fast", rate: 1.4 },
];

const isUrl = (s) => typeof s === "string" && /^https?:\/\//.test(s.trim());

export default function ReadAlong() {
  const { bookId } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const { isAuthenticated } = useAuth();
  const [book, setBook] = useState(null);
  // loading -> checking -> ready | locked | notfound | redirecting
  const [status, setStatus] = useState("loading");
  const [lockReason, setLockReason] = useState(null);
  const [content, setContent] = useState(null);
  const [storyHtml, setStoryHtml] = useState(null);
  const [storyLoading, setStoryLoading] = useState(false);
  const [speed, setSpeed] = useState("normal");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const storyRef = useRef(null);
  const chunksRef = useRef([]);
  const speedRef = useRef("normal");
  const currentIndexRef = useRef(-1);
  const stoppedRef = useRef(true);

  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  // 1. Fetch public book metadata; redirect to the external illustrated edition if present.
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    (async () => {
      try {
        const b = await base44.entities.Book.get(bookId);
        if (cancelled) return;
        if (!b || !b.isPublished) {
          setStatus("notfound");
          return;
        }
        setBook(b);
        if (hasText(b.readAlongUrl)) {
          window.location.href = b.readAlongUrl;
          setStatus("redirecting");
          return;
        }
        setStatus("checking");
      } catch {
        if (!cancelled) setStatus("notfound");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  // 2. Entitlement check + load protected content ONLY through the backend function.
  useEffect(() => {
    if (!book || hasText(book.readAlongUrl)) return;
    let cancelled = false;
    (async () => {
      const attempt = async () => {
        try {
          const r = await base44.functions.invoke("getBookReaderContent", { bookId });
          return { data: r.data, status: r.status };
        } catch (e) {
          return { data: e && e.response && e.response.data, status: (e && e.response && e.response.status) || 0 };
        }
      };
      let res = await attempt();
      // Retry once shortly after checkout — the webhook may still be processing.
      if ((!res.data || !res.data.hasAccess) && isAuthenticated && res.data && res.data.reason === "no_entitlement") {
        await new Promise((r) => setTimeout(r, 2000));
        if (cancelled) return;
        res = await attempt();
      }
      if (cancelled) return;
      if (res.data && res.data.hasAccess) {
        setContent(res.data);
        setStatus("ready");
      } else {
        setLockReason((res.data && res.data.reason) || "no_access");
        setStatus("locked");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [book, bookId, isAuthenticated]);

  // 3. Resolve story HTML from the protected content.
  useEffect(() => {
    if (!content) {
      setStoryHtml(null);
      return;
    }
    const st = (content.book && content.book.storyText) || "";
    if (!hasText(st)) {
      setStoryHtml("");
      return;
    }
    if (!isUrl(st)) {
      setStoryHtml(st);
      return;
    }
    let cancelled = false;
    setStoryLoading(true);
    (async () => {
      try {
        const res = await fetch(st);
        const html = await res.text();
        if (!cancelled) setStoryHtml(html);
      } catch {
        if (!cancelled) setStoryHtml("<p>This story could not be loaded.</p>");
      } finally {
        if (!cancelled) setStoryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [content]);

  // Collect speakable chunks once the story is in the DOM.
  useEffect(() => {
    if (!storyRef.current || !storyHtml) {
      chunksRef.current = [];
      return;
    }
    chunksRef.current = Array.from(storyRef.current.querySelectorAll("p, h2, h3, li"));
    chunksRef.current.forEach((n) => n.classList.remove("read-along-active"));
    setActiveIndex(-1);
    currentIndexRef.current = -1;
  }, [storyHtml]);

  // Stop any speech when leaving the page.
  useEffect(() => {
    return () => {
      if (ttsSupported) window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  const highlight = (index) => {
    chunksRef.current.forEach((n, i) => n.classList.toggle("read-along-active", i === index));
    setActiveIndex(index);
    currentIndexRef.current = index;
    const node = chunksRef.current[index];
    if (node && index >= 0) node.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const speakFrom = (index) => {
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const chunks = chunksRef.current;
    if (!chunks.length || index >= chunks.length) {
      highlight(-1);
      setIsPlaying(false);
      setIsPaused(false);
      return;
    }
    stoppedRef.current = false;
    highlight(index);
    const u = new SpeechSynthesisUtterance(chunks[index].textContent.trim());
    u.rate = SPEEDS.find((s) => s.key === speedRef.current)?.rate ?? 1;
    u.onend = () => {
      if (stoppedRef.current) return;
      const next = currentIndexRef.current + 1;
      if (next < chunksRef.current.length) {
        speakFrom(next);
      } else {
        highlight(-1);
        setIsPlaying(false);
        setIsPaused(false);
      }
    };
    u.onerror = () => {
      setIsPlaying(false);
      setIsPaused(false);
    };
    synth.speak(u);
  };

  const handlePlayPause = () => {
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;
    if (isPlaying) {
      synth.pause();
      setIsPlaying(false);
      setIsPaused(true);
      return;
    }
    if (isPaused) {
      synth.resume();
      setIsPaused(false);
      setIsPlaying(true);
      return;
    }
    setIsPlaying(true);
    setIsPaused(false);
    speakFrom(currentIndexRef.current >= 0 ? currentIndexRef.current : 0);
  };

  const handleStop = () => {
    if (!ttsSupported) return;
    stoppedRef.current = true;
    window.speechSynthesis.cancel();
    setIsPlaying(false);
    setIsPaused(false);
    highlight(-1);
  };

  const handleSpeed = (key) => {
    speedRef.current = key;
    setSpeed(key);
    if (isPlaying || isPaused) {
      setIsPaused(false);
      setIsPlaying(true);
      speakFrom(currentIndexRef.current >= 0 ? currentIndexRef.current : 0);
    }
  };

  if (settingLoading || status === "loading" || status === "checking" || status === "redirecting") return <PageLoader />;

  if (status === "locked") {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-muted text-muted-foreground mb-5">
            <Lock className="w-8 h-8" strokeWidth={1.5} />
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">This story is locked</h1>
          <p className="mt-2 text-muted-foreground">
            {lockReason === "auth_required"
              ? "Sign in to access your library."
              : "Buy this book or subscribe to unlock the read-along experience."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={book ? `/Catalog/Books/${book.id}` : "/Catalog/Books"}
              className="px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              {book ? "Unlock this book" : "Browse books"}
            </Link>
            {!isAuthenticated && (
              <Link
                to="/login"
                className="px-5 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-3xl py-8">
        <Link
          to={book ? `/Catalog/Books/${book.id}` : "/Catalog/Books"}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to book
        </Link>

        {status === "notfound" || !book ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Book not found</h1>
            <Link to="/Catalog/Books" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to books
            </Link>
          </div>
        ) : (
          <>
            <header className="flex items-center gap-4 mb-6">
              <div className="w-20 h-28 rounded-xl overflow-hidden bg-muted soft-shadow shrink-0">
                {book.coverImageUrl ? (
                  <Image src={book.coverImageUrl} alt={book.title} className="w-full h-full object-cover" fittingType="fill" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                    <BookOpen className="w-7 h-7" strokeWidth={1.5} />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                {hasText(book.category) && (
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary mb-1.5">
                    {book.category}
                  </span>
                )}
                <h1 className="text-2xl md:text-3xl font-extrabold text-foreground leading-tight">{book.title}</h1>
                {hasText(book.author) && <p className="text-sm text-muted-foreground mt-1">by {book.author}</p>}
              </div>
            </header>

            <div className="sticky top-16 md:top-20 z-40 mb-6 rounded-2xl glass border border-border soft-shadow p-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePlayPause}
                disabled={!ttsSupported || storyLoading}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                {isPlaying ? "Pause" : isPaused ? "Resume" : "Play"}
              </button>
              <button
                type="button"
                onClick={handleStop}
                disabled={!ttsSupported || (!isPlaying && !isPaused)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Square className="w-4 h-4" /> Stop
              </button>
              <div className="flex items-center gap-1.5 ml-auto">
                <Gauge className="w-4 h-4 text-muted-foreground" />
                <div className="flex rounded-lg bg-muted p-0.5">
                  {SPEEDS.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => handleSpeed(s.key)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                        speed === s.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {!ttsSupported && (
              <p className="text-sm text-muted-foreground mb-6">
                Audio read-aloud isn't supported in this browser, but you can read the story below.
              </p>
            )}

            {storyLoading ? (
              <p className="text-muted-foreground">Loading story…</p>
            ) : storyHtml ? (
              <div ref={storyRef} className="rich-body" dangerouslySetInnerHTML={{ __html: storyHtml }} />
            ) : (
              <p className="text-muted-foreground">The story for this book is not available yet.</p>
            )}
          </>
        )}
      </article>
    </PageShell>
  );
}