import React, { useEffect, useState } from "react";
import { ShieldCheck, Lock, ArrowUp } from "lucide-react";

export default function SafetyAnchor() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!show) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 unfurl">
      <div className="flex items-center gap-1 px-2 py-2 rounded-full bg-ink/95 text-canvas tactile-shadow backdrop-blur-md">
        <a
          href="#pledge"
          className="flex items-center gap-2 px-4 py-2 rounded-full hover:bg-canvas/10 transition-colors text-sm font-medium"
        >
          <ShieldCheck className="w-4 h-4 text-ochre" strokeWidth={2} />
          Safety
        </a>
        <span className="w-px h-5 bg-canvas/20" />
        <a
          href="#privacy"
          className="flex items-center gap-2 px-4 py-2 rounded-full hover:bg-canvas/10 transition-colors text-sm font-medium"
        >
          <Lock className="w-4 h-4 text-ochre" strokeWidth={2} />
          Privacy
        </a>
        <span className="w-px h-5 bg-canvas/20" />
        <a
          href="#top"
          className="flex items-center gap-2 px-4 py-2 rounded-full hover:bg-canvas/10 transition-colors text-sm font-medium"
        >
          <ArrowUp className="w-4 h-4" strokeWidth={2} />
          Top
        </a>
      </div>
    </div>
  );
}