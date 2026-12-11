import { base44 } from "@/api/base44Client";
import { isCompleteBookOrStoryFile } from "@/lib/freePrintableColumns";

// Resolve the linked PDF first, using the same relationship as RelatedPrintables.
// Legacy unlinked files can still match the book's title or slug. Never scan a
// limited global catalog or retain a missing result for the rest of the session.
const escapeRegex = (value) => String(value || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function findBookPrintable(book) {
  if (!book?.id) return null;
  const available = { isPublished: true, downloadUrl: { $regex: "\\S" } };
  const linked = await base44.entities.Printable.filter(
    { ...available, related_book: book.id }, { sort: "sortOrder", limit: 1 }
  );
  if (linked.items[0]) return linked.items[0];

  const names = [];
  if (book.slug) names.push({ slug: { $regex: `^${escapeRegex(book.slug)}(?:-|$)` } });
  if (book.title) names.push({ title: { $regex: `^${escapeRegex(book.title)}(?:\\s|-|$)` } });
  if (!names.length) return null;
  const page = await base44.entities.Printable.filter(
    { ...available, $or: names }, { sort: "sortOrder", limit: 1 }
  );
  return page.items[0] || null;
}

// The printable that is the whole book (its complete-book or story file), never
// a parent guide or a single sheet stored beside it. On a paid book that file's
// address is not in the public record, so a paid book gets null here and its PDF
// comes from the server instead (see useColoringBookPdf).
export async function findBookPdfPrintable(book) {
  if (!book?.id) return null;
  const available = { isPublished: true, downloadUrl: { $regex: "\\S" } };
  const pick = (page) =>
    (page?.items || []).find((row) => isCompleteBookOrStoryFile(row)) || null;
  const linked = await base44.entities.Printable.filter(
    { ...available, related_book: book.id }, { sort: "sortOrder", limit: 20 }
  );
  const own = pick(linked);
  if (own || (linked?.items || []).length) return own;

  const names = [];
  if (book.slug) names.push({ slug: { $regex: `^${escapeRegex(book.slug)}(?:-|$)` } });
  if (book.title) names.push({ title: { $regex: `^${escapeRegex(book.title)}(?:\\s|-|$)` } });
  if (!names.length) return null;
  const page = await base44.entities.Printable.filter(
    { ...available, $or: names }, { sort: "sortOrder", limit: 20 }
  );
  return pick(page);
}
