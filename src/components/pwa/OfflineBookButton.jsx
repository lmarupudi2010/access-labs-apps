import React, { useEffect, useState } from "react";
import { Download, Check, Loader2, Trash2, WifiOff } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { resolveImage } from "@/lib/recordImage";
import { DEFAULT_VOICE } from "@/lib/voices";
import { loadReaderPreference } from "@/lib/readerPreferences";
import { getActiveProfileId } from "@/lib/readerProfiles";
import { useAuth } from "@/lib/AuthContext";
import {
  downloadBookForOffline,
  estimateDownloadSize,
  formatBytes,
  listDownloads,
  removeBookFromOffline,
  OFFLINE_LIMIT_MESSAGE,
} from "@/lib/offlineLibrary";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

// "Save for offline" for an entitled book: the pages, illustrations, the
// narration for the reader's chosen voice and the word timings. Shows about how
// much space it will take before it starts, progress while it downloads, and a
// remove action once saved. `entitled` skips the access check where the page
// already knows the family has the book.
export default function OfflineBookButton({ book, entitled, compact = false }) {
  const { online } = useOnlineStatus();
  const { user } = useAuth();
  const [hasAccess, setHasAccess] = useState(entitled === true ? true : null);
  const [downloaded, setDownloaded] = useState(false);
  const [sizeBytes, setSizeBytes] = useState(0);
  const [estimate, setEstimate] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

  const bookId = book?.id;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!bookId) return;
      if (entitled === false) {
        if (!cancelled) setHasAccess(false);
        return;
      }
      if (entitled !== true) {
        try {
          const res = await base44.functions.invoke("verifyBookAccess", { bookId });
          if (!cancelled) setHasAccess(!!res?.data?.hasAccess);
        } catch {
          if (!cancelled) setHasAccess(false);
        }
      }
      const { downloads } = await listDownloads();
      const row = downloads.find((d) => d.bookId === bookId);
      if (!cancelled) {
        setDownloaded(!!row);
        setSizeBytes(row?.sizeBytes || 0);
      }
    })();
    return () => { cancelled = true; };
  }, [bookId, entitled]);

  // About how much space the download will take, worked out before it starts.
  useEffect(() => {
    let cancelled = false;
    // Only the full button on a book's own page works the size out ahead of
    // time; a card in a grid waits until it is actually saved.
    if (compact || !bookId || !online || hasAccess !== true || downloaded || estimate) return undefined;
    estimateDownloadSize(bookId)
      .then((bytes) => {
        if (!cancelled && bytes) setEstimate(bytes);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [bookId, online, hasAccess, downloaded, estimate]);

  // The voice saved for this reader is the one that gets downloaded; the pace is
  // applied on play, so every speed works from the same audio.
  const resolveVoice = async () => {
    try {
      // The voice is saved per child profile, so the download uses the voice of
      // the child reading right now.
      const pref = user?.id ? await loadReaderPreference(user.id, getActiveProfileId()) : null;
      return pref?.voiceName || DEFAULT_VOICE;
    } catch {
      return DEFAULT_VOICE;
    }
  };

  const handleDownload = async () => {
    if (!bookId || downloading || !online) return;
    setDownloading(true);
    setError(null);
    setProgress(0);
    try {
      const voice = await resolveVoice();
      const res = await downloadBookForOffline(bookId, {
        voice,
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
  if (!hasAccess) return null; // not entitled — nothing to save

  const sizeLabel = sizeBytes ? formatBytes(sizeBytes) : estimate ? `About ${formatBytes(estimate)}` : "";

  if (downloaded && !downloading) {
    return (
      <div className={compact ? "mt-2 flex items-center justify-between gap-2" : "mt-4 flex flex-wrap items-center gap-2"}>
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl bg-primary/10 text-primary font-semibold ${
            compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm"
          }`}
        >
          <Check className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} /> Saved{sizeLabel ? ` · ${sizeLabel}` : ""}
        </span>
        <button
          type="button"
          onClick={handleRemove}
          className={`inline-flex items-center gap-1.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors ${
            compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm"
          }`}
        >
          <Trash2 className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} /> Remove
        </button>
      </div>
    );
  }

  return (
    <div className={compact ? "mt-2" : "mt-4"}>
      <button
        type="button"
        onClick={handleDownload}
        disabled={downloading || !online}
        className={`inline-flex items-center gap-2 rounded-xl bg-card border border-border text-foreground font-semibold hover:border-primary transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
          compact ? "px-2.5 py-1.5 text-xs w-full justify-center" : "px-4 py-2.5"
        }`}
      >
        {downloading ? (
          <>
            <Loader2 className={`animate-spin ${compact ? "w-3.5 h-3.5" : "w-4 h-4"}`} />
            Saving… {progress}%
          </>
        ) : !online ? (
          <>
            <WifiOff className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} /> Needs internet to save
          </>
        ) : (
          <>
            <Download className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} /> Save for offline
          </>
        )}
      </button>

      {downloading && (
        <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-accent transition-all" style={{ width: `${Math.max(4, progress)}%` }} />
        </div>
      )}

      {!downloading && online && sizeLabel && (
        <p className={`mt-1.5 text-muted-foreground ${compact ? "text-[11px]" : "text-xs"}`}>
          {sizeLabel} on this device · reads and plays with no connection
        </p>
      )}

      {error && <p className={`mt-2 text-destructive ${compact ? "text-xs" : "text-sm"}`}>{error}</p>}
    </div>
  );
}