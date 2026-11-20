import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import ClassroomStage from "@/components/classroom/ClassroomStage";
import TeacherMaterialsPanel from "@/components/classroom/TeacherMaterialsPanel";
import useSelfPace from "@/hooks/useSelfPace";

// Projector-friendly read-along at /classroom/{bookId}: no site navigation, one
// page at a time, arrow keys and large buttons. Access is the reader's own
// server-side access check, so nothing new is unlocked here.
export default function ClassroomMode() {
  const { bookId } = useParams();
  const [book, setBook] = useState(null);
  const [pages, setPages] = useState([]);
  const [index, setIndex] = useState(0);
  const [state, setState] = useState("loading");
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Read by Myself pacing: on by default on the projector, so a class reading
  // aloud moves on by itself.
  const [pacing, setPacing] = useState(true);
  const stageRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setState("loading");
      const found = await base44.entities.Book.get(bookId).catch(() => null);
      if (cancelled) return;
      if (!found || !found.isPublished) {
        setState("notfound");
        return;
      }
      setBook(found);
      try {
        const res = await base44.functions.invoke("getBookReaderContent", { bookId });
        if (cancelled) return;
        const list = (res.data.pages || []).filter((p) => Number(p.pageNumber) > 0);
        setPages(list);
        setState(list.length > 0 ? "ready" : "empty");
      } catch (err) {
        if (cancelled) return;
        setState(err?.response?.status === 403 ? "locked" : "error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "ArrowRight") {
        setIndex((i) => Math.min(i + 1, Math.max(pages.length - 1, 0)));
      } else if (event.key === "ArrowLeft") {
        setIndex((i) => Math.max(i - 1, 0));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pages.length]);

  // The same pacing rule the reader uses in Read by Myself: the page stays up
  // for exactly as long as its own narration runs, then the next one comes up,
  // so the text a class reads stays in step with the recorded reading pace.
  useSelfPace({
    page: pages[index],
    active: pacing && index < pages.length - 1,
    onTurn: () => setIndex((i) => Math.min(i + 1, Math.max(pages.length - 1, 0))),
  });

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (stageRef.current?.requestFullscreen) {
      stageRef.current.requestFullscreen().catch(() => {});
    }
  };

  const notice = (message, action) => (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-md text-center">
        <p className="text-base font-semibold text-foreground">{message}</p>
        {action}
      </div>
    </div>
  );

  if (state === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
      </div>
    );
  }

  if (state === "notfound") {
    return notice(
      "That book is not available.",
      <Link to="/books" className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary">
        <ArrowLeft className="w-4 h-4" /> Back to the library
      </Link>
    );
  }

  if (state === "locked" || state === "error") {
    return notice(
      "This title needs read-along access before it can be shown on the projector.",
      <Link to={`/read-along/${bookId}`} className="mt-4 inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">
        Open Read Along
      </Link>
    );
  }

  if (state === "empty") {
    return notice(
      "This title has no page content yet, so there is nothing to display.",
      <Link to={`/books/${book?.slug || bookId}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary">
        <ArrowLeft className="w-4 h-4" /> Back to the book
      </Link>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div ref={stageRef}>
        <ClassroomStage
          title={book?.title || "Classroom mode"}
          page={pages[index]}
          pageNumber={index + 1}
          pageCount={pages.length}
          onPrev={() => setIndex((i) => Math.max(i - 1, 0))}
          onNext={() => setIndex((i) => Math.min(i + 1, pages.length - 1))}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          pacing={pacing}
          onTogglePacing={() => setPacing((on) => !on)}
        />
      </div>

      <div className="container-pad mx-auto max-w-pad py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to={`/books/${book?.slug || bookId}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline">
            <ArrowLeft className="w-4 h-4" /> Back to the book
          </Link>
          <Link to="/teacher" className="text-sm font-bold text-muted-foreground hover:text-foreground">
            Teacher dashboard
          </Link>
        </div>
        <div className="mt-4">
          <TeacherMaterialsPanel bookId={bookId} />
        </div>
      </div>
    </div>
  );
}