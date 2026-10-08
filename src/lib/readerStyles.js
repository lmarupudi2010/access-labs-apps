// Accessibility style helpers for the reader text area.
// Maps ReaderPreference accessibility fields to className + inline style.

export const FONT_SIZES = {
  small: { className: "text-lg md:text-xl", label: "Small" },
  medium: { className: "text-xl md:text-2xl", label: "Medium" },
  large: { className: "text-2xl md:text-3xl", label: "Large" },
  xlarge: { className: "text-3xl md:text-4xl", label: "Extra Large" },
};

export const LINE_SPACINGS = {
  compact: { className: "leading-snug", label: "Compact" },
  normal: { className: "leading-relaxed", label: "Normal" },
  relaxed: { className: "leading-loose", label: "Relaxed" },
};

export const BACKGROUND_TINTS = {
  none: { color: null, label: "None" },
  cream: { color: "#FBF5E9", label: "Cream" },
  sepia: { color: "#F4ECD8", label: "Sepia" },
  mint: { color: "#E8F5E9", label: "Mint" },
  sky: { color: "#E3F2FD", label: "Sky" },
  night: { color: "#1a1a2e", label: "Night", dark: true },
};

export function getReaderTextStyles(prefs = {}) {
  const fontSize = FONT_SIZES[prefs.fontSize] || FONT_SIZES.medium;
  const lineSpacing = LINE_SPACINGS[prefs.lineSpacing] || LINE_SPACINGS.normal;
  const tint = BACKGROUND_TINTS[prefs.backgroundTint] || BACKGROUND_TINTS.none;
  const isNight = tint.dark;
  const className = `rs-text ${fontSize.className} ${lineSpacing.className} ${
    isNight ? "text-slate-100" : "text-foreground"
  }`;
  const style = {};
  if (tint.color) {
    style.backgroundColor = tint.color;
    style.padding = "1rem";
    style.borderRadius = "0.75rem";
  }
  if (prefs.dyslexiaFont) {
    style.letterSpacing = "0.08em";
    style.wordSpacing = "0.12em";
    style.fontFamily = "'Lexend', 'Inter', sans-serif";
  } else {
    style.fontFamily = "'Source Serif 4', Georgia, serif";
  }
  style.maxWidth = "65ch";
  style.marginLeft = "auto";
  style.marginRight = "auto";
  return { className, style };
}

// Whether reduced-motion mode should be active. True when the user explicitly
// enabled it OR the OS prefers reduced motion (respected by default).
export function isReducedMotion(pref = false) {
  if (pref) return true;
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}