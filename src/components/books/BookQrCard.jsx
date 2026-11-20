import React, { useState } from "react";
import { Download, Loader2, QrCode } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

// The address printed inside the physical book, so a reader's phone lands on the
// custom domain rather than the platform host.
const PUBLIC_BASE = "https://www.accesslabsapps.com";

const qrImage = (url) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=440x440&margin=12&ecc=M&data=${encodeURIComponent(
    url
  )}`;

// The QR code a printed copy carries, shown on the book page with a button that
// saves the same PNG for print.
export default function BookQrCard({ book }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const publicUrl = `${PUBLIC_BASE}/books/${book?.slug || book?.id || ""}`;
  const src = qrImage(publicUrl);

  const download = async () => {
    setBusy(true);
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(`QR image responded ${response.status}`);
      const blob = await response.blob();
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = `${book?.slug || "book"}-qr.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(href);
    } catch (error) {
      toast({
        title: "The QR code could not be saved",
        description: "Right-click the code and choose Save image instead.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex-1 rounded-2xl border border-border bg-card p-5 soft-shadow">
      <p className="flex items-center gap-2 font-bold text-foreground">
        <QrCode className="h-4 w-4 text-primary" aria-hidden="true" /> Scan to open this page
      </p>
      <p className="mt-1.5 text-sm text-muted-foreground">
        The same code is printed inside the book. Scan it, or download the PNG to place it in your
        own files.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <img
          src={src}
          alt={`QR code that opens ${publicUrl}`}
          width="140"
          height="140"
          className="h-[140px] w-[140px] rounded-xl border border-border bg-white p-2"
        />
        <div className="min-w-0">
          <button
            type="button"
            onClick={download}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            Download QR
          </button>
          <p className="mt-2 break-all text-xs text-muted-foreground">{publicUrl}</p>
        </div>
      </div>
    </section>
  );
}