import React, { useState } from "react";
import { Printer } from "lucide-react";
import { requestDownload, sampleBlobUrl } from "@/lib/protectedDownloads";

// "Open first page" on a free sample card: a visitor with no account is handed
// the opening page or two of the pack as a PDF they can open and print. The
// server is only ever asked for a sample here, so the full pack stays behind the
// download gate and nothing is counted as a download.
export default function OpenFirstPageButton({ item }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const openFirstPage = async () => {
    if (busy || !item?.id) return;
    setBusy(true);
    setNote("");
    try {
      const answer = await requestDownload("printable", item.id, { sample: true });
      // A member the server allows is given the whole file it already has access
      // to; everyone else gets the sample pages.
      const url = sampleBlobUrl(answer.sample) || (answer.allowed ? answer.url : "");
      if (!url) {
        setNote("The sample isn't ready just now. Please try again in a moment.");
        return;
      }
      const name = String(item.title || "free-sample")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const link = document.createElement("a");
      link.href = url;
      link.download = `${name || "free-sample"}-sample.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setNote("Sample downloaded. Open it and print.");
    } catch {
      setNote("The sample isn't ready just now. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-1 px-1.5">
      <button
        type="button"
        onClick={openFirstPage}
        disabled={busy}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-primary transition-colors hover:text-primary/80 disabled:opacity-60"
      >
        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
        {busy ? "Opening…" : "Open first page"}
      </button>
      {note && <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{note}</p>}
    </div>
  );
}