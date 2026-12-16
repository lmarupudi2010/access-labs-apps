import { base44 } from "@/api/base44Client";
import { downloadableIds } from "@/lib/protectedDownloads";
import { isCompleteBookOrStoryFile } from "@/lib/freePrintableColumns";

// Resolve the linked PDF first, using the same relationship as RelatedPrintables.
// Legacy unlinked files can still match the book's title or slug. Never scan a
// limited global catalog or retain a missing result for the rest of the session.
// The file field is hidden from client reads, so "has a file" comes from the
// server's list of ids rather than from a filter on that field.
const escapeRegex = (value) => String(value || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function findBookPrintable(book) {
  if (!book?.id) return null;
  const withFile = await downloadableIds("printable");
  const first = (page) => (page?.items || page || []).find((row) => withFile.has(String(row.id))) || null;
  const available = { isPublished: true };
  const linked = await base44.entities.Printable.filter(
    { ...available, related_book: book.id }, { sort: "sortOrder", limit: 20 }
  );
  if (first(linked)) return first(linked);

  const names = [];
  if (book.slug) names.push({ slug: { $regex: `^${escapeRegex(book.slug)}(?:-|$)` } });
  if (book.title) names.push({ title: { $regex: `^${escapeRegex(book.title)}(?:\\s|-|$)` } });
  if (!names.length) return null;
  const page = await base44.entities.Printable.filter(
    { ...available, $or: names }, { sort: "sortOrder", limit: 20 }
  );
  return first(page);
}

// The printable that is the whole book (its complete-book or story file), never
// a parent guide or a single sheet stored beside it. On a paid book that file's
// address is not in the public record, so a paid book gets null here and its PDF
// comes from the server instead (see useColoringBookPdf).
export async function findBookPdfPrintable(book) {
  if (!book?.id) return null;
  // Paid complete-book files live in privateFileRef; downloadUrl is empty for
  // visitors, so "has a file" comes from the server's downloadable id list.
  const withFile = await downloadableIds("printable");
  const available = { isPublished: true };
  const filed = (page) => (page?.items || page || []).filter((row) => withFile.has(String(row.id)));
  const pick = (rows) => rows.find((row) => isCompleteBookOrStoryFile(row)) || null;
  const linked = filed(
    await base44.entities.Printable.filter(
      { ...available, related_book: book.id }, { sort: "sortOrder", limit: 20 }
    )
  );
  const own = pick(linked);
  if (own || linked.length) return own;

  const names = [];
  if (book.slug) names.push({ slug: { $regex: `^${escapeRegex(book.slug)}(?:-|$)` } });
  if (book.title) names.push({ title: { $regex: `^${escapeRegex(book.title)}(?:\\s|-|$)` } });
  if (!names.length) return null;
  const page = await base44.entities.Printable.filter(
    { ...available, $or: names }, { sort: "sortOrder", limit: 20 }
  );
  return pick(filed(page));
}
