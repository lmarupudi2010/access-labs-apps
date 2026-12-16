// Shared vocabulary for the picture-book publishing module: the seven files an
// edition carries, the status pill colours, and the small formatters the screens
// use. One list, so the editor, the read-only archive and the history timeline
// can never name a field differently.

export const PICTURE_BOOK_FILES = [
  { key: "cover_wrap_pdf", label: "Cover wrap (PDF)" },
  { key: "front_cover", label: "Front cover (image)" },
  { key: "kindle_cover", label: "Kindle cover (image)" },
  { key: "interior_pdf", label: "Interior (PDF)" },
  { key: "complete_book_pdf", label: "Complete book (PDF)" },
  { key: "parents_teachers_guide", label: "Parents & teachers guide (PDF)" },
  { key: "read_along_page", label: "Read-along page (HTML)" },
];

export const PICTURE_BOOK_STATUS_OPTIONS = ["draft", "ready", "published"];

export function fileLabel(key) {
  const found = PICTURE_BOOK_FILES.find((file) => file.key === key);
  return found ? found.label : String(key || "");
}

export const STATUS_STYLES = {
  draft: "border-border bg-muted text-muted-foreground",
  ready: "border-accent/40 bg-accent/20 text-foreground",
  published: "border-primary/25 bg-primary/10 text-primary",
  archived: "border-border bg-muted text-muted-foreground",
};

// A date an editor can scan: 14 December 2026, 10:18.
export function formatWhen(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDay(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

// History rows store whole URLs; the timeline shows the file name so a long
// storage address does not swamp the entry.
export function shortValue(value) {
  const text = String(value || "").trim();
  if (!text) return "—";
  if (text.length <= 64) return text;
  const parts = text.split("/");
  const tail = parts[parts.length - 1] || text;
  return tail.length > 56 ? `${tail.slice(0, 56)}…` : tail;
}