import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronRight, Headphones } from "lucide-react";
import { Image } from "@/components/ui/image";
import { useAuth } from "@/lib/AuthContext";
import { saveProgress } from "@/lib/readerProgress";
import { promoPassToken } from "@/lib/promoPass";
import useListenPlayback from "@/hooks/listen/useListenPlayback";
import ListenTransport from "@/components/listen/ListenTransport";
import ListenChoices from "@/components/listen/ListenChoices";
import ListenSleep from "@/components/listen/ListenSleep";
import { listenPath, readQueue, removeFromQueue } from "@/lib/listenQueue";

// The listening room for one book: its cover, the page scrubber, the transport,
// the app's voices and paces, a sleep timer, and the book that plays next.
// Narration runs continuously from one page into the next.
export default function ListenStage({ book, pages, voice, speed, onVoice, onSpeed, queueMode }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [volume, setVolume] = useState(1);
  const [upNext, setUpNext] = useState(null);
  const startedRef = useRef(false);

  useEffect(() => {
    setUpNext(readQueue().filter((item) => item.id !== book?.id)[0] || null);
  }, [book?.id]);

  // The end of the last page: the reading is finished, and a queue carries on
  // with its next book without anyone touching the screen.
  const handleFinish = useCallback(() => {
    if (!book?.id || !pages.length) return;
    saveProgress({
      bookId: book.id,
      bookSlug: book.slug,
      userId: user?.id,
      page: pages.length,
      highestPage: pages.length,
      total: pages.length,
      completed: true,
    }).catch(() => {});
    if (!queueMode) return;
    const rest = removeFromQueue(book.id);
    if (rest.length) navigate(listenPath(rest[0]), { replace: true });
  }, [book?.id, book?.slug, user?.id, pages.length, queueMode, navigate]);

  const playback = useListenPlayback({
    bookId: book?.id,
    pages,
    language: String(book?.language || "en").slice(0, 2),
    voice,
    speed,
    volume,
    guestPassToken: promoPassToken(),
    onFinish: handleFinish,
  });

  useEffect(() => {
    if (playback.playing) startedRef.current = true;
  }, [playback.playing]);

  // Where this listen got to, so Continue Reading opens the right page. Only
  // after playback really started: opening the room is not reading a page.
  useEffect(() => {
    if (!startedRef.current || !book?.id || !pages.length) return;
    saveProgress({
      bookId: book.id,
      bookSlug: book.slug,
      userId: user?.id,
      page: playback.index + 1,
      highestPage: playback.index + 1,
      total: pages.length,
      completed: false,
    }).catch(() => {});
  }, [playback.index, book?.id, book?.slug, pages.length, user?.id]);

  return (
    <div className="min-h-screen bg-foreground text-background">
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-5 pb-12 pt-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/listen"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-background/70 transition-colors hover:text-background"
          >
            <ArrowLeft className="h-4 w-4" /> Listen shelf
          </Link>
          <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-background/50">
            <Headphones className="h-4 w-4" /> Listen
          </span>
        </div>

        <div className="mt-6 flex flex-col items-center text-center">
          <div className="h-56 w-40 overflow-hidden rounded-xl border border-background/15 bg-background/10 shadow-xl sm:h-64 sm:w-44">
            <Image
              src={book?.coverImageUrl}
              alt={`Cover of ${book?.title || "the book"}`}
              fittingType="fit"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="mt-5 max-w-lg text-balance font-display text-2xl font-extrabold leading-snug sm:text-3xl">
            {book?.title}
          </h1>
          <p className="mt-1 text-sm text-background/60">
            {[book?.author, pages.length ? `${pages.length} pages` : ""].filter(Boolean).join(" · ")}
          </p>
        </div>

        <div className="mt-8 flex flex-col items-center">
          {pages.length === 0 ? (
            <p className="text-sm text-background/70">This book has no pages to play yet.</p>
          ) : (
            <ListenTransport
              index={playback.index}
              total={pages.length}
              playing={playback.playing}
              loading={playback.loading}
              onToggle={playback.toggle}
              onPrev={playback.prev}
              onNext={playback.next}
              onSeek={playback.goTo}
              sleepLeftMs={playback.remainingMs}
            />
          )}
          {playback.message ? (
            <p className="mt-3 text-sm font-semibold text-accent" role="status">
              {playback.message}
            </p>
          ) : null}
        </div>

        <div className="mt-8 space-y-5 border-t border-background/10 pt-6">
          <ListenChoices voice={voice} speed={speed} onVoice={onVoice} onSpeed={onSpeed} />
          <ListenSleep
            sleepMinutes={playback.sleepMinutes}
            remainingMs={playback.remainingMs}
            onSleep={playback.setSleep}
            volume={volume}
            onVolume={setVolume}
          />
        </div>

        {upNext ? (
          <Link
            to={listenPath(upNext)}
            className="mt-8 flex items-center justify-between gap-3 rounded-2xl border border-background/15 bg-background/5 p-3 transition-colors hover:bg-background/10"
          >
            <span className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-background/50">
                Plays next
              </span>
              <span className="mt-0.5 block truncate text-sm font-semibold text-background">
                {upNext.title}
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-background/60" />
          </Link>
        ) : (
          <Link
            to="/listen"
            className="mt-8 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-background/60 transition-colors hover:text-background"
          >
            More books to listen to <ChevronRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  );
}