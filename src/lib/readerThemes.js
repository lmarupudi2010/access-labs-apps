// Reader theme entry point. The theme config itself lives in src/config/ —
// this module only re-exports it so existing imports keep working, and stays
// the single import path the reader uses.
export {
  READER_THEMES,
  DEFAULT_SCENE_THEME,
  getSceneTheme,
  pickSceneTheme,
  pageThemeName,
} from "@/config/readerThemes";