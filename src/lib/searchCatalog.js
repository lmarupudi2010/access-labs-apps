// What the site-wide search looks through, in one place. Each catalogue names
// the fields a visitor could reasonably type, and every word they type has to
// appear somewhere in those fields, so "fire safety" finds a sheet whose
// category says "Home & Fire" and whose title says "Safety".
import { hasText } from "@/lib/homeUtils";
import { themeLabel, themeTags } from "@/lib/bookFilters";
import { catalogSearchBits } from "@/lib/bookSearchText";
import { bookTypeLabel } from "@/lib/bookType";
import { categoryLabel } from "@/lib/categoryLabels";
import { bookLanguages, languageLabel } from "@/lib/languages";
import { levelName, levelOf } from "@/lib/readingLevels";
import { wordMatches } from "@/lib/searchFuzzy";

export const SEARCH_FIELDS = {
  book: [
    "title",
    "author",
    "series",
    "category",
    "themes",
    "theme_tags",
    "ageRange",
    "readingLevel",
    "short_description",
    "description",
    "long_description",
    "lesson_learned",
    // A child asks for a story by its character, and a parent by the words the
    // story teaches, so both are searched alongside the title and themes.
    "character_names",
    "vocabulary_words",
    "catalogNumber",
    "catalog_number",
    "catalogCategory",
    "catalog_category",
    "bookType",
  ],
  safety: ["title", "description", "category", "hazards", "regions", "audience"],
  printable: ["title", "description", "category", "themes", "skill", "ageRange"],
  digital: ["title", "description", "category"],
  app: ["name", "tagline", "description"],
};

// A book's canonical themes are stored as slugs; the words a parent types are
// the labels, so both are searched. The same goes for the reading-level band its
// number belongs to ("Early Reader"), the languages it can be read in, and the
// readable name of its series.
function extraText(kind, item) {
  if (kind !== "book") return "";
  return [
    themeTags(item).map(themeLabel).join(" "),
    bookLanguages(item).map(languageLabel).join(" "),
    levelName(levelOf(item)),
    item?.seriesName,
    catalogSearchBits(item).join(" "),
    bookTypeLabel(item),
    categoryLabel(item?.category),
  ]
    .filter(hasText)
    .join(" ");
}

export function searchTextFor(kind, item) {
  const fields = SEARCH_FIELDS[kind] || [];
  return `${fields
    .map((field) => {
      const value = item?.[field];
      // A list field (characters, vocabulary) is searched as its words.
      return Array.isArray(value) ? value.join(" ") : value;
    })
    .filter(hasText)
    .join(" ")} ${extraText(kind, item)}`.toLowerCase();
}

function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const next = row[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost);
      prev = next;
    }
  }
  return row[b.length];
}

function wordMatches(text, word) {
  if (text.includes(word)) return true;
  // One missing or extra letter is forgiven on words of four letters or more.
  if (word.length < 4) return false;
  return text.split(/[^a-z0-9]+/).some((token) => token.length >= 3 && editDistance(word, token) <= 1);
}

export function matchesTerm(text, term) {
  const words = String(term || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return true;
  return words.every((w) => wordMatches(text, w));
}

export function filterByTerm(kind, items, term) {
  const list = Array.isArray(items) ? items : [];
  if (!String(term || "").trim()) return [];
  return list.filter((item) => matchesTerm(searchTextFor(kind, item), term));
}