import React, { useEffect, useState } from "react";
import { Download, Check, Loader2, Trash2, WifiOff } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { resolveImage } from "@/lib/recordImage";
import {
  downloadBookForOffline,
  formatBytes,
  isBookDownloaded,
  removeBookFromOffline,
  OFFLINE_LIMIT_MESSAGE,
} from "@/lib/offlineLibrary";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

// "Download for offline" button for an entitled book. Verifies access first,
// then downloads content + narration + timings and primes the media cache.
// Shows download progress, a downloaded state with its size, and a remove
// action. Hidden when the user has no access or while access is being checked.
export default function OfflineBookButton({ book }) {
  const { online } = useOnlineStatus();
  const [hasAccess, setHasAccess] = useState(null); // null = checking
  const [downloaded, setDownloaded] = useState(false);
  const [sizeBytes, setSizeBytes] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

  const bookId = book?.id;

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
      const { listDownloads } = await import("@/lib/offlineLibrary");
      const { downloads } = await listDownloads();
      const row = downloads.find((d) => d.bookId === bookId);
      if (!cancelled) {
        setDownloaded(!!row);
        setSizeBytes(row?.sizeBytes || 0);
      }
    })();
    return () => { cancelled = true; };
  }, [bookId]);

  const handleDownload = async () => {
    if (!bookId || downloading || !online) return;
    setDownloading(true);
    setError(null);
    setProgress(0);
    try {
      const res = await downloadBookForOffline(bookId, {
        title: book?.title,
        coverImageUrl: resolveImage(book),
        onProgress: ({ stage, page, total }) => {
          if (stage === "page" && total > 0) setProgress(Math.round((page / total) * 100));
        },
      });
      setDownloaded(true);
      setSizeBytes(res?.sizeBytes || 0);
      window.dispatchEvent(new Event("offline-library-changed"));
    } catch (e) {
      setError(
        e?.code === "limit"
          ? OFFLINE_LIMIT_MESSAGE
          : e?.message === "no_access"
            ? "You need access to this book first."
            : "Download failed. Try again while online."
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleRemove = async () => {
    if (!bookId) return;
    await removeBookFromOffline(bookId);
    setDownloaded(false);
    setSizeBytes(0);
    setProgress(0);
    window.dispatchEvent(new Event("offline-library-changed"));
  };

  if (hasAccess === null) return null; // checking access
  if (!hasAccess) return null; // not entitled — no download option

  if (downloaded && !downloading) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary/10 text-primary text-sm font-semibold">
          <Check className="w-4 h-4" /> Downloaded{sizeBytes ? ` · ${formatBytes(sizeBytes)}` : ""}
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