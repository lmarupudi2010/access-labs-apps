import { base44 } from "@/api/base44Client";
import { resolveImage } from "@/lib/recordImage";

// A printable sheet that carries no picture of its own shows the cover of the
// book it belongs to (Printable.related_book), so no tile is left as a text
// placeholder. One book query for the whole page, keyed by printable id.
export async function loadPrintableCovers(items) {
  const list = Array.isArray(items) ? items : [];
  const ids = [...new Set(list.map((item) => item.related_book).filter(Boolean))];
  const covers = new Map();
  if (ids.length) {
    const page = await base44.entities.Book
      .filter({ id: { $in: ids } }, { limit: ids.length })
      .catch(() => ({ items: [] }));
    for (const book of page.items || []) {
      const cover = resolveImage(book);
      if (cover) covers.set(book.id, cover);
    }
  }
  return new Map(
    list.map((item) => [item.id, resolveImage(item) || covers.get(item.related_book) || null])
  );
}