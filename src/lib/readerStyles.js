// Accessibility style helpers for the reader text area.
// Maps ReaderPreference accessibility fields to className + inline style.

export const FONT_SIZES = {
  small: { className: "text-lg md:text-xl", label: "Small" },
  medium: { className: "text-xl md:text-2xl", label: "Medium" },
  large: { className: "text-2xl md:text-3xl", label: "Large" },
  xlarge: { className: "text-3xl md:text-4xl", label: "Extra Large" },
};

// Reading typeface. Lexend is open licence (SIL Open Font License) and is the
// face the "dyslexia" option uses; "xlarge" is the default face at the largest
// size, for a reader who only needs bigger letters.
export const TYPEFACES = {
  default: {
    label: "Default",
    sub: "Serif",
    fontFamily: "'Source Serif 4', Georgia, serif",
  },
  dyslexia: {
    label: "Dyslexia",
    sub: "Lexend",
    fontFamily: "'Lexend', 'Inter', sans-serif",
    wideSpacing: true,
  },
  xlarge: {
    label: "Extra large",
    sub: "Biggest",
    fontFamily: "'Source Serif 4', Georgia, serif",
    forceXLarge: true,
  },
};

// Text spacing is a unitless inline line-height, applied in getReaderTextStyles
// below — deliberately not a Tailwind leading-* class. Every font-size utility
// (text-2xl …) carries its own line-height, and the two rules collide: an inline
// value beats both, and a unitless one scales with whatever text size is chosen.
export const TEXT_SPACINGS = {
  normal: { label: "Normal", lineHeight: 1.65 },
  wide: {
    label: "Wide",
    lineHeight: 1.95,
    letterSpacing: "0.07em",
    wordSpacing: "0.14em",
  },
};

// Three tinted highlight options. Each is drawn at low opacity behind the dark
// story text, so the text keeps a contrast ratio well above WCAG AA (4.5:1)
// on every tint and on the plain paper.
export const HIGHLIGHT_COLORS = {
  gold: { label: "Gold", rgb: "176, 138, 62", swatch: "#B08A3E" },
  teal: { label: "Teal", rgb: "45, 106, 106", swatch: "#2D6A6A" },
  plum: { label: "Plum", rgb: "110, 74, 122", swatch: "#6E4A7A" },
};

export const HIGHLIGHT_STYLES = {
  word: { label: "Word" },
  line: { label: "Line" },
  off: { label: "Off" },
};

// The four background tints are all light: the story text is #1C2B2B, which
// keeps a contrast ratio above 12:1 on each of them.
export const BACKGROUND_TINTS = {
  none: { color: null, label: "None" },
  cream: { color: "#FBF5E9", label: "Cream" },
  blue: { color: "#E7EFF9", label: "Blue" },
  grey: { color: "#EFEFEC", label: "Grey" },
};

export const PAGE_TURNS = {
  swipe: { label: "Swipe" },
  tap: { label: "Tap" },
  buttons: { label: "Buttons" },
};

// A long book is set like a book page rather than with picture-book type. Its
// four sizes are read through the reader's saved size, so A- / A+ keeps working
// on a 300-page book. Telugu (and other Indic scripts) sit larger at the same
// point size, so they are set one step smaller with a tighter line that still
// keeps a whole page of text in view.
const LONG_FORM_SIZES = {
  default: {
    small: "text-[1.0625rem]",
    medium: "text-[1.25rem]",
    large: "text-[1.4375rem]",
    xlarge: "text-[1.6875rem]",
  },
  te: {
    small: "text-[1.0625rem] md:text-[1.1875rem]",
    medium: "text-[1.25rem] md:text-[1.375rem]",
    large: "text-[1.4375rem] md:text-[1.5625rem]",
    xlarge: "text-[1.625rem] md:text-[1.75rem]",
  },
};

// `classroom` is the page a child reads themselves: one big, clear size that
// never drops below 26px on a phone or 32px on a laptop, the way a book is shown
// on a classroom screen. Typeface, spacing and tint stay the reader's own.
export function getReaderTextStyles(
  prefs = {},
  { classroom = false, longForm = false, language = "en" } = {}
) {
  const typeface = TYPEFACES[prefs.typeface] || TYPEFACES.default;
  const sizeKey = typeface.forceXLarge ? "xlarge" : prefs.fontSize || "medium";
  const fontSize = FONT_SIZES[sizeKey] || FONT_SIZES.medium;
  const spacing = TEXT_SPACINGS[prefs.textSpacing] || TEXT_SPACINGS.normal;
  const tint = BACKGROUND_TINTS[prefs.backgroundTint] || BACKGROUND_TINTS.none;
  const isTelugu = String(language || "").toLowerCase().startsWith("te");
  // A long book (over 100 pages) is set like a book page in either reading mode:
  // 1.25rem at 1.9 line height on a 65-character measure, rather than the big
  // picture-book type. Telugu is a step smaller at 1.7.
  const bookSetting = longForm;
  const longSizes = LONG_FORM_SIZES[isTelugu ? "te" : "default"];
  // A classroom page keeps its big, clear type — except a long Telugu book,
  // whose script needs a smaller default (and whose A- / A+ must still work).
  const className =
    classroom && !(bookSetting && isTelugu)
      ? "rs-text text-[26px] md:text-[32px] text-foreground"
      : bookSetting
        ? `rs-text ${longSizes[sizeKey] || longSizes.medium} text-foreground`
        : `rs-text ${fontSize.className} text-foreground`;
  const style = {
    lineHeight: bookSetting ? (isTelugu ? 1.7 : 1.9) : spacing.lineHeight,
  };
  if (tint.color) {
    style.backgroundColor = tint.color;
    style.padding = "1rem";
    style.borderRadius = "0.75rem";
  }
  const letterSpacing = spacing.letterSpacing || (typeface.wideSpacing ? "0.07em" : null);
  const wordSpacing = spacing.wordSpacing || (typeface.wideSpacing ? "0.14em" : null);
  if (letterSpacing) style.letterSpacing = letterSpacing;
  if (wordSpacing) style.wordSpacing = wordSpacing;
  style.fontFamily = typeface.fontFamily;
  style.maxWidth = "65ch";
  style.marginLeft = "auto";
  style.marginRight = "auto";
  return { className, style };
}

// Whether reduced-motion mode should be active. True when the reader turned it
// on OR the device asks for it (respected by default).
export function isReducedMotion(pref = false) {
  if (pref) return true;
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}