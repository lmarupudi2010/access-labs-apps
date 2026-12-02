import { base44 } from "@/api/base44Client";

// The published Printable record that belongs to a printable book — the sheet
// its Download PDF and Print buttons use. A Printable is linked to its book by
// related_book; when that link has not been made, one whose slug or title names
// the book is taken instead. Null when the book has no printable at all, so the
// page simply offers what it has.
const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const cache = new Map();

export async function findBookPrintable(book) {
  if (!book?.id) return null;
  if (cache.has(book.id)) return cache.get(book.id);

  const rows = await base44.entities.Printable.filter(
    { isPublished: true },
    "sortOrder",
    300
  ).catch(() => []);
  const list = Array.isArray(rows) ? rows : [];

  const linked = list.filter((p) => p.related_book === book.id);
  const slug = normalize(book.slug);
  const title = normalize(book.title);
  const byName = list.find((p) => {
    const pSlug = normalize(p.slug);
    const pTitle = normalize(p.title);
    return (
      (slug && (pSlug === slug || pSlug.startsWith(`${slug} `))) ||
      (title && pTitle.startsWith(title))
    );
  });

  const found =
    linked.find((p) => String(p.downloadUrl || "").trim()) ||
    byName ||
    linked[0] ||
    null;

  cache.set(book.id, found);
  return found;
}