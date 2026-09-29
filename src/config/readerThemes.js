// Scene themes for the live reader — the frontend side of the shared theme
// config. The generated reader/print HTML uses the same palette from its own
// copy at base44/shared/themeConfig.ts (frontend code cannot import from
// base44/, and backend functions cannot bundle from src/), so the two files
// must be kept in step: change a color here and make the same change there.

export const READER_THEMES = {
  bedtime: {
    bg: "linear-gradient(135deg, #EDE7F6 0%, #E8EAF6 100%)",
    border: "#7E57C2",
    accent: "#5E35B1",
    label: "Bedtime",
  },
  adventure: {
    bg: "linear-gradient(135deg, #FFF3E0 0%, #FFE0B2 100%)",
    border: "#E9A23B",
    accent: "#D4842A",
    label: "Adventure",
  },
  nature: {
    bg: "linear-gradient(135deg, #E8F5E9 0%, #F1F8E9 100%)",
    border: "#4CAF50",
    accent: "#388E3C",
    label: "Nature",
  },
  learning: {
    bg: "linear-gradient(135deg, #E0F7FA 0%, #E1F5FE 100%)",
    border: "#2D6A6A",
    accent: "#1A4D4D",
    label: "Learning",
  },
  calm: {
    bg: "linear-gradient(135deg, #E8F0FE 0%, #F0E8FE 100%)",
    border: "#6B7FB3",
    accent: "#4A5F9F",
    label: "Calm",
  },
  default: {
    bg: "linear-gradient(135deg, #FAF9F5 0%, #F5F0E8 100%)",
    border: "#2D6A6A",
    accent: "#1C2B2A",
    label: "Story",
  },
};

export const DEFAULT_SCENE_THEME = "default";

export function getSceneTheme(themeName) {
  return READER_THEMES[themeName] || READER_THEMES[DEFAULT_SCENE_THEME];
}

// Pick a theme based on page text keywords. First match wins, so rule order is
// meaningful (e.g. "adventure" is tested before "learning").
export function pickSceneTheme(text) {
  const t = (text || "").toLowerCase();
  if (/sleep|dream|night|bed|calm|rest|quiet|peaceful|moon|star|lullaby|cozy/.test(t)) return "bedtime";
  if (/adventure|explore|journey|discover|brave|quest|map|treasure|sail|climb/.test(t)) return "adventure";
  if (/tree|forest|garden|flower|bird|animal|nature|leaf|river|mountain|bunny|rabbit|bear/.test(t)) return "nature";
  if (/learn|school|count|alphabet|shape|color|puzzle|think|wonder|discover|mind/.test(t)) return "learning";
  if (/happy|smile|laugh|play|fun|joy|friend|share|kind|love|heart/.test(t)) return "calm";
  return DEFAULT_SCENE_THEME;
}

// Extract the full page text from a reader page object for theme detection.
export function pageThemeName(page) {
  if (!page) return DEFAULT_SCENE_THEME;
  const text = (page.paragraphs || [])
    .flatMap((p) => p.sentences || [])
    .join(" ");
  return pickSceneTheme(text);
}