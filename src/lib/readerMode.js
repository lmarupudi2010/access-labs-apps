// Which reading mode a story was last opened in, kept per book on the device.
// The chooser is still shown every time a story is opened; remembering the last
// choice lets it be offered again as the default and keeps the mode stable
// across a reload, so a page turn never has to ask which mode is active.
const KEY = (bookId) => `accesslabs:reader-mode:${bookId || "book"}`;

export const READER_MODES = [
  { id: "readToMe", label: "Read for Me", short: "For me" },
  { id: "readByMyself", label: "Read by Myself", short: "Myself" },
];

export function modeLabel(mode, short = false) {
  const found = READER_MODES.find((m) => m.id === mode);
  if (!found) return "";
  return short ? found.short : found.label;
}

export function readSavedMode(bookId) {
  try {
    const value = window.localStorage.getItem(KEY(bookId));
    return READER_MODES.some((m) => m.id === value) ? value : null;
  } catch {
    return null;
  }
}

export function saveMode(bookId, mode) {
  try {
    if (bookId && mode) window.localStorage.setItem(KEY(bookId), mode);
  } catch {
    // Storage disabled: the choice still holds for this reading session.
  }
}