// Single source of truth for the reader's scene themes.
//
// Consumed by BOTH sides of the app:
//   - backend:  base44/shared/bookPageHtml.ts (generated reader / print HTML)
//   - frontend: src/lib/readerThemes.js (the live page-by-page reader)
//
// Deliberately dependency-free: it is inlined into the frontend bundle and the
// backend function bundle alike, so it must not import anything.

export interface SceneTheme {
  bg: string;
  border: string;
  accent: string;
  label: string;
}

// Scene mood themes — each maps to a background gradient, border and accent
// color. Key order is the order the generated `.theme-*` CSS rules are emitted.
export const SCENE_THEMES: Record<string, SceneTheme> = {
  bedtime: { bg: "linear-gradient(135deg, #EDE7F6 0%, #E8EAF6 100%)", border: "#7E57C2", accent: "#5E35B1", label: "Bedtime" },
  adventure: { bg: "linear-gradient(135deg, #FFF3E0 0%, #FFE0B2 100%)", border: "#E9A23B", accent: "#D4842A", label: "Adventure" },
  nature: { bg: "linear-gradient(135deg, #E8F5E9 0%, #F1F8E9 100%)", border: "#4CAF50", accent: "#388E3C", label: "Nature" },
  learning: { bg: "linear-gradient(135deg, #E0F7FA 0%, #E1F5FE 100%)", border: "#2D6A6A", accent: "#1A4D4D", label: "Learning" },
  calm: { bg: "linear-gradient(135deg, #E8F0FE 0%, #F0E8FE 100%)", border: "#6B7FB3", accent: "#4A5F9F", label: "Calm" },
  default: { bg: "linear-gradient(135deg, #FAF9F5 0%, #F5F0E8 100%)", border: "#2D6A6A", accent: "#1C2B2A", label: "Story" },
};

export const DEFAULT_SCENE_THEME = "default";

export function getSceneTheme(themeName: string): SceneTheme {
  return SCENE_THEMES[themeName] || SCENE_THEMES[DEFAULT_SCENE_THEME];
}

// Pick a scene theme from page text keywords. First match wins, so rule order
// is meaningful (e.g. "adventure" is tested before "learning").
export function pickSceneTheme(text: string): string {
  const t = (text || "").toLowerCase();
  if (/sleep|dream|night|bed|calm|rest|quiet|peaceful|moon|star|lullaby|cozy/.test(t)) return "bedtime";
  if (/adventure|explore|journey|discover|brave|quest|map|treasure|sail|climb/.test(t)) return "adventure";
  if (/tree|forest|garden|flower|bird|animal|nature|leaf|river|mountain|bunny|rabbit|bear/.test(t)) return "nature";
  if (/learn|school|count|alphabet|shape|color|puzzle|think|wonder|discover|mind/.test(t)) return "learning";
  if (/happy|smile|laugh|play|fun|joy|friend|share|kind|love|heart/.test(t)) return "calm";
  return DEFAULT_SCENE_THEME;
}

// The `.theme-*` rules the generated reader HTML embeds, derived from the same
// config the live reader renders from.
export function sceneThemeCss(): string {
  return Object.entries(SCENE_THEMES)
    .map(([name, t]) => `  .theme-${name} { --theme-border: ${t.border}; --theme-accent: ${t.accent}; background: ${t.bg}; }`)
    .join("\n");
}