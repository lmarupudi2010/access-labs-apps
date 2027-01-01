import React, { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { logBookReadEvent } from "@/lib/bookReadEvents";

// Renders a self-contained per-story HTML reader in a sandboxed iframe.
// The embedded document owns its own pagination, progress bar, and TTS —
// the shell only provides an immersive full-viewport surface and a back
// control to the book detail. sandbox="allow-scripts" lets the document's
// JS run while keeping it in an opaque origin that cannot touch the parent.
export default function HtmlReader({ book, readerHtml, onExit }) {
  const { user } = useAuth();

  // Popularity signal for the flip reader: one "read_open" per book per
  // session. Signed-in readers only; a failed write never breaks the reader.
  useEffect(() => {
    logBookReadEvent({
      bookId: book?.id,
      userId: user?.id,
      eventType: "read_open",
      source: "flipReader",
    });
  }, [book?.id, user?.id]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit]);

  return (
    <div className="fixed inset-0 z-[60] bg-white flex flex-col">
      {/* Its own row, so the way out never covers the first page. */}
      <div className="shrink-0 border-b border-border px-3 py-2">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-border text-foreground font-semibold text-sm hover:bg-muted transition-colors"
          aria-label="Back to stories"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
      </div>
      <iframe
        title={`Read along: ${book?.title || ""}`}
        srcDoc={readerHtml}
        sandbox="allow-scripts"
        className="min-h-0 flex-1 w-full border-0 bg-white"
      />
    </div>
  );
}