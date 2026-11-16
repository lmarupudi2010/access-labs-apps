import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { Image } from "@/components/ui/image";

// One illustration on its own, as large as the screen allows, for a child who
// wants to look closely. Pinch or double-tap zooms; the arrows step through the
// book's other illustrations; Back, the close button or Escape return to the
// spread on whichever page is now open. The alt text comes from that page's own
// record.
const MIN_SCALE = 1;
const MAX_SCALE = 4;

export default function IllustrationLightbox({
  src,
  alt,
  pageNumber,
  totalPages,
  onPrev,
  onNext,
  canPrev = false,
  canNext = false,
  onClose,
}) {
  const [scale, setScale] = useState(1);
  const pinchRef = useRef(null);
  const lastTapRef = useRef(0);

  // A new illustration starts unzoomed.
  useEffect(() => {
    setScale(1);
  }, [src]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && canPrev && onPrev) onPrev();
      else if (e.key === "ArrowRight" && canNext && onNext) onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onPrev, onNext, canPrev, canNext]);

  if (!src) return null;

  const zoomTo = (next) =>
    setScale(Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(next * 100) / 100)));

  const onTouchStart = (e) => {
    if (e.touches.length === 2) {
      const [a, b] = e.touches;
      pinchRef.current = {
        distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
        scale,
      };
    }
  };
  const onTouchMove = (e) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const [a, b] = e.touches;
      const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
      zoomTo((pinchRef.current.scale * distance) / pinchRef.current.distance);
    }
  };
  const onTouchEnd = () => {
    pinchRef.current = null;
  };

  // Double tap / double click toggles between the whole illustration and a
  // close-up, so a detail can be seen without a pinch.
  const onImageClick = (e) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastTapRef.current < 320) {
      zoomTo(scale > 1 ? MIN_SCALE : 2.5);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C2B2B]/95 flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={alt}
    >
      <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-full bg-white/10 text-white font-semibold hover:bg-white/20 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" strokeWidth={1.8} /> Back
        </button>

        {Number.isFinite(pageNumber) && Number.isFinite(totalPages) && (
          <span className="reader-meta text-white/70">
            Illustration {pageNumber} of {totalPages}
          </span>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => zoomTo(scale - 0.5)}
            disabled={scale <= MIN_SCALE}
            aria-label="Zoom out"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-40 transition-colors"
          >
            <ZoomOut className="w-5 h-5" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={() => zoomTo(scale + 0.5)}
            disabled={scale >= MAX_SCALE}
            aria-label="Zoom in"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-40 transition-colors"
          >
            <ZoomIn className="w-5 h-5" strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div
        className="relative flex-1 min-h-0 p-4 md:p-8 flex items-center justify-center overflow-hidden"
        onClick={onClose}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        {canPrev && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            aria-label="Previous illustration"
            className="absolute left-2 md:left-4 z-10 inline-flex items-center justify-center w-12 h-12 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <ChevronLeft className="w-7 h-7" strokeWidth={1.8} />
          </button>
        )}

        <Image
          src={src}
          alt={alt}
          className="max-h-full max-w-full rounded-lg shadow-2xl transition-transform duration-150"
          style={{ transform: `scale(${scale})`, transformOrigin: "center center" }}
          fittingType="fit"
          quality={95}
          onClick={onImageClick}
        />

        {canNext && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            aria-label="Next illustration"
            className="absolute right-2 md:right-4 z-10 inline-flex items-center justify-center w-12 h-12 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <ChevronRight className="w-7 h-7" strokeWidth={1.8} />
          </button>
        )}
      </div>
    </div>
  );
}