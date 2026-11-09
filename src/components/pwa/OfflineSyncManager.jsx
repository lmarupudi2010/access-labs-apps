import { useEffect } from "react";
import { flushOfflineQueue } from "@/lib/offlineQueue";
import { purgeLostEntitlements } from "@/lib/offlineLibrary";

// Runs the offline bookkeeping once per launch and again whenever the device
// comes back online: sends anything a child did with no connection, and takes
// away saved copies of books the family no longer has access to.
export default function OfflineSyncManager() {
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const sync = async () => {
      if (navigator.onLine === false) return;
      await flushOfflineQueue();
      await purgeLostEntitlements();
    };

    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, []);

  return null;
}