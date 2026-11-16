import React, { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { Image } from "@/components/ui/image";

// The page's illustration on its own, as large as the screen allows, for a
// child who wants to look closely. Opened by tapping the picture; Back returns
// to the spread exactly where it was left. Escape and a tap on the dark
// surround also close it.
export default function IllustrationLightbox({ src, alt, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!src) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#1C2B2B]/95 flex flex-col" role="dialog" aria-modal="true" aria-label={alt}>
      <div className="shrink-0 flex items-center px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-full bg-white/10 text-white font-semibold hover:bg-white/20 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" strokeWidth={1.8} /> Back
        </button>
      </div>
      <div className="flex-1 min-h-0 p-4 md:p-8 flex items-center justify-center" onClick={onClose}>
        <Image
          src={src}
          alt={alt}
          className="max-h-full max-w-full rounded-lg shadow-2xl"
          fittingType="fit"
          quality={95}
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    </div>
  );
}