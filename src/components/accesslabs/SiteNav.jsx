import React, { useEffect, useState } from "react";
import { ShieldCheck, Menu, X } from "lucide-react";

const links = [
  { label: "Collection", href: "#collection" },
  { label: "Printables", href: "#printables" },
  { label: "Safety Pledge", href: "#pledge" },
];

export default function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-700 ${
        scrolled ? "py-3" : "py-6"
      }`}
    >
      <div
        className={`peripheral-pad flex items-center justify-between transition-all duration-700 ${
          scrolled ? "" : ""
        }`}
      >
        <a href="#top" className="flex items-center gap-3 group">
          <span className="w-10 h-10 rounded-2xl bg-ink text-canvas flex items-center justify-center tactile-shadow-soft">
            <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
          </span>
          <span className="font-display text-xl font-600 tracking-tight text-ink">
            Access Labs
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-10">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm font-medium text-ink/70 hover:text-ink transition-colors relative after:absolute after:-bottom-1 after:left-0 after:w-0 after:h-px after:bg-clay hover:after:w-full after:transition-all after:duration-500"
            >
              {l.label}
            </a>
          ))}
          <a
            href="#printables"
            className="px-5 py-2.5 rounded-full bg-clay text-canvas text-sm font-semibold hover:bg-ink transition-colors duration-300"
          >
            Free Printables
          </a>
        </nav>

        <button
          className="md:hidden w-10 h-10 rounded-2xl bg-ink/5 flex items-center justify-center"
          onClick={() => setOpen((v) => !v)}
          aria-label="Menu"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden peripheral-pad mt-4">
          <div className="safety-radius bg-card p-6 tactile-shadow-soft flex flex-col gap-4">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="text-base font-medium text-ink/80 hover:text-ink"
              >
                {l.label}
              </a>
            ))}
            <a
              href="#printables"
              onClick={() => setOpen(false)}
              className="px-5 py-3 rounded-full bg-clay text-canvas text-sm font-semibold text-center"
            >
              Free Printables
            </a>
          </div>
        </div>
      )}
    </header>
  );
}