import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Eye, Loader2, Lock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { lockedMessageFor, requestDownload, sampleBlobUrl } from "@/lib/protectedDownloads";
import PdfPageBatch from "@/components/printables/PdfPageBatch";

const BUTTON =
  "inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors";

// A request that never settles would leave the button on "Checking…" for good,
// so each ask is given a fixed time to answer before the control settles itself.
const REQUEST_TIMEOUT_MS = 30000;

function withTimeout(promise, ms = REQUEST_TIMEOUT_MS) {
  let timer;
  const guard = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, guard]).finally(() => clearTimeout(timer));
}

// A click on a real link starts the file where a window.open after an await is
// swallowed by the pop-up blocker, so the download always begins.
function startDownload(url, filename = "") {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// The one download control for a Printable, a DigitalProduct or a Book's PDF.
// It asks the server first; the server hands over the file only for one of the
// free read-along books, a purchase, a plan that includes the item, or an
// admin. Anyone else sees why, the preview pictures, and the sample pages.
export default function ProtectedDownloadButton({
  kind,
  id,
  title = "",
  label = "Download",
  className = BUTTON,
  icon = /** @type {React.ReactNode} */ (<Download className="w-4 h-4" aria-hidden="true" />),
  onAllowed = null,
  onRefused = null,
  openFile = true,
  // True for a free try-it sheet on the Free Samples shelf: it opens for a
  // visitor with no account as its first page or two.
  freeSample = false,
}) {
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState(null);
  const [note, setNote] = useState("");
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleNote, setSampleNote] = useState("");
  // The sample pages, shown on the page itself: a new tab opened after the
  // server answers is often blocked on a phone.
  const [sample, setSample] = useState(null);

  const handleClick = async () => {
    if (busy || !id) return;
    setBusy(true);
    setRefused(null);
    setSampleNote("");
    setSample(null);
    setNote("");
    try {
      const answer = await withTimeout(requestDownload(kind, id));
      const reason = answer?.reason || "";
      if (answer?.allowed && answer.url) {
        // The file starts at once, and the button is released in the finally.
        if (openFile) startDownload(answer.url);
        onAllowed?.(answer.url, answer);
        return;
      }
      if (reason === "free_sample" || (freeSample && reason === "auth_required")) {
        // A free try-it file on the Free Samples shelf opens for everyone: the
        // server sends its first page or two, never the whole pack, so a family
        // can print a sample with no account. Only the sample is ever asked for,
        // so a paid sheet cannot come through this way.
        const withSample = answer.sample ? answer : await requestDownload(kind, id, { sample: true });
        const url = sampleBlobUrl(withSample?.sample);
        if (!url) {
          setNote("This free sample isn't ready to open just now. Please try again in a moment.");
          return;
        }
        const name = String(title || "free-sample")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        startDownload(url, `${name || "free-sample"}-sample.pdf`);
        const pages = Number(withSample.sample?.pages || 0);
        setNote(
          pages
            ? `Free sample: the first ${pages} page${pages === 1 ? "" : "s"}. Open the file and print it.`
            : "Free sample. Open the file and print it."
        );
        return;
      }
      if (reason === "auth_required") {
        // A guest gets the sentence asked for, and the panel below it keeps the
        // sign-in button and the sample pages one tap away.
        setNote("Sign in to download");
        setRefused(answer);
        onRefused?.(answer);
        return;
      }
      if (reason === "not_found" || reason === "no_file" || !answer?.url) {
        setNote("This file isn't ready yet");
        return;
      }
      // rate_limited keeps its own "Too many downloads" text in the panel.
      setRefused(answer);
      onRefused?.(answer);
    } catch {
      setNote("We couldn't prepare that file. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const openSample = async () => {
    if (sampleBusy) return;
    setSampleBusy(true);
    setSampleNote("");
    try {
      const answer = await requestDownload(kind, id, { sample: true });
      if (answer.allowed) {
        startDownload(answer.url);
        return;
      }
      const url = sampleBlobUrl(answer.sample);
      if (url) {
        setSample({ url, pages: answer.sample?.pages || 0 });
        return;
      }
      setSampleNote(
        answer.reason === "rate_limited"
          ? "Too many downloads from here just now. Please try again in a little while."
          : answer.reason === "auth_required"
            ? "This sheet has no sample pages to open. Sign in to open and print the full sheet."
            : "Sample pages aren't ready for this file yet."
      );
    } finally {
      setSampleBusy(false);
    }
  };

  const message = refused ? lockedMessageFor(refused.reason, kind) : null;
  const images = refused?.preview?.images || [];
  const canSample = refused && !["rate_limited", "no_file", "not_found"].includes(refused.reason);

  return (
    <>
      <button type="button" onClick={handleClick} disabled={busy} className={className} data-testid="protected-download">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : icon}
        {busy ? "Checking…" : label}
      </button>
      {note && <p className="basis-full mt-1 text-xs text-muted-foreground">{note}</p>}
      {message && (
        <div
          role="status"
          data-testid="protected-download-locked"
          className="basis-full mt-2 rounded-xl border border-border bg-muted/40 px-4 py-3 text-left"
        >
          <p className="flex items-start gap-2 text-sm text-foreground/80">
            <Lock className="w-4 h-4 mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <span>{message.text}</span>
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {message.action?.login && (
              <button
                type="button"
                onClick={() => base44.auth.redirectToLogin(window.location.href)}
                className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {message.action.label}
              </button>
            )}
            {message.action?.to && (
              <Link
                to={message.action.to}
                className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {message.action.label}
              </Link>
            )}
            {canSample && !sample && (
              <button
                type="button"
                onClick={openSample}
                disabled={sampleBusy}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-primary/30 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10 disabled:opacity-60"
              >
                {sampleBusy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                {sampleBusy ? "Opening…" : "Open sample pages"}
              </button>
            )}
          </div>
          {sampleNote && <p className="mt-2 text-sm text-muted-foreground">{sampleNote}</p>}
          {sample && (
            <div className="mt-3 rounded-xl border border-border bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">
                  Sample pages{sample.pages ? ` (${sample.pages} of the full file)` : ""}
                </p>
                <a
                  href={sample.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
                >
                  Open in a new tab
                </a>
              </div>
              <div className="mt-3">
                <PdfPageBatch url={sample.url} title={title || "Sample"} />
              </div>
            </div>
          )}
          {images.length > 0 && (
            <div className="mt-3 flex gap-2 overflow-x-auto" aria-label={`Preview of ${title || "this file"}`}>
              {images.slice(0, 4).map((src) => (
                <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="shrink-0">
                  <img src={src} alt="" className="h-20 w-auto rounded-md border border-border bg-card object-cover" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}