import { ageLabel, formatLabel } from "@/lib/safetyPrintables";
import { ageText } from "@/lib/ageBands";
import { bookPath } from "@/lib/bookFilters";

// One shelf for parents: the published family safety sheets and the coloring
// books, each turned into the same small entry so one grid and one card can
// draw both. Nothing is derived that the records do not already say — a sheet's
// age and format come from its own record, a coloring book's age and price from
// its book record.
export const ALL = "all";
export const COLORING_CATEGORY = "Coloring Books";

export function safetyEntry(record) {
  return {
    id: record.id,
    kind: "safety",
    title: record.title,
    href: `/safety-printables/${record.slug}`,
    category: record.category || "Safety sheet",
    meta: [ageLabel(record), formatLabel(record.format)].filter(Boolean).join(" · "),
    blurb: record.description || "",
    record,
  };
}

export function coloringEntry(book) {
  const price = Number(book.price) || 0;
  const priceLabel = book.isFree || price === 0 ? "Free" : `$${price.toFixed(2)}`;
  return {
    id: book.id,
    kind: "coloring",
    title: book.title,
    href: bookPath(book),
    category: COLORING_CATEGORY,
    meta: [priceLabel, "Coloring book", ageText(book)].filter(Boolean).join(" · "),
    blurb: book.short_description || book.description || "",
    record: book,
  };
}

// The chip row: All, then Coloring Books, then each safety category the sheets
// themselves carry, alphabetically, with how many items each one holds.
export function categoryOptions(entries) {
  const counts = new Map();
  for (const entry of entries || []) {
    counts.set(entry.category, (counts.get(entry.category) || 0) + 1);
  }
  const options = [{ value: ALL, label: "All", count: entries?.length || 0 }];
  if (counts.has(COLORING_CATEGORY)) {
    options.push({ value: COLORING_CATEGORY, label: COLORING_CATEGORY, count: counts.get(COLORING_CATEGORY) });
  }
  const safety = [...counts.keys()]
    .filter((name) => name !== COLORING_CATEGORY)
    .sort((a, b) => a.localeCompare(b));
  for (const name of safety) {
    options.push({ value: name, label: name, count: counts.get(name) });
  }
  return options;
}

export function matchesCategory(entry, category) {
  return category === ALL || entry.category === category;
}