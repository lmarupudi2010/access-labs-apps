import React, { useState } from "react";
import { Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import WeeklyUnlockForm from "@/components/printables/WeeklyUnlockForm";
import { printableFileUrl } from "@/lib/printables";

// Download control for a printable.
//
//  • Ordinary printables: no email needed — clicking counts the download and
//    opens the PDF.
//  • The weekly free printable: the only email-gated download on the site. The
//    link is handed out by submitSubscriber and backed by a server-side grant,
//    so it cannot be opened by guessing the URL.
export default function DownloadButton({ printable, className = "" }) {
  const [unlockedUrl, setUnlockedUrl] = useState("");
  const gated = !!printable?.is_weekly_free;

  if (gated && !unlockedUrl) {
    return <WeeklyUnlockForm printable={printable} onUnlocked={(url) => setUnlockedUrl(url)} />;
  }

  const url = gated ? unlockedUrl : printableFileUrl(printable);

  const openDownload = () => {
    // Fire-and-forget: counting the download must never block the download.
    base44.functions.invoke("recordPrintableDownload", { printableId: printable.id }).catch(() => {});
    try {
      base44.analytics?.track({
        eventName: "printable_download",
        properties: { printable_id: printable.id, title: printable.title || "" },
      });
    } catch {}
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <button
      type="button"
      onClick={openDownload}
      className={
        className ||
        "inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-accent text-accent-foreground font-bold hover:bg-accent/90 transition-colors"
      }
    >
      <Download className="w-4 h-4" /> Download the PDF
    </button>
  );
}