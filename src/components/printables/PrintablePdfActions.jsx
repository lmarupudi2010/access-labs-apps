import React, { useState } from "react";
import { Eye, Loader2, Printer } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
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
  // Why the file could not be shown, and what the visitor can do instead.
  const [blocked, setBlocked] = useState(null);
  const { isAuthenticated } = useAuth();

  if (!printable?.id) return null;

  const ensureFile = async () => {
    if (file) return file;
    setLoadingFile(true);
    try {
      const result = await fileForViewing("printable", printable.id);
      if (result.url) {
        setFile(result);
        setBlocked(null);
      }
      return result;
    } finally {
      setLoadingFile(false);
    }
  };

  const blockedFor = (result) => ({
    reason: result?.reason || "unavailable",
    images: result?.answer?.preview?.images || [],
  });

  const handleOpen = async () => {
    if (open) {
      setOpen(false);
      return;
    }
    setPrintError("");
    const result = await ensureFile();
    if (!result?.url) {
      setBlocked(blockedFor(result));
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
      if (!result?.url) {
        setBlocked(blockedFor(result));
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
      {blocked && (
        <div className="basis-full mt-2 rounded-xl border border-border bg-muted/40 px-4 py-3 text-left">
          <p className="text-sm text-foreground/80">
            {blocked.reason === "auth_required"
              ? "This sheet has no sample pages to open. Sign in or create a free account to open and print the full sheet."
              : "Sample pages aren't ready for this file yet."}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => base44.auth.redirectToLogin(window.location.href)}
                className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Sign in or create a free account
              </button>
            )}
            {blocked.images.length > 0 && (
              <a
                href={blocked.images[0]}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded-full border border-primary/30 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
              >
                Open the preview picture
              </a>
            )}
          </div>
        </div>
      )}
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