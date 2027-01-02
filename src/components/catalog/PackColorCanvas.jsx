import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Palette } from "lucide-react";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import { Image } from "@/components/ui/image";
import { requestDownload } from "@/lib/protectedDownloads";

// A printable coloring pack colored on the screen.
//
// The pack's printed QR opens this product page. The canvas lives here so a scan
// lands on something a child can color straight away, drawn from the pack's own
// inside pages, while the Buy controls above stay exactly as they are.
export default function PackColorCanvas({ product, pages = [] }) {
  const [fullAccess, setFullAccess] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (!product?.id) return undefined;
    requestDownload("digital", product.id).then((answer) => {
      if (!cancelled) setFullAccess(Boolean(answer.allowed));
    });
    return () => {
      cancelled = true;
    };
  }, [product?.id]);
  // Sample pages only, unless this visitor bought the pack or a plan opens it.
  const images = (pages || []).filter(Boolean).slice(0, fullAccess ? undefined : 4);
  // A code or a link that names a page opens the canvas straight away:
  // /catalog/digital/{id}?color=3 starts on page 3.
  const asked = Number(new URLSearchParams(window.location.search).get("color"));
  const [open, setOpen] = useState(Number.isInteger(asked) && asked >= 1);
  const lockedAsk = Number.isInteger(asked) && asked > images.length && images.length > 0 && !fullAccess;
  const [index, setIndex] = useState(
    Number.isInteger(asked) && asked >= 1 ? Math.min(asked - 1, Math.max(0, images.length - 1)) : 0
  );
  const [artUrl, setArtUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [openKey, setOpenKey] = useState(0);
  const show = (next) => {
    setIndex(next);
    setOpenKey((n) => n + 1);
  };

  const source = images[index] || "";

  // The page is fetched as a file first, so the canvas can read its pixels even
  // when the picture's host sends no cross-origin header.
  useEffect(() => {
    if (!open || !source) return undefined;
    let cancelled = false;
    setArtUrl("");
    setFailed(false);
    fetch(source)
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error("image"))))
      .then((blob) => {
        if (!cancelled) setArtUrl(URL.createObjectURL(blob));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, source]);

  if (!images.length) return null;

  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-bold text-foreground">
            <Palette className="h-4 w-4 text-primary" aria-hidden="true" />
            Color this pack on the screen
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick a page and color it with a finger or a mouse. Nothing downloads unless you choose to keep it.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-primary/30 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
        >
          {open ? "Close coloring" : "Start coloring"}
        </button>
      </div>

      {open && lockedAsk && (
        <div className="mt-4 rounded-2xl border border-border bg-background p-4">
          <p className="font-semibold text-foreground">This page is locked.</p>
          <p className="mt-1 text-sm text-muted-foreground">Buy this pack, or join Reader or Family Plus to download.</p>
          <Link to="/membership" className="mt-3 inline-flex font-semibold text-primary hover:underline">See membership plans</Link>
        </div>
      )}
      {open && !lockedAsk && (
        <>
          {images.length > 1 && (
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Pages in this pack">
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => show(i)}
                  aria-pressed={index === i}
                  aria-label={`Page ${i + 1}`}
                  className={`shrink-0 overflow-hidden rounded-xl border-2 bg-white ${
                    index === i ? "border-primary" : "border-transparent hover:border-primary/40"
                  }`}
                >
                  <Image
                    src={src}
                    alt={`${product.title}, page ${i + 1}`}
                    fittingType="fit"
                    className="h-16 w-12 object-contain"
                  />
                </button>
              ))}
            </div>
          )}
          <div className="mt-4">
            {failed ? (
              <p className="text-sm text-muted-foreground">This page could not be opened. Please try another page.</p>
            ) : (
              <ColoringCanvas
                lineArtUrl={artUrl}
                title={`${product.title}, page ${index + 1}`}
                slug={product.id}
                pageNumber={index + 1}
                openKey={openKey}
                onPrevious={index > 0 ? () => show(index - 1) : undefined}
                onNext={index < images.length - 1 ? () => show(index + 1) : undefined}
              />
            )}
          </div>
        </>
      )}
    </section>
  );
}