import React from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Pause, Play } from "lucide-react";
import { Image } from "@/components/ui/image";

// The projector stage: illustration and story side by side, body text never
// below 28px, one page at a time. Arrow keys are wired by the page around it.
function plainText(value) {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function ClassroomStage({
  title,
  page,
  pageNumber,
  pageCount,
  onPrev,
  onNext,
  isFullscreen,
  onToggleFullscreen,
  pacing = true,
  onTogglePacing,
}) {
  const atStart = pageNumber <= 1;
  const atEnd = pageNumber >= pageCount;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-8">
        <p className="font-heading text-lg font-bold text-foreground sm:text-xl">{title}</p>
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-muted-foreground">
            Page {pageNumber} of {pageCount}
          </span>
          {onTogglePacing && (
            <button
              type="button"
              onClick={onTogglePacing}
              aria-pressed={pacing}
              title={
                pacing
                  ? "Read by Myself pacing is on: the page turns when its narration would finish."
                  : "Read by Myself pacing is off: turn the pages yourself."
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-bold text-foreground hover:bg-muted"
            >
              {pacing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              Auto turn {pacing ? "on" : "off"}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-bold text-foreground hover:bg-muted"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            {isFullscreen ? "Exit full screen" : "Full screen"}
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center px-4 py-6 sm:px-8">
        <div className="grid w-full gap-6 md:grid-cols-2 md:items-center md:gap-10">
          <div className="relative w-full overflow-hidden rounded-2xl border border-border bg-muted">
            {page?.illustrationUrl ? (
              <Image
                src={page.illustrationUrl}
                alt={
                  page?.pageNumber
                    ? `Illustration for page ${page.pageNumber}${page.bookTitle ? ` of ${page.bookTitle}` : ""}`
                    : "Page illustration"
                }
                fittingType="fit"
                className="max-h-[46vh] w-full object-contain md:max-h-[68vh]"
              />
            ) : (
              <div className="flex h-48 w-full items-center justify-center text-sm text-muted-foreground">
                No illustration on this page
              </div>
            )}
          </div>
          <p className="text-[28px] font-semibold leading-[1.45] text-foreground md:text-[34px] md:leading-[1.4]">
            {plainText(page?.pageText)}
          </p>
        </div>
      </main>

      <footer className="flex items-center justify-between gap-4 border-t border-border px-4 py-4 sm:px-8">
        <button
          type="button"
          onClick={onPrev}
          disabled={atStart}
          className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-4 text-base font-bold text-primary-foreground disabled:opacity-40"
        >
          <ChevronLeft className="w-6 h-6" /> Previous
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={atEnd}
          className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-4 text-base font-bold text-primary-foreground disabled:opacity-40"
        >
          Next <ChevronRight className="w-6 h-6" />
        </button>
      </footer>
    </div>
  );
}