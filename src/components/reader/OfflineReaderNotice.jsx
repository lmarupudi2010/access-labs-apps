import React, { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { isBookDownloaded } from "@/lib/offlineLibrary";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

// A clear, quiet notice while a downloaded book is open with no connection, so
// the reader never leaves a parent guessing whether the app is working or has
// quietly stopped.
export default function OfflineReaderNotice({ bookId }) {
  const { offline } = useOnlineStatus();
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!bookId) return;
    isBookDownloaded(bookId).then((yes) => {
      if (!cancelled) setDownloaded(yes);
    });
    return () => { cancelled = true; };
  }, [bookId]);

  if (!offline || !downloaded) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 -translate-x-1/2 top-2 z-40 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1C2B2B] text-white text-xs font-semibold shadow-lg max-w-[92vw]"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">You are offline — reading a downloaded book</span>
    </div>
  );
}