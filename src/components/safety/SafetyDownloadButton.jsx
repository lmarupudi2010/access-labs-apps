import React, { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

// Download button for a safety printable. The click opens a tab immediately (so
// the browser never blocks it), then asks the server for the file's URL — the
// server checks that variant really exists and counts the download, so a button
// is only ever shown for a file that is there.
export default function SafetyDownloadButton({ record, variant, label, className }) {
  const [state, setState] = useState("idle"); // idle | preparing | error
  const [error, setError] = useState("");

  const download = async () => {
    setState("preparing");
    setError("");
    const tab = window.open("", "_blank");
    try {
      const res = await base44.functions.invoke("recordSafetyPrintableDownload", {
        printableId: record.id,
        variant,
      });
      const data = res?.data || {};
      if (!data.url) {
        if (tab) tab.close();
        setError(
          data.error === "unavailable"
            ? "That version isn't available yet — try another size."
            : "We couldn't start that download. Please try again."
        );
        setState("error");
        return;
      }
      if (tab) tab.location.href = data.url;
      else window.open(data.url, "_blank", "noopener");
      setState("idle");
    } catch {
      if (tab) tab.close();
      setError("We couldn't start that download. Please try again.");
      setState("error");
    }
  };

  return (
    <span className="inline-flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={download}
        disabled={state === "preparing"}
        className={
          className ||
          "inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
        }
      >
        {state === "preparing" ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Download className="w-4 h-4" />
        )}
        {state === "preparing" ? "Getting your PDF…" : label || "Download"}
      </button>
      {error && <span className="text-sm text-destructive">{error}</span>}
    </span>
  );
}