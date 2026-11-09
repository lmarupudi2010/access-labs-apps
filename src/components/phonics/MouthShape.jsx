import React from "react";

// A drawn mouth shape for each sound family, so a child can see what their
// mouth does when they make the sound. Deliberately simple line art: it reads
// at a glance on a phone and matches the warm, hand-drawn feel of the site.
const SHAPES = {
  closed: {
    label: "Lips together",
    art: (
      <>
        <path d="M18 40 Q60 26 102 40" />
        <path d="M20 43 Q60 54 100 43" />
        <path d="M34 33 Q60 27 86 33" opacity="0.45" />
      </>
    ),
  },
  open: {
    label: "Mouth wide open",
    art: (
      <>
        <path d="M20 34 Q60 20 100 34" />
        <path d="M20 34 Q60 74 100 34" />
        <path d="M32 36 Q60 60 88 36" opacity="0.45" />
      </>
    ),
  },
  teeth: {
    label: "Teeth nearly together",
    art: (
      <>
        <path d="M20 34 Q60 24 100 34" />
        <path d="M20 50 Q60 60 100 50" />
        <path d="M28 40 H92" />
        <path d="M28 44 H92" />
        <path d="M40 38 v8 M52 38 v8 M64 38 v8 M76 38 v8" opacity="0.5" />
      </>
    ),
  },
  tongue: {
    label: "Tongue at the top",
    art: (
      <>
        <path d="M20 34 Q60 22 100 34" />
        <path d="M20 34 Q60 68 100 34" />
        <path d="M44 52 Q60 34 76 52" opacity="0.7" />
      </>
    ),
  },
  smile: {
    label: "Lips spread wide",
    art: (
      <>
        <path d="M16 38 Q60 20 104 38" />
        <path d="M16 38 Q60 62 104 38" />
        <path d="M30 42 H90" opacity="0.45" />
      </>
    ),
  },
  round: {
    label: "Lips in a round circle",
    art: (
      <>
        <circle cx="60" cy="42" r="20" />
        <circle cx="60" cy="42" r="11" opacity="0.45" />
      </>
    ),
  },
  pucker: {
    label: "Lips pushed forward",
    art: (
      <>
        <ellipse cx="60" cy="42" rx="10" ry="16" />
        <path d="M36 42 H24 M84 42 H96 M60 18 V28 M60 56 V66" opacity="0.45" />
      </>
    ),
  },
};

export default function MouthShape({ shape = "open", className = "" }) {
  const entry = SHAPES[shape] || SHAPES.open;
  return (
    <figure className={`flex flex-col items-center ${className}`}>
      <svg
        viewBox="0 0 120 80"
        role="img"
        aria-label={`Mouth shape: ${entry.label}`}
        className="w-32 h-auto text-primary"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
      >
        {entry.art}
      </svg>
      <figcaption className="mt-1 text-xs font-semibold text-muted-foreground text-center">
        {entry.label}
      </figcaption>
    </figure>
  );
}