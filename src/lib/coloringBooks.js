import { base44 } from "@/api/base44Client";
import { isPrintableType } from "@/lib/bookType";
import { downloadableIds } from "@/lib/protectedDownloads";

// A printable book — a Coloring Book or an Activity/Workbook — is a set of pages
// to colour in or work through, not a story: it has no text to narrate, so every
// entry point offers Download PDF and Print only. Which books those are comes
// from the book's own bookType field, never from its category.
//
// The PDF lives on the matching DigitalProduct (category "Coloring Book"),
// matched to the Book by its title — the products carry no slug field.
export const COLORING_CATEGORY = "Coloring Book";

export function isColoringBook(book) {
  return isPrintableType(book);
}

const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

let cache = null;

// One catalogue read per session; the printable products rarely change.
export async function loadColoringProducts() {
  if (cache) return cache;
  const [page, withFile] = await Promise.all([
    base44.entities.DigitalProduct.filter({ isPublished: true }, { limit: 300 }),
    downloadableIds("digital"),
  ]);
  cache = (page?.items || []).filter(
    (p) => normalize(p.category) === normalize(COLORING_CATEGORY) && withFile.has(String(p.id))
  );
  return cache;
}

export function matchColoringProduct(book, products) {
  if (!book) return null;
  const title = normalize(book.title);
  const slug = normalize(book.slug);
  return (
    (products || []).find((p) => normalize(p.title) === title) ||
    (products || []).find((p) => normalize(p.title) === slug) ||
    null
  );
}