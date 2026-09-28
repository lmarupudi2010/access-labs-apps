import React, { useEffect, useState } from "react";
import { Download, Check, Loader2, Trash2, WifiOff } from "lucide-react";
import { base44 } from "@/api/base44Client";
import {
  downloadBookForOffline,
  isBookDownloaded,
  removeBookFromOffline,
} from "@/lib/offlineLibrary";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

// "Download for offline" button for an entitled book. Verifies access first,
// then downloads content + narration + timings and primes the media cache.
// Shows download progress, a downloaded state, and a remove action. Hidden
// when the user has no access or while access is being checked.
export default function OfflineBookButton({ book }) {
  const { online } = useOnlineStatus();
  const [hasAccess, setHasAccess] = useState(null); // null = checking
  const [downloaded, setDownloaded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

  const bookId = book?.id;

  // Check access + existing download on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!bookId) return;
      try {
        const res = await base44.functions.invoke("verifyBookAccess", { bookId });
        if (!cancelled) setHasAccess(!!res?.data?.hasAccess);
      } catch {
        if (!cancelled) setHasAccess(false);
      }
      const dl = await isBookDownloaded(bookId);
      if (!cancelled) setDownloaded(dl);
    })();
    return () => { cancelled = true; };
  }, [bookId]);

  const handleDownload = async () => {
    if (!bookId || downloading || !online) return;
    setDownloading(true);
    setError(null);
    setProgress(0);
    try {
      await downloadBookForOffline(bookId, {
        onProgress: ({ stage, page, total }) => {
          if (stage === "page" && total > 0) setProgress(Math.round((page / total) * 100));
        },
      });
      setDownloaded(true);
    } catch (e) {
      setError(e?.message === "no_access" ? "You need access to this book first." : "Download failed. Try again while online.");
    } finally {
      setDownloading(false);
    }
  };

  const handleRemove = async () => {
    if (!bookId) return;
    await removeBookFromOffline(bookId);
    setDownloaded(false);
    setProgress(0);
  };

  if (hasAccess === null) return null; // checking access
  if (!hasAccess) return null; // not entitled — no download option

  if (downloaded && !downloading) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary/10 text-primary text-sm font-semibold">
          <Check className="w-4 h-4" /> Downloaded for offline
        </span>
        <button
          type="button"
          onClick={handleRemove}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-muted text-foreground text-sm font-semibold hover:bg-muted/70 transition-colors"
        >
          <Trash2 className="w-4 h-4" /> Remove
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={handleDownload}
        disabled={downloading || !online}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card border border-border text-foreground font-semibold hover:border-primary transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {downloading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Downloading… {progress}%
          </>
        ) : !online ? (
          <>
            <WifiOff className="w-4 h-4" /> Go online to download
          </>
        ) : (
          <>
            <Download className="w-4 h-4" /> Download for offline
          </>
        )}
      </button>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}