// What the site-wide search looks through, in one place. Each catalogue names
// the fields a visitor could reasonably type, and every word they type has to
// appear somewhere in those fields, so "fire safety" finds a sheet whose
// category says "Home & Fire" and whose title says "Safety".
import { hasText } from "@/lib/homeUtils";
import { themeLabel, themeTags } from "@/lib/bookFilters";
import { catalogSearchBits } from "@/lib/bookSearchText";
import { rankBookMatches } from "@/lib/searchRank";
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

// The spelling tolerance itself lives in @/lib/searchFuzzy, so the search box
// and the "did you mean" suggestions agree on what counts as a close word.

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
  const matched = list.filter((item) => matchesTerm(searchTextFor(kind, item), term));
  return kind === "book" ? rankBookMatches(matched, term) : matched;
}
