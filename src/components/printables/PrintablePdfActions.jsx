import React, { useEffect, useState } from "react";
import { Eye, Loader2, Printer } from "lucide-react";
import { publicFileUrl } from "@/lib/coverUrl";
import { renderColoringLineArt } from "@/lib/coloringLineArt";
import { printPdfPages } from "@/lib/printColoringPdf";
import { printableKind } from "@/lib/printableShelf";

// Print, and an on-screen look at the same PDF, beside Download.
// A parents-and-teachers guide prints every page from 1 through n so the
// opening pages are included. Other sheets keep the colouring-page rule.
export default function PrintablePdfActions({ printable }) {
  const url = publicFileUrl(String(printable?.downloadUrl || "").trim());
  const guide = printableKind(printable) === "guide";
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState(null);
  const [printError, setPrintError] = useState("");
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [image, setImage] = useState("");
  const [viewError, setViewError] = useState("");

  useEffect(() => {
    if (!open || !url) return undefined;
    let cancelled = false;
    setImage("");
    setViewError("");
    renderColoringLineArt(url, page, 1100)
      .then((art) => {
        if (cancelled) return;
        setImage(art.url);
        setCount(art.pageCount);
        if (art.pageNumber !== page) setPage(art.pageNumber);
      })
      .catch(() => {
        if (!cancelled) setViewError("This page could not be opened. Please try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [open, url, page]);

  if (!url) return null;

  const handlePrint = async () => {
    if (printing) return;
    setPrinting(true);
    setPrintError("");
    setProgress(null);
    try {
      await printPdfPages(url, {
        allPages: guide,
        onProgress: (current, total) => setProgress({ current, total }),
      });
    } catch {
      setPrintError("This file could not be printed. Please try again.");
    } finally {
      setPrinting(false);
      setProgress(null);
    }
  };

  const printLabel = printing
    ? progress
      ? `${progress.current}/${progress.total}`
      : "Preparing…"
    : "Print";

  return (
    <>
      <button
        type="button"
        onClick={handlePrint}
        disabled={printing}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-border bg-card text-foreground font-semibold hover:border-primary/40 disabled:opacity-60 transition-colors"
      >
        {printing ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Printer className="w-4 h-4" aria-hidden="true" />}
        {printLabel}
      </button>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-primary/30 text-primary font-semibold hover:bg-primary/10 transition-colors"
      >
        <Eye className="w-4 h-4" aria-hidden="true" /> {open ? "Hide preview" : "Open on screen"}
      </button>
      {printError && <p className="basis-full text-sm text-destructive">{printError}</p>}
      {open && (
        <div className="basis-full mt-2 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-semibold text-foreground">On-screen preview</p>
          {image ? (
            <img
              src={image}
              alt={`Page ${page} of ${printable.title}`}
              className="mt-3 max-h-[70vh] w-full rounded-xl border border-border bg-white object-contain"
            />
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{viewError || "Opening the page…"}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={page <= 1}
              className="rounded-xl border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-sm text-muted-foreground">
              Page {page}{count ? ` of ${count}` : ""}
            </span>
            <button
              type="button"
              onClick={() => setPage((value) => (count ? Math.min(count, value + 1) : value + 1))}
              disabled={count > 0 && page >= count}
              className="rounded-xl border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </>
  );
}
