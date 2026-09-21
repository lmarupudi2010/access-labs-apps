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
};

export function getReaderTextStyles(prefs = {}) {
  const fontSize = FONT_SIZES[prefs.fontSize] || FONT_SIZES.medium;
  const lineSpacing = LINE_SPACINGS[prefs.lineSpacing] || LINE_SPACINGS.normal;
  const tint = BACKGROUND_TINTS[prefs.backgroundTint] || BACKGROUND_TINTS.none;
  const className = `rs-text ${fontSize.className} ${lineSpacing.className} text-foreground`;
  const style = {};
  if (tint.color) {
    style.backgroundColor = tint.color;
    style.padding = "1rem";
    style.borderRadius = "0.75rem";
  }
  if (prefs.dyslexiaFont) {
    style.letterSpacing = "0.08em";
    style.wordSpacing = "0.12em";
  }
  return { className, style };
}