// Which published stories a guest may open as this week's free half.
// The library shelf and getBookReaderContent both use this list, so a request
// for any other book is refused even if the address says ?sample=half.

const FREE_HALF_PER_BAND = 3;

const AGE_BANDS = [
  { id: "0-2", label: "Ages 0–2", min: 0, max: 2 },
  { id: "3-5", label: "Ages 3–5", min: 3, max: 5 },
  { id: "6-8", label: "Ages 6–8", min: 6, max: 8 },
  { id: "9-12", label: "Ages 9–12", min: 9, max: 12 },
  { id: "13+", label: "Ages 13+", min: 13, max: 99 },
];

const LEGACY_BANDS = {
  "0-3": "0-2",
  "1-3": "0-2",
  "3-4": "3-5",
  "3-6": "3-5",
  "3-7": "3-5",
  "4-5": "3-5",
  "4-6": "3-5",
  "4-7": "3-5",
  "4-8": "3-5",
  "5-6": "3-5",
  "5-7": "6-8",
  "5-8": "6-8",
  "5-10": "6-8",
  "6-9": "6-8",
  "7-8": "6-8",
  "7-9": "6-8",
  "8-9": "6-8",
  "8-10": "6-8",
  "9-10": "9-12",
  "9-11": "9-12",
  "10-12": "9-12",
  "10-13": "9-12",
  "11-13": "9-12",
  "12-13": "13+",
};

const PRINTABLE = new Set(["coloringbook", "activityworkbook"]);

function bandById(id) {
  if (id == null || id === "") return null;
  const compact = String(id).trim().replace(/\s+/g, "");
  if (!compact) return null;
  const key = compact === "13" ? "13+" : LEGACY_BANDS[compact] || compact;
  return AGE_BANDS.find((band) => band.id === key) || null;
}

function parseAgeRangeText(text) {
  const value = String(text || "");
  const pair = value.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/i);
  if (pair) return [Number(pair[1]), Number(pair[2])];
  const plus = value.match(/(\d+)\s*\+/);
  if (plus) return [Number(plus[1]), 99];
  const single = value.match(/(\d+)/);
  if (single) return [Number(single[1]), Number(single[1])];
  return null;
}

function numberOf(value) {
  if (value === null || value === undefined || value === "") return NaN;
  return Number(value);
}

function recordAgeRange(record) {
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

function bandForLowestAge(record) {
  const range = recordAgeRange(record);
  if (!range) return null;
  const band = AGE_BANDS.find((item) => range[0] >= item.min && range[0] <= item.max);
  return band ? band.id : null;
}

function isPrintableBook(book) {
  const key = String(book?.bookType || "").trim().toLowerCase().replace(/[^a-z]/g, "");
  return PRINTABLE.has(key);
}

function isArchivedDuplicate(book) {
  return String(book?.slug || "").trim().toLowerCase().endsWith("-archived-duplicate");
}

// Fiction written for ages 13 and up is not a children's sample.
function isAdultFiction(book) {
  if (String(book?.category || "").trim() !== "Fiction") return false;
  const range = recordAgeRange(book);
  return !!range && range[0] >= 13;
}

export function utcWeekIndex(date = new Date()) {
  const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const firstMonday = Date.UTC(1970, 0, 5);
  return Math.floor((day - firstMonday) / (7 * 24 * 60 * 60 * 1000));
}

export function freeHalfStoriesByBand(books, date = new Date()) {
  const week = utcWeekIndex(date);
  return AGE_BANDS.map((band) => {
    const pool = (books || [])
      .filter(
        (book) =>
          !isPrintableBook(book) &&
          !isArchivedDuplicate(book) &&
          !isAdultFiction(book) &&
          bandForLowestAge(book) === band.id
      )
      .slice()
      .sort((a, b) => {
        const byTitle = String(a.title || "").localeCompare(String(b.title || ""));
        if (byTitle !== 0) return byTitle;
        return String(a.id || "").localeCompare(String(b.id || ""));
      });
    if (!pool.length) return null;
    const start = (week * FREE_HALF_PER_BAND) % pool.length;
    const picked = [];
    const count = Math.min(FREE_HALF_PER_BAND, pool.length);
    for (let i = 0; i < count; i += 1) picked.push(pool[(start + i) % pool.length]);
    return { id: band.id, label: band.label, books: picked };
  }).filter(Boolean);
}

export function isFreeHalfBook(book, books, date = new Date()) {
  const id = String(book?.id || "");
  if (!id) return false;
  return freeHalfStoriesByBand(books, date).some((group) =>
    group.books.some((item) => String(item.id) === id)
  );
}

export { FREE_HALF_PER_BAND };
