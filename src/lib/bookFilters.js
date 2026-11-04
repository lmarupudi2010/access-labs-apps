// Library filtering for the book catalogue: canonical themes, age bands,
// reading-length bands and URL-synced filter state. Everything reads from real
// Book records — theme_tags when an admin has set them, otherwise the book's
// free-text `themes` are mapped onto the canonical list so no title is ever
// filtered out of the library.

import { digitalPrice, isBookFree } from "@/lib/bookPricing";

export const THEME_ORDER = [
  "kindness",
  "sharing",
  "empathy",
  "friendship",
  "courage",
  "patience",
  "manners",
  "feelings",
  "curiosity",
  "safety",
  "teamwork",
  "self-worth",
  "perseverance",
  "apologies",
  "responsibility",
  "imagination",
];

const THEME_LABELS = { "self-worth": "Self-worth" };

const THEME_KEYWORDS = {
  kindness: ["kind"],
  sharing: ["shar"],
  empathy: ["empath", "compassion", "caring", "gentle"],
  friendship: ["friend"],
  courage: ["courage", "brave", "facing fear"],
  patience: ["patien", "waiting"],
  manners: ["manner", "polite", "respect"],
  feelings: ["feeling", "emotion", "anger", "sad", "worry", "calm"],
  curiosity: ["curios", "wonder", "growth mindset", "discover", "question", "clever", "learning"],
  safety: ["safety", "safe", "stranger", "body", "online"],
  teamwork: ["team", "together", "community", "help", "cooperat"],
  "self-worth": ["self-worth", "self worth", "confidence", "self-esteem", "belong", "identity"],
  perseverance: ["persever", "hard work", "determin", "grit", "never give up", "resilien", "practice"],
  apologies: ["apolog", "sorry", "forgive"],
  responsibility: ["responsib", "leader", "leadership", "honest", "duty"],
  imagination: ["imagin", "creativ", "dream", "pretend"],
};

export const AGE_BANDS = [
  { id: "3-4", label: "Ages 3–4", min: 3, max: 4 },
  { id: "5-6", label: "Ages 5–6", min: 5, max: 6 },
  { id: "7-8", label: "Ages 7–8", min: 7, max: 8 },
  { id: "9-10", label: "Ages 9–10", min: 9, max: 10 },
];

export const CATEGORY_ORDER = [
  "Picture Book",
  "Chapter Book",
  "Coloring Book",
  "Book Collection",
  "Anthology",
  "Guide",
];

// Price bands for the library grid. They read the same digital price the card
// shows (the read-along edition), and "Collections" is a book that belongs to a
// series.
export const PRICE_FILTERS = [
  { id: "free", label: "Free", match: (book) => isBookFree(book) },
  { id: "under5", label: "Under $5", match: (book) => !isBookFree(book) && digitalPrice(book).usd < 5 },
  {
    id: "5-10",
    label: "$5 – $10",
    match: (book) => {
      if (isBookFree(book)) return false;
      const price = digitalPrice(book).usd;
      return price >= 5 && price <= 10;
    },
  },
  { id: "collections", label: "Collections", match: (book) => String(book?.series || "").trim() !== "" },
];

export const BOOK_SORTS = [
  { id: "newest", label: "Newest" },
  { id: "price-asc", label: "Price: Low to High" },
  { id: "az", label: "A – Z" },
];

export const LENGTH_BANDS = [
  { id: "u5", label: "Under 5 min", match: (m) => m > 0 && m < 5 },
  { id: "5-10", label: "5–10 min", match: (m) => m >= 5 && m <= 10 },
  { id: "10+", label: "10+ min", match: (m) => m > 10 },
];

export function themeLabel(slug) {
  if (!slug) return "";
  return THEME_LABELS[slug] || slug.charAt(0).toUpperCase() + slug.slice(1);
}

// [min, max] ages from the numeric fields, falling back to the "Ages 3-7" text.
export function ageRangeOf(book) {
  const min = Number(book?.age_min);
  const max = Number(book?.age_max);
  if (Number.isFinite(min) && Number.isFinite(max) && min > 0 && max >= min) return [min, max];
  const text = String(book?.ageRange || "");
  const pair = text.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/i);
  if (pair) return [Number(pair[1]), Number(pair[2])];
  const plus = text.match(/(\d+)\s*\+/);
  if (plus) return [Number(plus[1]), 12];
  return null;
}

export function ageText(book) {
  const range = ageRangeOf(book);
  if (range) return `Ages ${range[0]}–${range[1]}`;
  return "";
}

export function readingMinutes(book) {
  const n = Number(book?.reading_time_minutes);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Canonical theme slugs for a book: stored tags when present, otherwise derived
// from the free-text themes.
export function themeTags(book) {
  const stored = Array.isArray(book?.theme_tags)
    ? book.theme_tags.filter((t) => THEME_ORDER.includes(t))
    : [];
  if (stored.length) return THEME_ORDER.filter((t) => stored.includes(t));
  const text = String(book?.themes || "").toLowerCase();
  if (!text) return [];
  return THEME_ORDER.filter((slug) => (THEME_KEYWORDS[slug] || []).some((k) => text.includes(k)));
}

export function bookPath(book) {
  return `/books/${book?.slug || book?.id || ""}`;
}

export function readAlongPath(book) {
  return `/read-along/${book?.id || ""}`;
}

function matchesAny(list, ids) {
  return ids.length === 0 || ids.some((id) => list.includes(id));
}

// Filter a list of books. Empty selections mean "no restriction".
export function filterBooks(
  books,
  { ages = [], themes = [], lengths = [], series = [], categories = [], prices = [], query = "" } = {}
) {
  const q = query.trim().toLowerCase();
  const selectedAges = ages
    .map((id) => AGE_BANDS.find((b) => b.id === id))
    .filter(Boolean);
  const selectedLengths = lengths
    .map((id) => LENGTH_BANDS.find((b) => b.id === id))
    .filter(Boolean);

  return books.filter((book) => {
    if (selectedAges.length) {
      const range = ageRangeOf(book);
      if (!range) return false;
      const overlaps = selectedAges.some((band) => range[0] <= band.max && range[1] >= band.min);
      if (!overlaps) return false;
    }
    if (themes.length && !matchesAny(themeTags(book), themes)) return false;
    if (categories.length && !categories.includes(String(book.category || ""))) return false;
    if (prices.length) {
      const bands = prices.map((id) => PRICE_FILTERS.find((b) => b.id === id)).filter(Boolean);
      if (bands.length && !bands.some((band) => band.match(book))) return false;
    }
    if (selectedLengths.length) {
      const minutes = readingMinutes(book);
      if (!minutes) return false;
      if (!selectedLengths.some((band) => band.match(minutes))) return false;
    }
    if (series.length) {
      const slug = book.series || "";
      const name = book.seriesName || "";
      if (!series.includes(slug) && !series.includes(name)) return false;
    }
    if (q) {
      const haystack = [
        book.title,
        book.author,
        book.category,
        book.series,
        book.seriesName,
        book.themes,
        book.ageRange,
        book.description,
        book.short_description,
        themeTags(book).map(themeLabel).join(" "),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

// Grid order: newest first by default, or by price / title.
export function sortBooks(books, sort = "newest") {
  const list = [...books];
  if (sort === "price-asc") {
    return list.sort(
      (a, b) =>
        digitalPrice(a).usd - digitalPrice(b).usd ||
        String(a.title || "").localeCompare(String(b.title || ""))
    );
  }
  if (sort === "az") {
    return list.sort((a, b) => String(a.title || "").localeCompare(String(b.title || "")));
  }
  return list.sort(
    (a, b) => new Date(b.created_date || 0).getTime() - new Date(a.created_date || 0).getTime()
  );
}

// Sort books inside a series by series_number, then title.
export function sortSeriesBooks(books) {
  return [...books].sort((a, b) => {
    const an = Number(a.series_number);
    const bn = Number(b.series_number);
    if (Number.isFinite(an) && Number.isFinite(bn) && an !== bn) return an - bn;
    if (Number.isFinite(an) && !Number.isFinite(bn)) return -1;
    if (!Number.isFinite(an) && Number.isFinite(bn)) return 1;
    return String(a.title || "").localeCompare(String(b.title || ""));
  });
}