import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

// The site will not show itself inside a frame, so a tapped code opens a
// pop-up with the same address a scan opens. The button goes to that page.
function sitePath(href) {
  try {
    const url = new URL(href, window.location.origin);
    if (url.origin === window.location.origin || url.hostname === "accesslabsapps.com") {
      return `${url.pathname}${url.search}${url.hash}`;
    }
  } catch {
    return "";
  }
  return "";
}

export default function QrTapButton({ src, alt, href, size = 120, lockedNote = "" }) {
  const [open, setOpen] = useState(false);
  if (!src || !href) return null;
  const path = typeof window === "undefined" ? "" : sitePath(href);
  const draw = /\/draw\//.test(path || href);
  const action = draw ? "Open the drawing page" : "Open the coloring page";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-xl border border-border bg-white p-1.5"
        aria-label={alt || "Tap or scan to color"}
      >
        <img src={src} alt={alt || ""} width={size} height={size} className="rounded-lg" style={{ width: size, height: size }} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-w-md flex-col gap-3 p-5 sm:rounded-2xl">
          <DialogTitle className="pr-8 text-base">{draw ? "Tap or scan to draw" : "Tap or scan to color"}</DialogTitle>
          {lockedNote ? <p className="text-sm text-muted-foreground">{lockedNote}</p> : null}
          <p className="text-sm text-muted-foreground">
            This code opens the same page a scan opens.
          </p>
          {path ? (
            <Link
              to={path}
              onClick={() => setOpen(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
            >
              {action}
            </Link>
          ) : (
            <a
              href={href}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
            >
              {action}
            </a>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 font-semibold"
          >
            Close
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
