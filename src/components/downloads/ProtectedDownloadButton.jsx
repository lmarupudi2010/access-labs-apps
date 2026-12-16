import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Eye, Loader2, Lock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { lockedMessageFor, requestDownload, sampleBlobUrl } from "@/lib/protectedDownloads";

const BUTTON =
  "inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors";

// A click on a real link starts the file where a window.open after an await is
// swallowed by the pop-up blocker, so the download always begins.
function startDownload(url) {
  const link = document.createElement("a");
  link.href = url;
  link.download = "";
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
}) {
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState(null);
  const [note, setNote] = useState("");
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleNote, setSampleNote] = useState("");

  const handleClick = async () => {
    if (busy || !id) return;
    setBusy(true);
    setRefused(null);
    setSampleNote("");
    setNote("");
    try {
      const answer = await requestDownload(kind, id);
      const reason = answer?.reason || "";
      if (answer?.allowed && answer.url) {
        onAllowed?.(answer.url, answer);
        // Release the button, then start the file at once.
        setBusy(false);
        if (openFile) startDownload(answer.url);
        return;
      }
      if (reason === "auth_required") {
        setNote("Sign in to download");
        return;
      }
      if (reason === "not_found" || reason === "no_file" || (!reason && !answer?.url)) {
        setNote("This file isn't ready yet");
        return;
      }
      setRefused(answer);
      onRefused?.(answer);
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
        window.open(answer.url, "_blank", "noopener");
        return;
      }
      const url = sampleBlobUrl(answer.sample);
      if (url) window.open(url, "_blank", "noopener");
      else setSampleNote("Sample pages aren't ready for this file yet.");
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
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {canSample && (
              <button
                type="button"
                onClick={openSample}
                disabled={sampleBusy}
                className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-60"
              >
                {sampleBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
                See sample pages
              </button>
            )}
            {message.action?.login && (
              <button
                type="button"
                onClick={() => base44.auth.redirectToLogin(window.location.href)}
                className="inline-flex items-center rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {message.action.label}
              </button>
            )}
            {message.action?.to && (
              <Link
                to={message.action.to}
                className="inline-flex items-center rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {message.action.label}
              </Link>
            )}
          </div>
          {sampleNote && <p className="mt-2 text-xs text-muted-foreground">{sampleNote}</p>}
          {images.length > 0 && (
            <div className="mt-3 flex gap-2 overflow-x-auto" aria-label={`Preview of ${title || "this file"}`}>
              {images.slice(0, 4).map((src) => (
                <img key={src} src={src} alt="" className="h-20 w-auto rounded-md border border-border bg-card object-cover" />
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}