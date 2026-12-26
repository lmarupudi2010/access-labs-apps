import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { publicDownloadUrl } from "@/lib/downloadUrl";
import { publicFileUrl } from "@/lib/coverUrl";
import { fileForViewing } from "@/lib/protectedDownloads";

const ACTION =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary/40 disabled:opacity-60";

function openableUrl(url) {
  return publicDownloadUrl(publicFileUrl(String(url || "").trim()));
}

// Paid story PDFs are not linked on the card. "Open on screen" shows the whole
// file to an entitled reader and the sample pages to everyone else. Download
// sends a guest to sign in, and a signed-in reader gets the file only after the
// server confirms the purchase, membership, or other entitlement. onFile
// receives the address and whether it is the sample.
export default function StoryPdfActions({ printableId, bookSlug, previewing, onFile }) {
  const { isAuthenticated } = useAuth();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const signIn = () => {
    base44.auth.redirectToLogin(window.location.href);
  };

  const requestFile = async (mode) => {
    if (mode === "preview" && previewing) {
      onFile("", "hide");
      return;
    }
    if (mode === "preview") {
      setBusy(true);
      setNotice("");
      try {
        const result = await fileForViewing("printable", printableId);
        if (result.reason === "rate_limited") {
          setNotice("Too many downloads from here just now. Please try again in a little while.");
        } else if (result.url) {
          onFile(result.url, mode, { isSample: result.isSample });
        } else {
          setNotice("purchase_required");
        }
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!isAuthenticated) {
      signIn();
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const res = await base44.functions.invoke("getStoryPrintableDownload", { printableId });
      const data = res?.data || {};
      if (data.error === "auth_required") {
        setNotice("Buy or join to download");
        return;
      }
      if (data.error === "rate_limited") {
        setNotice("Too many downloads from here just now. Please try again in a little while.");
        return;
      }
      const url = openableUrl(data.url);
      if (!url || data.error === "not_found") {
        setNotice("This file isn't ready yet");
        return;
      }
      // Start the download at once, then release the button.
      setBusy(false);
      const link = document.createElement("a");
      link.href = url;
      link.download = "";
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      const status = error?.status || error?.response?.status;
      if (status === 401) signIn();
      else if (status === 429) {
        setNotice("Too many downloads from here just now. Please try again in a little while.");
      } else setNotice("purchase_required");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => requestFile("preview")}
        disabled={busy}
        className={ACTION}
        aria-expanded={previewing}
      >
        <FileText className="h-3.5 w-3.5" /> {previewing ? "Hide preview" : "Open on screen"}
      </button>
      <button type="button" onClick={() => requestFile("download")} disabled={busy} className={ACTION}>
        <Download className="h-3.5 w-3.5" /> {isAuthenticated ? "Download" : "Buy or join to download"}
      </button>
      {notice === "purchase_required" && (
        <p className="basis-full text-xs text-muted-foreground">
          This PDF comes with the book.
          {bookSlug ? (
            <>
              {" "}
              <Link to={`/books/${bookSlug}`} className="font-semibold text-primary hover:underline">
                Open the book
              </Link>{" "}
              to buy it or to read it with your membership.
            </>
          ) : (
            " Sign in with the account that owns it."
          )}
        </p>
      )}
      {notice && notice !== "purchase_required" && (
        <p className="basis-full text-xs text-muted-foreground">{notice}</p>
      )}
    </>
  );
}