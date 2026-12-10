import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Lock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageLoader from "@/components/layout/PageLoader";
import ListenStage from "@/components/listen/ListenStage";
import { applySeo } from "@/lib/seo";
import { promoPassToken } from "@/lib/promoPass";
import { buildPagesFromBookPages, buildPagesFromStory, isUrl } from "@/lib/readerPages";
import { readListenPrefs, saveListenPrefs } from "@/lib/listenPrefs";

// Listen mode for one book, at /listen/play/{slug}. The book's own page list is
// what plays, one page into the next, so nothing here invents audio: every page
// is narrated from the book's existing narration or its existing text.
export default function ListenPlayer() {
  const { slug } = useParams();
  const [state, setState] = useState({ status: "loading" });
  const [prefs, setPrefs] = useState(readListenPrefs);
  const queueMode = new URLSearchParams(window.location.search).get("queue") === "1";

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });

    (async () => {
      // A named address, then an id, so an old link still opens the book.
      let book = null;
      try {
        const page = await base44.entities.Book.filter({ slug }, { limit: 1 });
        const rows = Array.isArray(page) ? page : page?.items || [];
        book = rows[0] || null;
      } catch {
        book = null;
      }
      if (!book) book = await base44.entities.Book.get(slug).catch(() => null);
      if (cancelled) return;
      if (!book) {
        setState({ status: "missing" });
        return;
      }

      const access = await base44.functions
        .invoke("verifyBookAccess", { bookId: book.id, guestPassToken: promoPassToken() })
        .catch(() => null);
      if (cancelled) return;
      const accessData = (access && access.data) || {};
      const meta = accessData.book || book;
      if (!accessData.hasAccess) {
        setState({ status: "locked", book: meta });
        return;
      }

      const content = await base44.functions
        .invoke("getBookReaderContent", { bookId: book.id, guestPassToken: promoPassToken() })
        .catch(() => null);
      if (cancelled) return;
      const body = (content && content.data) || null;
      if (!body || !body.hasAccess) {
        setState({ status: "locked", book: meta });
        return;
      }

      const ready = { ...meta, ...(body.book || {}) };
      const cover = ready.coverImageUrl || meta.coverImageUrl || null;
      const language = String(ready.language || meta.language || "en").slice(0, 2);
      let pages = buildPagesFromBookPages(body.pages || [], cover, language);
      if (!pages.length) {
        // A book with no page records is read from its own story text, which the
        // record itself carries — the same text the reader falls back to.
        let html = String(book.storyText || ready.storyText || "");
        if (isUrl(html)) {
          html = await fetch(html).then((res) => res.text()).catch(() => "");
          if (cancelled) return;
        }
        pages = html ? buildPagesFromStory(html, cover) : [];
      }
      if (cancelled) return;
      setState({ status: "ready", book: ready, pages });
    })();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!state.book) return;
    applySeo({
      title: `${state.book.title} — Listen`,
      description: `Listen to ${state.book.title} page after page, with a sleep timer and a play-next queue.`,
      path: `/books/${state.book.slug || state.book.id}`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.book?.id]);

  const changeVoice = (voice) =>
    setPrefs((prev) => {
      const next = { ...prev, voice };
      saveListenPrefs(next);
      return next;
    });

  const changeSpeed = (speed) =>
    setPrefs((prev) => {
      const next = { ...prev, speed };
      saveListenPrefs(next);
      return next;
    });

  if (state.status === "loading") return <PageLoader />;

  if (state.status === "ready") {
    return (
      <ListenStage
        book={state.book}
        pages={state.pages}
        voice={prefs.voice}
        speed={prefs.speed}
        onVoice={changeVoice}
        onSpeed={changeSpeed}
        queueMode={queueMode}
      />
    );
  }

  const book = state.book;
  // The reader is where the free week and access codes are claimed, so a locked
  // book sends the listener there — the same door the reader's own lock uses.
  const unlockPath = book ? `/read-along/${book.id}` : "/listen";

  return (
    <div className="flex min-h-screen items-center justify-center bg-foreground px-5 py-16 text-background">
      <div className="w-full max-w-md text-center">
        <Lock className="mx-auto h-9 w-9 text-background/45" strokeWidth={1.6} />
        <h1 className="mt-4 font-display text-2xl font-extrabold">
          {state.status === "locked" ? `${book?.title || "This book"} is locked` : "We couldn't find that book"}
        </h1>
        <p className="mt-2 text-background/65">
          {state.status === "locked"
            ? "Listen free for 7 days — no account, no card. Open the reader to start the free week, or enter the code you were given."
            : "This listening link doesn't match a book in our library."}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {state.status === "locked" && (
            <Link
              to={unlockPath}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-accent px-5 font-bold text-accent-foreground transition-colors hover:bg-accent/90"
            >
              Listen free for 7 days
            </Link>
          )}
          <Link
            to="/listen"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-background/10 px-5 font-semibold text-background transition-colors hover:bg-background/20"
          >
            <ArrowLeft className="h-4 w-4" /> The Listen shelf
          </Link>
        </div>
      </div>
    </div>
  );
}