import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

// Languages that read right to left, so the preview sets the page direction.
const RTL_LANGUAGES = ["ar", "he", "ur", "fa"];

// How the edited text will look to a reader: one book page at a time, on the
// reader's own paper and in its reading type, showing unsaved edits as typed.
export default function TranslationPreview({ open, onClose, title, language, languageLabel, pages }) {
  const [index, setIndex] = useState(0);
  const list = pages || [];
  const isRtl = RTL_LANGUAGES.includes(String(language || "").toLowerCase());

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      if (event.key === "ArrowRight") setIndex((i) => Math.min(list.length - 1, i + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, list.length]);

  const page = list[index];
  const text = (page?.translatedText || "").trim();

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-3xl gap-0 overflow-hidden p-0">
        <div className="reader-shell px-5 py-7 sm:px-9 sm:py-9">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pr-6">
            <DialogTitle className="reader-display text-xl font-semibold text-foreground">
              {title || "Untitled translation"}
            </DialogTitle>
            <p className="reader-meta text-muted-foreground">
              Preview · {languageLabel}
              {list.length > 0 ? ` · Page ${index + 1} of ${list.length}` : ""}
            </p>
          </div>

          <div
            dir={isRtl ? "rtl" : "ltr"}
            className="reader-paper reader-serif mt-5 flex min-h-[340px] items-center px-6 py-9 text-foreground sm:px-10 sm:py-12"
          >
            {text ? (
              <p className="w-full whitespace-pre-wrap text-xl leading-[1.65] md:text-2xl">{text}</p>
            ) : (
              <p className="w-full text-center text-base italic text-muted-foreground">
                This page has no translation yet.
              </p>
            )}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
            >
              <ChevronLeft className="mr-1 h-4 w-4" /> Previous
            </Button>
            {list.length > 1 && (
              <select
                value={index}
                onChange={(event) => setIndex(Number(event.target.value))}
                aria-label="Jump to page"
                className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm text-foreground"
              >
                {list.map((item, position) => (
                  <option key={item.pageNumber} value={position}>
                    Page {item.pageNumber}
                  </option>
                ))}
              </select>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIndex((i) => Math.min(list.length - 1, i + 1))}
              disabled={index >= list.length - 1}
            >
              Next <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            This is the book page as a reader will see it once the translation is published. Your unsaved edits are
            shown here.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}