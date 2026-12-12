// Library filtering for the book catalogue: canonical themes, age bands,
// reading-length bands and URL-synced filter state. Everything reads from real
// Book records — theme_tags when an admin has set them, otherwise the book's
// free-text `themes` are mapped onto the canonical list so no title is ever
// filtered out of the library.

import { digitalPrice, isBookFree } from "@/lib/bookPricing";
import { AGE_BANDS, bandById, bandForLowestAge, recordAgeRange } from "@/lib/ageBands";
import { levelName, matchesLevelBands } from "@/lib/readingLevels";
import { matchesStages } from "@/lib/levelBands";
import { bookInLanguage, bookLanguages, languageLabel } from "@/lib/languages";
import { isColoringBook } from "@/lib/coloringBooks";
import {
  BOOK_TYPE_ORDER,
  bookMatchesCategory,
  bookTypeLabel,
  bookTypeOf,
  isBundleType,
  isNonFictionType,
  isPrintableType,
  isStoryType,
} from "@/lib/bookType";
import { categoryLabel } from "@/lib/categoryLabels";
import { catalogSearchBits } from "@/lib/bookSearchText";

// Fiction and non-fiction, read from the book's own type: only Non-Fiction is
// factual, and Storybook, Novel and Bundle/Collection are stories. A coloring book
// or an activity workbook is neither, so it never appears in a fiction listing.
export const GENRES = [
  { id: "fiction", label: "Stories" },
  { id: "non-fiction", label: "Non-fiction" },
];

export function isNonFiction(book) {
  return isNonFictionType(book);
}

export function bookInGenre(book, genre) {
  if (genre === "non-fiction") return isNonFictionType(book);
  if (genre === "fiction") return isStoryType(book);
  return true;
}

// Whether a book's own age range really covers one exact age: a book for ages
// 3–7 is offered to a five-year-old, while a book for 8–12 is not. A book that
// states no age at all cannot prove the fit, so it is left out of an exact-age
// view rather than being guessed into it.
export function bookFitsAge(book, age) {
  const range = recordAgeRange(book);
  if (!range) return false;
  return range[0] <= age && range[1] >= age;
}

// The library's one reading shelf. Stories is storybooks and novels. Collections
// have their own filter, so they are not listed again as stories. Non-fiction
// is the Non-Fiction type alone. "both" is those two sets together. Coloring
// books and activity workbooks sit in none of these.
export const FICTION_TYPES = ["Storybook", "Novel"];

export function bookInTab(book, tab) {
  const story = isStoryType(book) && !isBundleType(book);
  const factual = isNonFictionType(book);
  if (tab === "fiction") return story;
  if (tab === "non-fiction") return factual;
  if (tab === "both") return story || factual;
  return true;
}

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
export {
  AGE_BANDS,
  AGE_BAND_IDS,
  AGE_BAND_LABELS,
  ageText,
  bandsForRecord,
  bandForLowestAge,
} from "@/lib/ageBands";

export const ageBand = bandById;

// The site line says "for ages 3 to 12", so the two bands either side of it are
// offered only while the shelf really holds titles in them: a band needs at
// least this many published books, otherwise it is hidden.
export const MIN_BAND_ITEMS = 5;

// How many published books sit in each band. A book counts in the one band its
// lowest age falls in, exactly as the filter matches it.
export function ageBandCounts(books) {
  const counts = Object.fromEntries(AGE_BANDS.map((band) => [band.id, 0]));
  for (const book of books || []) {
    const id = bandForLowestAge(book);
    if (id) counts[id] += 1;
  }
  return counts;
}

// The bands worth offering: every one the catalogue fills with at least
// MIN_BAND_ITEMS books.
export function ageBandsFor(books) {
  const counts = ageBandCounts(books);
  // The top band is always offered: a library that holds even one title for
  // teens and adults must let a parent reach it.
  return AGE_BANDS.filter((band) => band.id === "13+" || counts[band.id] >= MIN_BAND_ITEMS);
}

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
  // Only a story has a reader to offer.
  {
    id: "read-along",
    label: "Read-along",
    match: (book) => isStoryType(book) && book?.readAlongEnabled !== false,
  },
  {
    id: "printable",
    label: "Printable",
    match: (book) => isPrintableType(book),
  },
  { id: "paperback", label: "Paperback", match: (book) => String(book?.amazon_url || "").trim() !== "" },
  { id: "kindle", label: "Kindle", match: (book) => String(book?.kindle_url || "").trim() !== "" },
];

// The library's category filter is the book type, in its one canonical order.
export const CATEGORY_ORDER = BOOK_TYPE_ORDER;

// Price options for the library grid. They read the same digital price the card
// shows (the edition on sale today), and "Collections" is a book that belongs to
// a series.
const BASE_PRICE_FILTERS = [
  { id: "free", label: "Free", match: (book) => isBookFree(book) },
  { id: "collections", label: "Collections", match: (book) => String(book?.series || "").trim() !== "" },
];

// Links shared before the options followed the catalogue still filter correctly.
const LEGACY_PRICE_FILTERS = [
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
];

export const PRICE_FILTERS = [BASE_PRICE_FILTERS[0]];

// One option per price a book is actually sold at today, built from the
// catalogue itself: Free, then the distinct recorded Book.price values. A new
// price appears by itself the day a book carries it, so no option can lead to an
// empty grid and no price in the catalogue can be missing.
export function priceOptions(books) {
  const prices = new Set();
  for (const book of books || []) {
    if (isBookFree(book)) continue;
    const usd = Number(digitalPrice(book).usd) || 0;
    if (usd > 0) prices.add(usd.toFixed(2));
  }
  return [
    BASE_PRICE_FILTERS[0],
    ...Array.from(prices)
      .sort((a, b) => Number(a) - Number(b))
      .map((price) => ({ id: `price-${price}`, label: `$${price}` })),
  ];
}

// The filter behind one price id: a recorded price ("price-10.00"), one of the
// fixed options, or an older band carried by a shared link.
export function priceFilterOf(id) {
  const known = [...BASE_PRICE_FILTERS, ...LEGACY_PRICE_FILTERS].find((band) => band.id === id);
  if (known) return known;
  const exact = String(id || "").match(/^price-(\d+(?:\.\d+)?)$/);
  if (!exact) return null;
  const target = Number(exact[1]);
  return {
    id,
    label: `$${target.toFixed(2)}`,
    match: (book) => !isBookFree(book) && Math.abs(Number(digitalPrice(book).usd) - target) < 0.005,
  };
}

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

// Read-aloud time in minutes: the record's own figure when it has one,
// otherwise its word count at a family pace of 150 words a minute. Zero when
// the record carries neither, and every chip that shows it is then left out.
export function readingMinutes(book) {
  const n = Number(book?.reading_time_minutes);
  if (Number.isFinite(n) && n > 0) return Math.round(n);
  const words = Number(book?.word_count);
  return Number.isFinite(words) && words > 0 ? Math.round(words / 150) : 0;
}

// Canonical theme slugs for a book: stored tags when present, otherwise derived
// from the free-text themes.
function rawThemeTags(book) {
  return Array.isArray(book?.theme_tags) ? book.theme_tags.map((tag) => String(tag)) : [];
}

export function themeTags(book) {
  const raw = rawThemeTags(book);
  const stored = raw.filter((tag) => THEME_ORDER.includes(tag));
  let tags;
  if (stored.length) tags = THEME_ORDER.filter((tag) => stored.includes(tag));
  else {
    const text = String(book?.themes || "").toLowerCase();
    tags = text
      ? THEME_ORDER.filter((slug) => (THEME_KEYWORDS[slug] || []).some((word) => text.includes(word)))
      : [];
  }
  // A bedtime tag counts even when the book also carries another theme.
  if (raw.some((tag) => tag.toLowerCase().includes("bedtime")) && !tags.includes("bedtime")) {
    tags = [...tags, "bedtime"];
  }
  return tags;
}

function themeTextMentionsBedtime(book) {
  const text = String(book?.themes || "").toLowerCase();
  if (!text) return false;
  return THEME_KEYWORDS.bedtime.some((word) => text.includes(word));
}

function isPanchatantraBook(book) {
  const blob = [book?.title, book?.series, book?.seriesName, book?.themes]
    .map((value) => String(value || "").toLowerCase())
    .join(" ");
  return blob.includes("panchatantra");
}

// New series numbered 620 and up. A book still has to be a bedtime or
// Panchatantra story; the number alone does not put it on the tab.
function isSeriesFrom620(book) {
  const order = Number(book?.sortOrder);
  const number = Number(book?.series_number);
  return (Number.isFinite(order) && order >= 620) || (Number.isFinite(number) && number >= 620);
}

function hasBedtimeSignal(book) {
  const tags = themeTags(book);
  const saved = rawThemeTags(book).filter((tag) => THEME_ORDER.includes(tag));
  if (tags.includes("bedtime")) return true;
  if (!saved.length && themeTextMentionsBedtime(book)) return true;
  if (isPanchatantraBook(book)) return true;
  if (isSeriesFrom620(book) && (tags.includes("bedtime") || isPanchatantraBook(book) || (!saved.length && themeTextMentionsBedtime(book)))) {
    return true;
  }
  return false;
}

// One theme for each Start here age group. A choice keeps books whose lowest
// age sits in that group and whose theme tag or theme text matches.
export const AGE_THEME_SETS = [
  { id: "0-3-family", label: "Family · ages 0–3", min: 0, max: 3, theme: "family" },
  { id: "3-5-kindness", label: "Kindness · ages 3–5", min: 3, max: 5, theme: "kindness" },
  { id: "5-7-courage", label: "Courage · ages 5–7", min: 5, max: 7, theme: "courage" },
  { id: "7-curiosity", label: "Curiosity · ages 7+", min: 7, max: 99, theme: "curiosity" },
];

export function ageThemeById(id) {
  if (!id) return null;
  return AGE_THEME_SETS.find((set) => set.id === id) || null;
}

// Stories menu age bands. These are exact lowest-age ranges, not the site's
// 0–2 / 3–5 / 6–8 bands, so a link for ages 0–3 is not folded into 0–2.
export const STORY_AGE_BANDS = [
  { id: "0-3", label: "Ages 0–3", min: 0, max: 3 },
  { id: "3-5", label: "Ages 3–5", min: 3, max: 5 },
  { id: "5-7", label: "Ages 5–7", min: 5, max: 7 },
  { id: "7-10", label: "Ages 7–10", min: 7, max: 10 },
];

export function storyAgeById(id) {
  if (!id) return null;
  return STORY_AGE_BANDS.find((band) => band.id === id) || null;
}

// Themes that still fit the age already chosen. An empty age shows all four.
export function ageThemesFor({ childAge = "", ageBandId = "" } = {}) {
  const year = String(childAge ?? "").trim() === "" ? null : Number(childAge);
  const band = ageBandId ? ageBand(ageBandId) : null;
  return AGE_THEME_SETS.filter((set) => {
    if (year != null && Number.isFinite(year) && (year < set.min || year > set.max)) return false;
    if (band && (band.max < set.min || band.min > set.max)) return false;
    return true;
  });
}

function lowestListedAge(book) {
  const min = Number(book?.age_min);
  if (Number.isFinite(min)) return min;
  const range = recordAgeRange(book);
  return range ? range[0] : null;
}

export function bookMatchesAgeTheme(book, set) {
  if (!set) return true;
  const low = lowestListedAge(book);
  if (low == null || low < set.min || low > set.max) return false;
  return themeTags(book).includes(set.theme);
}

export function bookMatchesStoryAge(book, band) {
  if (!band) return true;
  const low = lowestListedAge(book);
  return low != null && low >= band.min && low <= band.max;
}

// Non-fiction menu uses the same lowest-age ranges as Stories, on its own
// address (`nfAge`), so a story age link and a non-fiction age link stay apart.
export const NONFICTION_AGE_BANDS = STORY_AGE_BANDS;

export function nonfictionAgeById(id) {
  return storyAgeById(id);
}

export const NONFICTION_TOPICS = [
  { id: "science", label: "Science", words: ["science", "stem", "space", "planet", "experiment", "math", "invention"] },
  { id: "history", label: "History", words: ["history", "historical", "ancient", "civilization"] },
  { id: "animals", label: "Animals", words: ["animal", "wildlife", "bird", "creature"] },
  {
    id: "life-skills",
    label: "Life skills",
    words: ["life skill", "habit", "health", "fitness", "growth", "positive thinking", "brain", "mindset"],
  },
];

export function nonfictionTopicById(id) {
  if (!id) return null;
  return NONFICTION_TOPICS.find((topic) => topic.id === id) || null;
}

function nonfictionTopicText(book) {
  return [
    book?.title,
    book?.themes,
    book?.category,
    book?.description,
    book?.short_description,
    book?.long_description,
    book?.lesson_learned,
    Array.isArray(book?.theme_tags) ? book.theme_tags.join(" ") : "",
    Array.isArray(book?.skill_tags) ? book.skill_tags.join(" ") : "",
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function bookMatchesNonfictionTopic(book, topic) {
  if (!topic) return true;
  const text = nonfictionTopicText(book);
  return topic.words.some((word) => text.includes(word));
}

// Bedtime is for ages 0 through 7, so a book whose lowest age is 0 stays on the tab.
function bedtimeAgeOk(book) {
  const min = Number(book?.age_min);
  if (Number.isFinite(min)) return min >= 0 && min <= 7;
  const range = recordAgeRange(book);
  if (!range) return false;
  return range[0] >= 0 && range[0] <= 7;
}

export function bookPath(book) {
  return `/books/${book?.slug || book?.id || ""}`;
}

export function readAlongPath(book) {
  return `/read-along/${book?.id || ""}`;
}

// A book only offers Read for Me when its record really carries the read-along
// edition URL. The enabled flag on its own never shows a button that opens
// nothing, so a title without the URL has no read control at all.
// On a paid book the edition address is hidden from the public record, so the
// public hasReadForMe flag says the edition exists.
export function hasReadAlong(book) {
  return book?.hasReadForMe === true || String(book?.readAlongUrl || "").trim() !== "";
}

function matchesAny(list, ids) {
  return ids.length === 0 || ids.some((id) => list.includes(id));
}

// A library link names either a book type (Non-Fiction, Coloring Book,
// Activity/Workbook) or the filing label on the record (Picture Book, Chapter
// Book). Both have to match, or a type link opens an empty grid.
function matchesCategoryChoice(book, choice) {
  const wanted = String(choice || "").trim();
  if (!wanted) return false;
  if (bookTypeOf(book) === wanted) return true;
  if (String(book.bookType || "").trim() === wanted) return true;
  return String(book.category || "").trim() === wanted;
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
    genres = [],
    prices = [],
    skills = [],
    formats = [],
    levels = [],
    stages = [],
    languages = [],
    // One exact year a parent is shopping for, e.g. "5", alongside the bands.
    childAge = "",
    query = "",
    ageTheme = "",
    storyAge = "",
    nfAge = "",
    topic = "",
  } = {}
) {
  const chosenAgeTheme = ageThemeById(ageTheme);
  const chosenStoryAge = storyAgeById(storyAge);
  const chosenNfAge = nonfictionAgeById(nfAge);
  const chosenTopic = nonfictionTopicById(topic);
  const q = query.trim().toLowerCase();
  const exactAge = String(childAge ?? "").trim() === "" ? null : Number(childAge);
  const selectedAges = ages.map(ageBand).filter(Boolean);
  const selectedSkills = skills.map((id) => SKILLS.find((s) => s.id === id)).filter(Boolean);
  // "fiction" and "non-fiction" are the library tabs, not edition formats. They
  // must narrow the shelf (AND) rather than being dropped or OR-ed with
  // paperback / kindle, or the Fiction tab's count and its grid disagree.
  const shelves = formats.filter((id) => id === "fiction" || id === "non-fiction");
  const selectedFormats = formats
    .filter((id) => id !== "fiction" && id !== "non-fiction")
    .map((id) => FORMATS.find((s) => s.id === id))
    .filter(Boolean);
  const selectedLengths = lengths
    .map((id) => LENGTH_BANDS.find((b) => b.id === id))
    .filter(Boolean);

  return books.filter((book) => {
    // A book answers one band: the band its lowest age falls in.
    if (selectedAges.length && !selectedAges.some((band) => band.id === bandForLowestAge(book))) {
      return false;
    }
    // A child's own age keeps only the books whose range really covers that year.
    if (exactAge !== null && Number.isFinite(exactAge) && !bookFitsAge(book, exactAge)) return false;
    // A coloring or activity book carries no reading level, so it is never
    // returned by a reading-level filter it could not honestly satisfy.
    if (levels.length && (isColoringBook(book) || !matchesLevelBands(book.reading_level, levels))) return false;
    // Easy / Growing / Confident, worked out from the book's own age band.
    if (stages.length && !matchesStages(book, stages)) return false;
    if (themes.length && !themes.some((theme) => (
      theme === "bedtime" ? hasBedtimeSignal(book) && bedtimeAgeOk(book) : themeTags(book).includes(theme)
    ))) return false;
    if (chosenAgeTheme && !bookMatchesAgeTheme(book, chosenAgeTheme)) return false;
    if (chosenStoryAge && !bookMatchesStoryAge(book, chosenStoryAge)) return false;
    if (chosenNfAge && !bookMatchesStoryAge(book, chosenNfAge)) return false;
    if (chosenTopic && !bookMatchesNonfictionTopic(book, chosenTopic)) return false;
    if (selectedSkills.length && !selectedSkills.some((s) => s.match(book))) return false;
    if (shelves.length && !shelves.some((id) => bookInTab(book, id))) return false;
    if (selectedFormats.length && !selectedFormats.some((s) => s.match(book))) return false;
    if (languages.length && !languages.some((id) => bookInLanguage(book, id))) return false;
    if (categories.length && !categories.some((value) => bookMatchesCategory(book, value))) return false;
    if (genres.length && !genres.some((id) => bookInGenre(book, id))) return false;
    if (prices.length) {
      const bands = prices.map(priceFilterOf).filter(Boolean);
      if (bands.length && !bands.some((band) => band.match(book))) return false;
    }
    if (selectedLengths.length) {
      const minutes = readingMinutes(book);
      if (!minutes) return false;
      if (!selectedLengths.some((band) => band.match(minutes))) return false;
    }
    if (series.length) {
      // A book answers the series it belongs to however the record names it:
      // its own value, the readable name, or the key the filter offers.
      const candidates = [book.series || "", book.seriesName || "", book.seriesKey || ""];
      if (!candidates.some((value) => value && series.includes(value))) return false;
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
        // The reading-level band its number belongs to ("Early Reader") and the
        // languages it can be read in, so both are searchable by name.
        levelName(book.reading_level),
        bookLanguages(book).map(languageLabel).join(" "),
        // Catalogue number (ST-0142 or 142), book type, and the category name
        // a parent reads on the shelf.
        catalogSearchBits(book).join(" "),
        bookTypeLabel(book),
        categoryLabel(book.category),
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
  return Number.isFinite(n) && n > 0 ? n : null;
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