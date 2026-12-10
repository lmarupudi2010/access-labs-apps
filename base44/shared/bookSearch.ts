// Server-side catalogue search for the book library.
//
// The library grid used to filter a full metadata index in the browser and page
// the result there. The search term, every filter, the sort order, the page and
// the result count are now decided here, so the page draws exactly what the
// server returns and quotes the server's own total.
//
// These rules mirror the client's catalogue helpers (src/lib/bookFilters.js,
// src/lib/ageBands.js, src/lib/readingLevels.js, src/lib/levelBands.js,
// src/lib/languages.js, src/lib/bookType.js, src/lib/bookPricing.js,
// src/lib/occasions.js, src/lib/newKinds.js and src/lib/bookSearchText.js).
// Frontend code cannot import from base44/, so the two copies must be kept in
// step: change a rule here and make the same change there.

// ── Age bands ──────────────────────────────────────────────────────────────
export const AGE_BANDS = [
  { id: "0-2", min: 0, max: 2 },
  { id: "3-5", min: 3, max: 5 },
  { id: "6-8", min: 6, max: 8 },
  { id: "9-12", min: 9, max: 12 },
  { id: "13+", min: 13, max: 99 },
];

const LEGACY_BANDS: Record<string, string> = {
  "0-3": "0-2", "1-3": "0-2", "3-4": "3-5", "3-6": "3-5", "3-7": "3-5",
  "4-5": "3-5", "4-6": "3-5", "4-7": "3-5", "4-8": "3-5", "5-6": "3-5",
  "5-7": "6-8", "5-8": "6-8", "5-10": "6-8", "6-9": "6-8", "7-8": "6-8",
  "7-9": "6-8", "8-9": "6-8", "8-10": "6-8", "9-10": "9-12", "9-11": "9-12",
  "10-12": "9-12", "10-13": "9-12", "11-13": "9-12", "12-13": "13+",
};

function bandById(id: any) {
  if (id == null || id === "") return null;
  const compact = String(id).trim().replace(/\s+/g, "");
  if (!compact) return null;
  const key = compact === "13" ? "13+" : LEGACY_BANDS[compact] || compact;
  return AGE_BANDS.find((band) => band.id === key) || null;
}

function parseAgeRangeText(text: any) {
  const value = String(text || "");
  const pair = value.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/i);
  if (pair) return [Number(pair[1]), Number(pair[2])];
  const plus = value.match(/(\d+)\s*\+/);
  if (plus) return [Number(plus[1]), 99];
  const single = value.match(/(\d+)/);
  if (single) return [Number(single[1]), Number(single[1])];
  return null;
}

function numberOf(value: any) {
  if (value === null || value === undefined || value === "") return NaN;
  return Number(value);
}

export function recordAgeRange(record: any) {
  const min = numberOf(record?.age_min);
  const max = numberOf(record?.age_max);
  if (Number.isFinite(min) && Number.isFinite(max) && min >= 0 && max >= min) return [min, max];

  const band = bandById(record?.age_band) || bandById(record?.ageGroup);
  if (band) return [band.min, band.max];

  const fromText = parseAgeRangeText(record?.ageRange);
  if (fromText) return fromText;

  const stored = String(record?.age_band || "").match(/(\d+)\s*(?:-|–|—)\s*(\d+)/);
  return stored ? [Number(stored[1]), Number(stored[2])] : null;
}

export function bandForLowestAge(record: any) {
  const range = recordAgeRange(record);
  if (!range) return null;
  const band = AGE_BANDS.find((b) => range[0] >= b.min && range[0] <= b.max);
  return band ? band.id : null;
}

export function bookFitsAge(book: any, age: number) {
  const range = recordAgeRange(book);
  if (!range) return false;
  return range[0] <= age && range[1] >= age;
}

// ── Reading levels (the 1–12 scale) ────────────────────────────────────────
export const LEVEL_BANDS = [
  { id: "1-2", name: "First Words", min: 1, max: 2 },
  { id: "3-4", name: "Early Reader", min: 3, max: 4 },
  { id: "5-6", name: "Developing Reader", min: 5, max: 6 },
  { id: "7-8", name: "Confident Reader", min: 7, max: 8 },
  { id: "9-10", name: "Independent Reader", min: 9, max: 10 },
  { id: "11-12", name: "Advanced Reader", min: 11, max: 12 },
];

function clampLevel(value: any) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 1 ? Math.min(12, n) : null;
}

function levelOf(book: any) {
  return clampLevel(book?.reading_level);
}

function bandOfLevel(level: any) {
  const n = clampLevel(level);
  if (!n) return null;
  return LEVEL_BANDS.find((band) => n >= band.min && n <= band.max) || null;
}

export function levelName(level: any) {
  return bandOfLevel(level)?.name || "";
}

function matchesLevelBands(level: any, bandIds: string[]) {
  const n = clampLevel(level);
  if (!n || !bandIds?.length) return false;
  return bandIds.some((id) => {
    const band = LEVEL_BANDS.find((b) => b.id === id);
    return band && n >= band.min && n <= band.max;
  });
}

// ── Reading stages (Easy / Growing / Confident) ────────────────────────────
export const STAGE_BANDS = [
  { id: "Easy", label: "Easy" },
  { id: "Growing", label: "Growing" },
  { id: "Confident", label: "Confident" },
];

export function stageForBook(book: any) {
  const stored = String(book?.level_band || "").trim();
  if (STAGE_BANDS.some((band) => band.id === stored)) return stored;

  const range = recordAgeRange(book);
  if (range) {
    if (range[1] <= 5) return "Easy";
    if (range[1] <= 8) return "Growing";
    return "Confident";
  }

  const level = clampLevel(book?.reading_level);
  if (level) return level <= 4 ? "Easy" : level <= 8 ? "Growing" : "Confident";
  return "";
}

function matchesStages(book: any, ids: string[]) {
  if (!ids?.length) return false;
  const stage = stageForBook(book);
  return !!stage && ids.includes(stage);
}

// ── Book type ──────────────────────────────────────────────────────────────
export const BOOK_TYPE = {
  STORYBOOK: "Storybook",
  NOVEL: "Novel",
  COLORING: "Coloring Book",
  ACTIVITY: "Activity/Workbook",
  BUNDLE: "Bundle/Collection",
  NON_FICTION: "Non-Fiction",
};

const STORY_TYPES = [BOOK_TYPE.STORYBOOK, BOOK_TYPE.NOVEL, BOOK_TYPE.BUNDLE];
const PRINTABLE_TYPES = [BOOK_TYPE.COLORING, BOOK_TYPE.ACTIVITY];
const FILING_CATEGORIES = ["Picture Book", "Chapter Book", "Anthology", "Guide", "Book Collection"];

const BOOK_TYPE_LABELS: Record<string, string> = {
  [BOOK_TYPE.STORYBOOK]: "Storybooks",
  [BOOK_TYPE.BUNDLE]: "Story collections",
  [BOOK_TYPE.NOVEL]: "Fiction",
  [BOOK_TYPE.NON_FICTION]: "Non-Fiction",
  [BOOK_TYPE.COLORING]: "Coloring books",
  [BOOK_TYPE.ACTIVITY]: "Activity books",
};

const typeKey = (value: any) => String(value || "").trim().toLowerCase().replace(/[^a-z]/g, "");

const BY_KEY: Record<string, string> = {
  storybook: BOOK_TYPE.STORYBOOK,
  novel: BOOK_TYPE.NOVEL,
  coloringbook: BOOK_TYPE.COLORING,
  activityworkbook: BOOK_TYPE.ACTIVITY,
  bundlecollection: BOOK_TYPE.BUNDLE,
  nonfiction: BOOK_TYPE.NON_FICTION,
};

export function bookTypeOf(book: any) {
  return BY_KEY[typeKey(book?.bookType)] || "";
}

function isStoryType(book: any) {
  return STORY_TYPES.includes(bookTypeOf(book));
}

function isNovel(book: any) {
  if (bookTypeOf(book) === BOOK_TYPE.NOVEL) return true;
  return String(book?.category || "").trim().toLowerCase() === "fiction";
}

export function isStorybookType(book: any) {
  return bookTypeOf(book) === BOOK_TYPE.STORYBOOK;
}

export function isBundleType(book: any) {
  return bookTypeOf(book) === BOOK_TYPE.BUNDLE;
}

export function isPrintableType(book: any) {
  return PRINTABLE_TYPES.includes(bookTypeOf(book));
}

export function isColoringType(book: any) {
  return bookTypeOf(book) === BOOK_TYPE.COLORING;
}

export function isActivityType(book: any) {
  return bookTypeOf(book) === BOOK_TYPE.ACTIVITY;
}

export function isNonFictionType(book: any) {
  return bookTypeOf(book) === BOOK_TYPE.NON_FICTION;
}

export function isColoringBook(book: any) {
  return isPrintableType(book);
}

export function bookTypeLabel(book: any) {
  return BOOK_TYPE_LABELS[bookTypeOf(book)] || "";
}

export function bookMatchesCategory(book: any, value: any) {
  const wanted = String(value || "").trim();
  if (!wanted) return false;
  if (wanted === "Fiction" || wanted === BOOK_TYPE.NOVEL) return isNovel(book);
  if (wanted === BOOK_TYPE.STORYBOOK) return isStorybookType(book) && !isNovel(book);
  if (FILING_CATEGORIES.includes(wanted)) return String(book?.category || "").trim() === wanted;
  return bookTypeOf(book) === wanted;
}

export function bookInTab(book: any, tab: string) {
  const story = isStoryType(book) && !isBundleType(book);
  const factual = isNonFictionType(book);
  if (tab === "fiction") return story;
  if (tab === "non-fiction") return factual;
  if (tab === "both") return story || factual;
  return true;
}

export function bookInGenre(book: any, genre: string) {
  if (genre === "non-fiction") return isNonFictionType(book);
  if (genre === "fiction") return isStoryType(book);
  return true;
}

export function bookInNewKind(book: any, kind: string) {
  if (kind === "stories") return isStoryType(book) && !isBundleType(book);
  if (kind === "coloring") return isColoringType(book);
  if (kind === "activity-books") return isActivityType(book);
  return false;
}

// ── Languages ──────────────────────────────────────────────────────────────
const LANGUAGES = [
  { id: "en", label: "English", native: "English" },
  { id: "hi", label: "Hindi", native: "हिन्दी" },
  { id: "te", label: "Telugu", native: "తెలుగు" },
  { id: "ta", label: "Tamil", native: "தமிழ்" },
  { id: "es", label: "Spanish", native: "Español" },
];

const LANGUAGE_ALIASES: Record<string, string> = {
  en: "en", english: "en", hi: "hi", hindi: "hi", te: "te", telugu: "te",
  ta: "ta", tamil: "ta", es: "es", spanish: "es", "español": "es",
};

function languageId(value: any) {
  return LANGUAGE_ALIASES[String(value || "").trim().toLowerCase()] || "";
}

function languageLabel(id: any) {
  const lang = LANGUAGES.find((l) => l.id === languageId(id));
  if (!lang) return "";
  return lang.native === lang.label ? lang.label : `${lang.label} (${lang.native})`;
}

export function bookLanguages(book: any) {
  const ids = new Set([languageId(book?.language) || "en"]);
  if (book?.hasSpanishEdition) ids.add("es");
  if (book?.hindiPilot) ids.add("hi");
  return [...ids];
}

function bookInLanguage(book: any, id: any) {
  const target = languageId(id);
  return !!target && bookLanguages(book).includes(target);
}

// ── Themes ─────────────────────────────────────────────────────────────────
export const THEME_ORDER = [
  "kindness", "sharing", "empathy", "friendship", "courage", "patience", "manners",
  "feelings", "bedtime", "school", "family", "nature", "curiosity", "safety",
  "teamwork", "self-worth", "perseverance", "apologies", "responsibility", "imagination",
];

const THEME_LABELS: Record<string, string> = { "self-worth": "Self-worth" };

const THEME_KEYWORDS: Record<string, string[]> = {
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

export function themeLabel(slug: any) {
  if (!slug) return "";
  return THEME_LABELS[slug] || slug.charAt(0).toUpperCase() + slug.slice(1);
}

function rawThemeTags(book: any) {
  return Array.isArray(book?.theme_tags) ? book.theme_tags.map((tag: any) => String(tag)) : [];
}

export function themeTags(book: any) {
  const raw = rawThemeTags(book);
  const stored = raw.filter((tag) => THEME_ORDER.includes(tag));
  let tags: string[];
  if (stored.length) tags = THEME_ORDER.filter((tag) => stored.includes(tag));
  else {
    const text = String(book?.themes || "").toLowerCase();
    tags = text
      ? THEME_ORDER.filter((slug) => (THEME_KEYWORDS[slug] || []).some((word) => text.includes(word)))
      : [];
  }
  if (raw.some((tag) => tag.toLowerCase().includes("bedtime")) && !tags.includes("bedtime")) {
    tags = [...tags, "bedtime"];
  }
  return tags;
}

function themeTextMentionsBedtime(book: any) {
  const text = String(book?.themes || "").toLowerCase();
  if (!text) return false;
  return THEME_KEYWORDS.bedtime.some((word) => text.includes(word));
}

function isPanchatantraBook(book: any) {
  const blob = [book?.title, book?.series, book?.seriesName, book?.themes]
    .map((value) => String(value || "").toLowerCase())
    .join(" ");
  return blob.includes("panchatantra");
}

function isSeriesFrom620(book: any) {
  const order = Number(book?.sortOrder);
  const number = Number(book?.series_number);
  return (Number.isFinite(order) && order >= 620) || (Number.isFinite(number) && number >= 620);
}

function hasBedtimeSignal(book: any) {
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

function bedtimeAgeOk(book: any) {
  const min = Number(book?.age_min);
  if (Number.isFinite(min)) return min >= 0 && min <= 7;
  const range = recordAgeRange(book);
  if (!range) return false;
  return range[0] >= 0 && range[0] <= 7;
}

// ── Skills, formats, reading length ────────────────────────────────────────
const SEL_THEMES = [
  "feelings", "friendship", "empathy", "kindness", "courage", "patience",
  "manners", "sharing", "self-worth", "apologies", "teamwork", "responsibility",
];

const STEM_WORDS = [
  "science", "stem", "maths", "math", "space", "planet", "invention",
  "inventor", "engineer", "nature", "animal", "weather", "experiment",
];

const CREATIVE_WORDS = ["imagination", "creativ", "art", "craft", "music", "paint", "draw", "story"];

const SKILLS = [
  {
    id: "early-reading",
    match: (book: any) => {
      const level = String(book?.readingLevel || "").toLowerCase();
      if (level.includes("pre-reader") || level.includes("early reader") || level.includes("beginning reader")) return true;
      const range = recordAgeRange(book);
      return !!range && range[1] <= 8;
    },
  },
  { id: "social-emotional", match: (book: any) => themeTags(book).some((t) => SEL_THEMES.includes(t)) },
  { id: "safety", match: (book: any) => themeTags(book).includes("safety") },
  {
    id: "stem",
    match: (book: any) => {
      const text = String(book?.themes || "").toLowerCase();
      return STEM_WORDS.some((w) => text.includes(w)) || (Array.isArray(book?.skill_tags) && book.skill_tags.includes("stem"));
    },
  },
  {
    id: "creativity",
    match: (book: any) =>
      themeTags(book).includes("imagination") ||
      CREATIVE_WORDS.some((w) => String(book?.themes || "").toLowerCase().includes(w)),
  },
];

const FORMATS = [
  { id: "read-along", match: (book: any) => isStoryType(book) && book?.readAlongEnabled !== false },
  { id: "printable", match: (book: any) => isPrintableType(book) },
  { id: "paperback", match: (book: any) => String(book?.amazon_url || "").trim() !== "" },
  { id: "kindle", match: (book: any) => String(book?.kindle_url || "").trim() !== "" },
];

export const LENGTH_BANDS = [
  { id: "u5", match: (m: number) => m > 0 && m < 5 },
  { id: "5-10", match: (m: number) => m >= 5 && m <= 10 },
  { id: "10+", match: (m: number) => m > 10 },
];

export function readingMinutes(book: any) {
  const n = Number(book?.reading_time_minutes);
  if (Number.isFinite(n) && n > 0) return Math.round(n);
  const words = Number(book?.word_count);
  return Number.isFinite(words) && words > 0 ? Math.round(words / 150) : 0;
}

// ── Price ──────────────────────────────────────────────────────────────────
function priceOr(value: any, fallback: number) {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function isBookFree(book: any) {
  return book?.isFree === true;
}

export function digitalUsd(book: any) {
  return priceOr(book?.price_digital_usd ?? book?.price, 10);
}

const BASE_PRICE_FILTERS = [
  { id: "free", match: (book: any) => isBookFree(book) },
  { id: "collections", match: (book: any) => String(book?.series || "").trim() !== "" },
];

const LEGACY_PRICE_FILTERS = [
  { id: "under5", match: (book: any) => !isBookFree(book) && digitalUsd(book) < 5 },
  {
    id: "5-10",
    match: (book: any) => {
      if (isBookFree(book)) return false;
      const price = digitalUsd(book);
      return price >= 5 && price <= 10;
    },
  },
];

function priceFilterOf(id: any) {
  const known = [...BASE_PRICE_FILTERS, ...LEGACY_PRICE_FILTERS].find((band) => band.id === id);
  if (known) return known;
  const exact = String(id || "").match(/^price-(\d+(?:\.\d+)?)$/);
  if (!exact) return null;
  const target = Number(exact[1]);
  return {
    id,
    match: (book: any) => !isBookFree(book) && Math.abs(digitalUsd(book) - target) < 0.005,
  };
}

// ── Age-theme, story-age and non-fiction topic shortcuts ───────────────────
export const AGE_THEME_SETS = [
  { id: "0-3-family", min: 0, max: 3, theme: "family" },
  { id: "3-5-kindness", min: 3, max: 5, theme: "kindness" },
  { id: "5-7-courage", min: 5, max: 7, theme: "courage" },
  { id: "7-curiosity", min: 7, max: 99, theme: "curiosity" },
];

export const STORY_AGE_BANDS = [
  { id: "0-3", min: 0, max: 3 },
  { id: "3-5", min: 3, max: 5 },
  { id: "5-7", min: 5, max: 7 },
  { id: "7-10", min: 7, max: 10 },
];

const NONFICTION_TOPICS = [
  { id: "science", words: ["science", "stem", "space", "planet", "experiment", "math", "invention"] },
  { id: "history", words: ["history", "historical", "ancient", "civilization"] },
  { id: "animals", words: ["animal", "wildlife", "bird", "creature"] },
  {
    id: "life-skills",
    words: ["life skill", "habit", "health", "fitness", "growth", "positive thinking", "brain", "mindset"],
  },
];

function lowestListedAge(book: any) {
  const min = Number(book?.age_min);
  if (Number.isFinite(min)) return min;
  const range = recordAgeRange(book);
  return range ? range[0] : null;
}

function bookMatchesAgeTheme(book: any, set: any) {
  if (!set) return true;
  const low = lowestListedAge(book);
  if (low == null || low < set.min || low > set.max) return false;
  return themeTags(book).includes(set.theme);
}

function bookMatchesStoryAge(book: any, band: any) {
  if (!band) return true;
  const low = lowestListedAge(book);
  return low != null && low >= band.min && low <= band.max;
}

function nonfictionTopicText(book: any) {
  return [
    book?.title, book?.themes, book?.category, book?.description, book?.short_description,
    book?.long_description, book?.lesson_learned,
    Array.isArray(book?.theme_tags) ? book.theme_tags.join(" ") : "",
    Array.isArray(book?.skill_tags) ? book.skill_tags.join(" ") : "",
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function bookMatchesNonfictionTopic(book: any, topic: any) {
  if (!topic) return true;
  const text = nonfictionTopicText(book);
  return topic.words.some((word: string) => text.includes(word));
}

// ── Wording a parent can type ──────────────────────────────────────────────
const CATEGORY_LABELS: Record<string, string> = {
  "coloring book": "Coloring Activity Workbooks",
  "coloring books": "Coloring Activity Workbooks",
  "dietitian advice": "Nutrition Guides",
  "nutrition guide": "Nutrition Guides",
  checklists: "Checklist",
  checklist: "Checklist",
  chocolates: "Checklist",
  chocolate: "Checklist",
  "parent guide": "Parent Guides",
};

export function categoryLabel(value: any) {
  const text = String(value || "").trim();
  if (!text) return "";
  return CATEGORY_LABELS[text.toLowerCase()] || text;
}

function catalogNumberForms(value: any) {
  const raw = String(value || "").trim();
  if (!raw) return [] as string[];
  const lower = raw.toLowerCase();
  const forms = [lower, lower.replace(/[-_\s]+/g, ""), lower.replace(/[-_]/g, " ")];
  const digits = lower.match(/(\d+)/);
  if (digits) {
    forms.push(digits[1]);
    const unpadded = String(Number(digits[1]));
    if (unpadded !== "NaN") forms.push(unpadded);
  }
  return forms;
}

function catalogSearchBits(book: any) {
  return [
    ...catalogNumberForms(book?.catalogNumber),
    ...catalogNumberForms(book?.catalog_number),
    book?.catalogCategory,
    book?.catalog_category,
    book?.bookType,
  ].filter((value) => String(value || "").trim() !== "");
}

// Everything a visitor could reasonably type about one book, as one lower-case
// string. Every word they type has to appear somewhere in it.
export function searchTextFor(book: any) {
  const haystack = [
    book?.title,
    book?.author,
    book?.category,
    book?.series,
    book?.seriesName,
    book?.themes,
    book?.ageRange,
    book?.readingLevel,
    book?.description,
    book?.short_description,
    book?.long_description,
    book?.lesson_learned,
    Array.isArray(book?.character_names) ? book.character_names.join(" ") : "",
    Array.isArray(book?.vocabulary_words) ? book.vocabulary_words.join(" ") : "",
    themeTags(book).map(themeLabel).join(" "),
    levelName(book?.reading_level),
    bookLanguages(book).map(languageLabel).join(" "),
    catalogSearchBits(book).join(" "),
    bookTypeLabel(book),
    categoryLabel(book?.category),
  ];
  return haystack.filter((value) => String(value || "").trim() !== "").join(" ").toLowerCase();
}

export function matchesTerm(text: string, term: string) {
  const words = String(term || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  return words.every((word) => text.includes(word));
}

// ── The one matcher the endpoint uses ──────────────────────────────────────
const list = (value: any) => (Array.isArray(value) ? value.map(String).filter(Boolean) : []);

export function normaliseFilters(raw: any) {
  const f = raw && typeof raw === "object" ? raw : {};
  const tab = String(f.tab || "");
  let formats = list(f.formats);
  let categories = list(f.categories);
  // The reading shelf already narrows the set, so its own markers are not
  // applied a second time (that would ask a book to be two things at once).
  if (tab) {
    formats = formats.filter((id) => id !== "fiction" && id !== "non-fiction");
    categories = categories.filter((value) => value !== "Non-Fiction");
  }
  return {
    q: String(f.q || "").trim().toLowerCase(),
    ages: list(f.ages),
    themes: list(f.themes),
    skills: list(f.skills),
    formats,
    lengths: list(f.lengths),
    series: list(f.series),
    levels: list(f.levels),
    stages: list(f.stages),
    categories,
    genres: list(f.genres),
    prices: list(f.prices),
    languages: list(f.languages),
    childAge: String(f.childAge ?? "").trim(),
    ageTheme: String(f.ageTheme || ""),
    storyAge: String(f.storyAge || ""),
    nfAge: String(f.nfAge || ""),
    topic: String(f.topic || ""),
    tab,
    occasion: String(f.occasion || ""),
    newKind: String(f.newKind || ""),
  };
}

export function matchesFilters(book: any, filters: any) {
  return matchesNormalised(book, normaliseFilters(filters));
}

// One book against one already-normalised filter set. The endpoint normalises
// once and reuses it for every record in the catalogue.
function matchesNormalised(book: any, f: any) {
  const selectedAges = f.ages.map(bandById).filter(Boolean) as any[];
  if (selectedAges.length && !selectedAges.some((band) => band.id === bandForLowestAge(book))) return false;

  const exactAge = f.childAge === "" ? null : Number(f.childAge);
  if (exactAge !== null && Number.isFinite(exactAge) && !bookFitsAge(book, exactAge)) return false;

  if (f.levels.length && (isColoringBook(book) || !matchesLevelBands(book?.reading_level, f.levels))) return false;
  if (f.stages.length && !matchesStages(book, f.stages)) return false;

  if (f.themes.length && !f.themes.some((theme) => (
    theme === "bedtime" ? hasBedtimeSignal(book) && bedtimeAgeOk(book) : themeTags(book).includes(theme)
  ))) return false;

  const ageTheme = f.ageTheme ? AGE_THEME_SETS.find((set) => set.id === f.ageTheme) : null;
  if (ageTheme && !bookMatchesAgeTheme(book, ageTheme)) return false;
  const storyAge = f.storyAge ? STORY_AGE_BANDS.find((band) => band.id === f.storyAge) : null;
  if (storyAge && !bookMatchesStoryAge(book, storyAge)) return false;
  const nfAge = f.nfAge ? STORY_AGE_BANDS.find((band) => band.id === f.nfAge) : null;
  if (nfAge && !bookMatchesStoryAge(book, nfAge)) return false;
  const topic = f.topic ? NONFICTION_TOPICS.find((t) => t.id === f.topic) : null;
  if (topic && !bookMatchesNonfictionTopic(book, topic)) return false;

  const selectedSkills = f.skills.map((id) => SKILLS.find((s) => s.id === id)).filter(Boolean) as any[];
  if (selectedSkills.length && !selectedSkills.some((s) => s.match(book))) return false;

  const selectedFormats = f.formats.map((id) => FORMATS.find((s) => s.id === id)).filter(Boolean) as any[];
  if (selectedFormats.length && !selectedFormats.some((s) => s.match(book))) return false;

  if (f.languages.length && !f.languages.some((id) => bookInLanguage(book, id))) return false;
  if (f.categories.length && !f.categories.some((value) => bookMatchesCategory(book, value))) return false;
  if (f.genres.length && !f.genres.some((id) => bookInGenre(book, id))) return false;

  if (f.prices.length) {
    const bands = f.prices.map(priceFilterOf).filter(Boolean) as any[];
    if (bands.length && !bands.some((band) => band.match(book))) return false;
  }

  if (f.lengths.length) {
    const minutes = readingMinutes(book);
    if (!minutes) return false;
    const selected = f.lengths.map((id) => LENGTH_BANDS.find((b) => b.id === id)).filter(Boolean) as any[];
    if (!selected.some((band) => band.match(minutes))) return false;
  }

  if (f.series.length) {
    const candidates = [book?.series || "", book?.seriesName || "", book?.seriesKey || ""];
    if (!candidates.some((value) => value && f.series.includes(value))) return false;
  }

  if (f.tab && !bookInTab(book, f.tab)) return false;
  if (f.newKind && !bookInNewKind(book, f.newKind)) return false;
  if (f.occasion && !(Array.isArray(book?.occasions) ? book.occasions : []).includes(f.occasion)) return false;

  if (f.q && !matchesTerm(searchTextFor(book), f.q)) return false;

  return true;
}

// ── Sorting ────────────────────────────────────────────────────────────────
const createdMs = (book: any) => new Date(book?.created_date || 0).getTime();

export function sortBooks(books: any[], sort = "newest") {
  const rows = [...books];
  if (sort === "price-asc") {
    return rows.sort((a, b) => digitalUsd(a) - digitalUsd(b) || String(a.title || "").localeCompare(String(b.title || "")));
  }
  if (sort === "az") {
    return rows.sort((a, b) => String(a.title || "").localeCompare(String(b.title || "")));
  }
  return rows.sort((a, b) => createdMs(b) - createdMs(a));
}

// ── Reading the catalogue ──────────────────────────────────────────────────
const SEARCH_FIELDS = [
  "id", "title", "slug", "author", "category", "bookType", "series", "series_number", "volume",
  "catalogNumber", "catalog_number", "catalogCategory", "catalog_category",
  "price", "price_digital_usd", "price_digital_inr", "price_paper_usd", "price_paper_inr", "isFree",
  "coverImageUrl", "amazon_url", "kindle_url", "readAlongEnabled", "readAlongUrl",
  "reading_level", "readingLevel", "level_source", "level_band",
  "age_min", "age_max", "ageRange", "age_band", "ageGroup",
  "reading_time_minutes", "word_count",
  "themes", "theme_tags", "skill_tags",
  "description", "short_description", "long_description", "lesson_learned",
  "character_names", "vocabulary_words",
  "language", "hasSpanishEdition", "hindiPilot",
  "occasions", "sortOrder", "created_date",
];

// What a card draws. The whole matching record is not sent to the browser.
const CARD_FIELDS = [
  "id", "title", "slug", "author", "category", "bookType", "catalogNumber",
  "price", "isFree", "price_digital_inr", "price_paper_usd", "price_paper_inr",
  "coverImageUrl", "amazon_url", "kindle_url", "readAlongEnabled", "readAlongUrl",
  "reading_level", "level_source", "age_min", "age_max", "ageRange",
  "reading_time_minutes", "word_count", "themes", "theme_tags", "short_description",
];

function cardOf(book: any) {
  const card: Record<string, any> = {};
  for (const field of CARD_FIELDS) {
    if (book?.[field] !== undefined) card[field] = book[field];
  }
  return card;
}

const ARCHIVED_SUFFIX = "-archived-duplicate";

// A search is a burst of requests as a visitor types, and the catalogue changes
// rarely, so the read is kept for a few seconds inside the running function
// rather than repeated for every request. A book an admin adds appears within
// this window.
const CACHE_MS = 20_000;
let cache: { at: number; books: any[] } | null = null;

// Every published book, as the search needs it: canonical records only, each
// carrying the readable name of its series so the series filter and the search
// box answer however the record names it.
export async function readSearchableBooks(base44: any) {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.books;
  const books: any[] = [];
  let cursor: string | null = null;
  do {
    const page = await base44.entities.Book.filter(
      { isPublished: true },
      { limit: 1000, fields: SEARCH_FIELDS, ...(cursor ? { cursor } : {}) }
    );
    const items = Array.isArray(page) ? page : page.items || [];
    books.push(...items);
    cursor = !Array.isArray(page) && page.has_more ? page.next_cursor : null;
  } while (cursor);

  let seriesRows: any[] = [];
  try {
    const seriesPage = await base44.entities.Series.list({ fields: ["id", "name", "slug"], limit: 500 });
    seriesRows = Array.isArray(seriesPage) ? seriesPage : seriesPage.items || [];
  } catch {
    seriesRows = [];
  }

  const known = new Map<string, { key: string; label: string }>();
  for (const series of seriesRows) {
    const key = String(series.slug || series.name || "").trim();
    if (!key) continue;
    const entry = { key, label: series.name || key };
    [series.id, series.slug, series.name].filter(Boolean).forEach((raw) => known.set(String(raw).trim(), entry));
  }

  const rows = books
    .filter((book) => !String(book?.slug || "").trim().toLowerCase().endsWith(ARCHIVED_SUFFIX))
    .map((book) => {
      const raw = String(book.series || "").trim();
      const match = known.get(raw);
      return {
        ...book,
        seriesName: match ? match.label : raw,
        seriesKey: match ? match.key : raw,
      };
    });
  cache = { at: Date.now(), books: rows };
  return rows;
}

export type BookSearchRequest = {
  q?: string;
  filters?: any;
  // Restricts the result to these ids (this device's history, or a teacher's
  // chosen standard). Null means no such restriction; an empty list means none.
  onlyIds?: string[] | null;
  sort?: string;
  cursor?: number;
  limit?: number;
};

// One page of the library, with the real total behind it.
export async function runBookSearch(base44: any, request: BookSearchRequest) {
  const limit = Math.min(Math.max(Number(request?.limit) || 24, 1), 60);
  const cursor = Math.max(Number(request?.cursor) || 0, 0);
  const filters = normaliseFilters({
    ...(request?.filters || {}),
    q: request?.q ?? request?.filters?.q ?? "",
  });
  const onlyIds = Array.isArray(request?.onlyIds) ? request.onlyIds.map(String).filter(Boolean) : null;

  // The term is matched here rather than as a database regex on the stored
  // fields: a book answers to words its record only implies — its language
  // ("Spanish" from the edition flag), the name of its reading-level band, a
  // theme label derived from free text — and narrowing the query first would
  // drop those real matches. The catalogue is read once and kept for a few
  // seconds, so a search is still a single round trip.
  const catalogue = await readSearchableBooks(base44);
  let matched = catalogue.filter((book) => matchesNormalised(book, filters));
  if (onlyIds) {
    const allowed = new Set(onlyIds);
    matched = matched.filter((book) => allowed.has(book.id));
  }

  const sorted = sortBooks(matched, request?.sort);
  const total = sorted.length;
  const page = sorted.slice(cursor, cursor + limit);

  return {
    items: page.map(cardOf),
    total,
    has_more: cursor + limit < total,
    next_cursor: cursor + limit,
    // The newest of the matching books, for the shelf above the grid.
    justAdded: [...matched].sort((a, b) => createdMs(b) - createdMs(a)).slice(0, 12).map(cardOf),
  };
}