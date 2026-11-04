import { base44 } from "@/api/base44Client";

// Coloring books are printable activity books, not read-along story books: they
// have no text to narrate, so every entry point offers Download PDF and Print
// only. The PDF lives on the matching DigitalProduct (category "Coloring Book"),
// matched to the Book by its title — the products carry no slug field.
export const COLORING_CATEGORY = "Coloring Book";

export function isColoringBook(book) {
  return String((book && book.category) || "").trim().toLowerCase() === "coloring book";
}

const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

let cache = null;

// One catalogue read per session; the 16 coloring products rarely change.
export async function loadColoringProducts() {
  if (cache) return cache;
  const page = await base44.entities.DigitalProduct.filter(
    { isPublished: true },
    { limit: 300 }
  );
  cache = (page?.items || []).filter(
    (p) => normalize(p.category) === normalize(COLORING_CATEGORY) && p.downloadUrl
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