// Library filtering for the book catalogue: canonical themes, age bands,
// reading-length bands and URL-synced filter state. Everything reads from real
// Book records — theme_tags when an admin has set them, otherwise the book's
// free-text `themes` are mapped onto the canonical list so no title is ever
// filtered out of the library.

import { digitalPrice, isBookFree } from "@/lib/bookPricing";
import { bandById, recordAgeRange } from "@/lib/ageBands";
import { matchesLevelBands } from "@/lib/readingLevels";
import { bookInLanguage } from "@/lib/languages";

export const THEME_ORDER = [
  "kindness",
  "sharing",
  "empathy",
  "friendship",
  "courage",
  "patience",
  "manners",
  "feelings",
  "bedtime",
  "school",
  "family",
  "nature",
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
  bedtime: ["bedtime", "bed time", "sleep", "night", "goodnight", "slumber", "yawn", "nap", "dream"],
  school: ["school", "teacher", "class", "first day", "homework", "playground", "lesson"],
  family: ["family", "mum", "mom", "mother", "dad", "father", "grandma", "grandpa", "sibling", "brother", "sister", "parent", "home"],
  nature: ["nature", "forest", "river", "garden", "tree", "animal", "season", "weather", "ocean", "sea", "mountain", "flower"],
  curiosity: ["curios", "wonder", "growth mindset", "discover", "question", "clever", "learning"],
  safety: ["safety", "safe", "stranger", "body", "online"],
  teamwork: ["team", "together", "community", "help", "cooperat"],
  "self-worth": ["self-worth", "self worth", "confidence", "self-esteem", "belong", "identity"],
  perseverance: ["persever", "hard work", "determin", "grit", "never give up", "resilien", "practice"],
  apologies: ["apolog", "sorry", "forgive"],
  responsibility: ["responsib", "leader", "leadership", "honest", "duty"],
  imagination: ["imagin", "creativ", "dream", "pretend"],
};

// The bands themselves live in one place (src/lib/ageBands.js) and are re-exported
// here, so every existing import keeps working while nothing can drift.
export { AGE_BANDS, AGE_BAND_IDS, AGE_BAND_LABELS, ageText, bandsForRecord } from "@/lib/ageBands";

export const ageBand = bandById;

// Skills are read from the data each book already carries: its reading level,
// its themes and (when an admin has set them) explicit skill tags.
const SEL_THEMES = [
  "feelings",
  "friendship",
  "empathy",
  "kindness",
  "courage",
  "patience",
  "manners",
  "sharing",
  "self-worth",
  "apologies",
  "teamwork",
  "responsibility",
];

const STEM_WORDS = [
  "science",
  "stem",
  "maths",
  "math",
  "space",
  "planet",
  "invention",
  "inventor",
  "engineer",
  "nature",
  "animal",
  "weather",
  "experiment",
];

const CREATIVE_WORDS = ["imagination", "creativ", "art", "craft", "music", "paint", "draw", "story"];

export const SKILLS = [
  {
    id: "early-reading",
    label: "Early reading",
    match: (book) => {
      const level = String(book?.readingLevel || "").toLowerCase();
      if (level.includes("pre-reader") || level.includes("early reader") || level.includes("beginning reader"))
        return true;
      const range = ageRangeOf(book);
      return !!range && range[1] <= 8;
    },
  },
  {
    id: "social-emotional",
    label: "Social-emotional",
    match: (book) => themeTags(book).some((t) => SEL_THEMES.includes(t)),
  },
  {
    id: "safety",
    label: "Safety",
    match: (book) => themeTags(book).includes("safety"),
  },
  {
    id: "stem",
    label: "STEM",
    match: (book) => {
      const text = String(book?.themes || "").toLowerCase();
      return STEM_WORDS.some((w) => text.includes(w)) || (Array.isArray(book?.skill_tags) && book.skill_tags.includes("stem"));
    },
  },
  {
    id: "creativity",
    label: "Creativity",
    match: (book) =>
      themeTags(book).includes("imagination") ||
      CREATIVE_WORDS.some((w) => String(book?.themes || "").toLowerCase().includes(w)),
  },
];

// Formats a book record can actually prove it has — each reads a field the
// record already carries, so a format chip is never a promise the book cannot
// keep. A Kindle edition is only claimed from the book's own Kindle link.
export const FORMATS = [
  { id: "read-along", label: "Read-along", match: (book) => book?.readAlongEnabled !== false },
  {
    id: "printable",
    label: "Printable",
    match: (book) => String(book?.category || "").toLowerCase() === "coloring book",
  },
  { id: "paperback", label: "Paperback", match: (book) => String(book?.amazon_url || "").trim() !== "" },
  { id: "kindle", label: "Kindle", match: (book) => String(book?.kindle_url || "").trim() !== "" },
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

export const ageRangeOf = recordAgeRange;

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
  {
    ages = [],
    themes = [],
    lengths = [],
    series = [],
    categories = [],
    prices = [],
    skills = [],
    formats = [],
    levels = [],
    languages = [],
    query = "",
  } = {}
) {
  const q = query.trim().toLowerCase();
  const selectedAges = ages.map(ageBand).filter(Boolean);
  const selectedSkills = skills.map((id) => SKILLS.find((s) => s.id === id)).filter(Boolean);
  const selectedFormats = formats.map((id) => FORMATS.find((s) => s.id === id)).filter(Boolean);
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
    if (levels.length && !matchesLevelBands(book.reading_level, levels)) return false;
    if (themes.length && !matchesAny(themeTags(book), themes)) return false;
    if (selectedSkills.length && !selectedSkills.some((s) => s.match(book))) return false;
    if (selectedFormats.length && !selectedFormats.some((s) => s.match(book))) return false;
    if (languages.length && !languages.some((id) => bookInLanguage(book, id))) return false;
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
        book.readingLevel,
        book.description,
        book.short_description,
        book.long_description,
        book.lesson_learned,
        // A child asks for a story by its character, so the names an admin has
        // recorded are searchable alongside the title, author and theme.
        Array.isArray(book.character_names) ? book.character_names.join(" ") : "",
        Array.isArray(book.vocabulary_words) ? book.vocabulary_words.join(" ") : "",
        themeTags(book).map(themeLabel).join(" "),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      // Every word has to appear somewhere, in any order, so "pillow bunny"
      // finds "Bunny's Calm Pillow" just as "bunny pillow" does.
      const words = q.split(/\s+/).filter(Boolean);
      if (!words.every((word) => haystack.includes(word))) return false;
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

// A series book's volume and story number as numbers, or null when the record
// does not carry one. Reading order inside a series is volume first, then the
// story's own number, so a volume-1 story is never followed by a volume-6 one.
export function volumeNumber(book) {
  const n = Number(book?.volume);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function storyNumber(book) {
  const n = Number(book?.series_number);
  return Number.isFinite(n) ? n : null;
}

// Sort books inside a series: volume, then story number, then title. A book
// with no volume is listed after the numbered volumes.
export function sortSeriesBooks(books) {
  return [...books].sort((a, b) => {
    const av = volumeNumber(a);
    const bv = volumeNumber(b);
    if (av !== bv) {
      if (av === null) return 1;
      if (bv === null) return -1;
      return av - bv;
    }
    const an = storyNumber(a);
    const bn = storyNumber(b);
    if (an !== bn) {
      if (an === null) return 1;
      if (bn === null) return -1;
      return an - bn;
    }
    return String(a.title || "").localeCompare(String(b.title || ""));
  });
}