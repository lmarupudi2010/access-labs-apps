import { isColoringType } from "./bookType.js";
import { COLORING_BOOKS, coloringPackPagePath } from "./coloringPilot.js";
import { coloringShortPath } from "./coloringQr.js";

// Printed coloring QRs historically used /read/{slug}. That door must open the
// on-screen coloring experience, not the narrated reader. Two pilot packs keep
// their own page pictures under /coloring-packs; every other coloring book uses
// /color/{slug}/{page}.

// Printed codes are permanent. A coloring book that was renamed after its pages
// were printed still carries the old address on paper, so the /read door maps
// that old address to the book it was printed for. Folder 571's Feelings
// Coloring Book was printed as "my-feelings-coloring-book"; that address now
// belongs to a different, later book (folder 1004), which keeps its own page and
// canvas addresses (/books/my-feelings-coloring-book, /color/…).
export const LEGACY_PRINTED_COLORING_SLUGS = {
  "my-feelings-coloring-book": "feelings-coloring-book",
};

export function legacyColoringSlug(slug) {
  const key = String(slug || "").trim().toLowerCase();
  return LEGACY_PRINTED_COLORING_SLUGS[key] || "";
}

function pageNumberFrom(search, fallback = 1) {
  const raw = Number(new URLSearchParams(search || "").get("page"));
  if (Number.isInteger(raw) && raw >= 1) return raw;
  return fallback;
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Match a catalogue coloring book to an on-screen pilot pack by catalog number,
// pack slug, or title (with or without a trailing "Coloring Book").
export function findPilotForBook(book) {
  if (!book) return null;
  const catalog = String(book.catalogNumber || book.catalog_number || "").trim().toUpperCase();
  const slug = normalize(book.slug);
  const title = normalize(book.title);
  return (
    COLORING_BOOKS.find((pack) => {
      if (pack.catalogNumber && catalog && pack.catalogNumber.toUpperCase() === catalog) return true;
      if (slug === normalize(pack.slug) || slug.startsWith(`${normalize(pack.slug)} `)) return true;
      if (slug === normalize(`${pack.slug}-coloring-book`)) return true;
      const packTitle = normalize(pack.title);
      const packTitleShort = normalize(String(pack.title || "").replace(/\s+coloring book$/i, ""));
      return title === packTitle || title === packTitleShort || title.startsWith(`${packTitleShort} `);
    }) || null
  );
}

// Where a coloring-book scan should land. Returns "" when the book is not a
// coloring book (activity workbooks keep the ordinary /read hand-off).
export function onlineColoringPathForBook(book, search = "") {
  if (!isColoringType(book)) return "";
  const page = pageNumberFrom(search, 1);
  const pilot = findPilotForBook(book);
  if (pilot) return coloringPackPagePath(pilot.slug, page);
  const key = book.slug || book.id;
  if (!key) return "";
  return coloringShortPath(book, page);
}