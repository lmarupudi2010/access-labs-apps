import React, { useState } from "react";
import { Eye, Loader2, Printer } from "lucide-react";
import { fileForViewing } from "@/lib/protectedDownloads";
import { printPdfPages } from "@/lib/printColoringPdf";
import { printableKind } from "@/lib/printableShelf";
import PdfPageBatch from "@/components/printables/PdfPageBatch";

// Print, and an on-screen look at the same PDF, beside Download.
// A parents-and-teachers guide prints every page from 1 through n so the
// opening pages are included. Other sheets keep the colouring-page rule.
// The file is asked for on the first click: the whole PDF for a visitor the
// server allows, otherwise its sample pages.
export default function PrintablePdfActions({ printable }) {
  const guide = printableKind(printable) === "guide";
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState(null);
  const [printError, setPrintError] = useState("");
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [loadingFile, setLoadingFile] = useState(false);

  if (!printable?.id) return null;

  const ensureFile = async () => {
    if (file) return file;
    setLoadingFile(true);
    try {
      const result = await fileForViewing("printable", printable.id);
      if (result.url) setFile(result);
      return result.url ? result : null;
    } finally {
      setLoadingFile(false);
    }
  };

  const handleOpen = async () => {
    if (open) {
      setOpen(false);
      return;
    }
    setPrintError("");
    const result = await ensureFile();
    if (!result) {
      setPrintError("Sample pages aren't ready for this file yet.");
      return;
    }
    setOpen(true);
  };

  const handlePrint = async () => {
    if (printing) return;
    setPrinting(true);
    setPrintError("");
    setProgress(null);
    try {
      const result = await ensureFile();
      if (!result) {
        setPrintError("Sample pages aren't ready for this file yet.");
        return;
      }
      await printPdfPages(result.url, {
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
        onClick={handleOpen}
        disabled={loadingFile}
        aria-expanded={open}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-primary/30 text-primary font-semibold hover:bg-primary/10 transition-colors"
      >
        {loadingFile ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
        {open ? "Hide preview" : "Open on screen"}
      </button>
      {printError && <p className="basis-full text-sm text-destructive">{printError}</p>}
      {open && (
        <div className="basis-full mt-2 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-semibold text-foreground">
            {file?.isSample ? "Sample pages" : "On-screen preview"}
          </p>
          <div className="mt-3">
            <PdfPageBatch url={file?.url} title={printable.title} />
          </div>
        </div>
      )}
    </>
  );
}
