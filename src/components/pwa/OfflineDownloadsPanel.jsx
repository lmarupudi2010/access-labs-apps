import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { HardDrive, Trash2, Loader2, WifiOff, BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";
import {
  formatBytes,
  getOfflineStorage,
  listDownloads,
  removeBookFromOffline,
} from "@/lib/offlineLibrary";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

// The offline shelf: every book stored on this device, its size, and the
// storage the app is using. Removing a book deletes only that book's stored
// copy and cached files.
export default function OfflineDownloadsPanel() {
  const { online } = useOnlineStatus();
  const [state, setState] = useState({ downloads: [], totalBytes: 0, count: 0, max: 20 });
  const [storage, setStorage] = useState({ usage: 0, quota: 0 });
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState(null);

  const load = useCallback(async () => {
    const [list, est] = await Promise.all([listDownloads(), getOfflineStorage()]);
    setState(list);
    setStorage(est);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const onChange = () => load();
    window.addEventListener("offline-library-changed", onChange);
    return () => window.removeEventListener("offline-library-changed", onChange);
  }, [load]);

  const handleRemove = async (bookId) => {
    setRemoving(bookId);
    await removeBookFromOffline(bookId);
    await load();
    setRemoving(null);
  };

  if (loading) return null;
  if (state.count === 0) {
    return (
      <section className="mt-8 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2 text-foreground font-bold">
          <HardDrive className="w-5 h-5 text-primary" /> Saved books
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          You can keep up to {state.max} books on this device to read and listen with no
          connection. Open a book you have access to and choose &ldquo;Save for
          offline&rdquo;.
        </p>
      </section>
    );
  }

  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2 text-foreground font-bold">
          <HardDrive className="w-5 h-5 text-primary" /> Saved books
        </div>
        <p className="text-sm text-muted-foreground">
          {state.count} of {state.max} books · {formatBytes(state.totalBytes)} downloaded
          {storage.usage ? ` · ${formatBytes(storage.usage)} used by this app` : ""}
        </p>
      </div>

      <ul className="mt-4 divide-y divide-border">
        {state.downloads.map((d) => (
          <li key={d.bookId} className="flex items-center gap-3 py-3">
            <Link
              to={`/read-along/${d.bookId}`}
              className="flex items-center gap-3 min-w-0 flex-1 group"
            >
              <div className="w-10 h-14 shrink-0 rounded-md overflow-hidden bg-muted">
                {d.coverImageUrl ? (
                  <Image src={d.coverImageUrl} alt={`Cover of ${d.title}`} className="w-full h-full object-cover" />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                  {d.title}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatBytes(d.sizeBytes)}
                  {d.downloadedAt ? ` · saved ${new Date(d.downloadedAt).toLocaleDateString()}` : ""}
                </p>
              </div>
            </Link>
            <Link
              to={`/read-along/${d.bookId}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 transition-colors"
            >
              <BookOpen className="w-4 h-4" /> Open
            </Link>
            <button
              type="button"
              onClick={() => handleRemove(d.bookId)}
              disabled={removing === d.bookId}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-muted text-foreground text-sm font-semibold hover:bg-muted/70 transition-colors disabled:opacity-60"
            >
              {removing === d.bookId ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              Remove
            </button>
          </li>
        ))}
      </ul>

      {!online && (
        <p className="mt-3 text-xs text-muted-foreground inline-flex items-center gap-1.5">
          <WifiOff className="w-3.5 h-3.5" /> You are offline. These books still open in the
          reader.
        </p>
      )}
    </section>
  );
}