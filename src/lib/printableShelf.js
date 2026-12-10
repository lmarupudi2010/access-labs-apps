import { base44 } from "@/api/base44Client";
import { isHiddenShelfDuplicate } from "@/lib/shelfDuplicates";

// A book publishes several PDFs (the complete book, the parents and teachers
// guide, worksheets, a classroom reader). The shelf lists every flagged file,
// so a parent guide does not hide the worksheets or the complete book. These
// helpers name a file's kind for the label under the title.
const KINDS = [
  { kind: "guide", match: /parents and teachers guide/i },
  { kind: "worksheets", match: /worksheets and answer key/i },
  { kind: "complete", match: /complete book/i },
  { kind: "classroom", match: /classroom reader/i },
];

export function printableKind(record) {
  const title = String(record?.title || "");
  const hit = KINDS.find((entry) => entry.match.test(title));
  return hit ? hit.kind : "other";
}

// Every flagged file is a card. A sheet with no book is a card of its own.
// Books 1–4 of Draw Every Animal each have a second parent-guide record whose
// PDF matches the five-book collection copy. The collection record stays.
// The pair-set record is left in place and only omitted here.
export function shelfCards(items) {
  return (Array.isArray(items) ? items : []).filter(
    (item) => item && (item.id || item.slug) && !isHiddenShelfDuplicate(item)
  );
}

// Two records can share one title (the same parent-guide name on two books).
// The card then carries the book's own title as well, so the pair can be told
// apart. A title that already names that book is left as it is.
export function titledShelfCards(items, booksById) {
  const cards = shelfCards(items);
  const books = booksById instanceof Map ? booksById : new Map();
  const counts = new Map();
  for (const item of cards) {
    const key = String(item.title || "").trim().toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return cards.map((item) => {
    const key = String(item.title || "").trim().toLowerCase();
    if ((counts.get(key) || 0) < 2) return item;
    const bookTitle = String(books.get(item.related_book)?.title || "").trim();
    if (!bookTitle) return item;
    if (String(item.title || "").toLowerCase().includes(bookTitle.toLowerCase())) return item;
    return { ...item, title: `${item.title} — ${bookTitle}` };
  });
}

// The published book behind each card, so the card can open the book page too.
// One query for the whole shelf, keyed by book id.
export async function loadShelfBooks(items) {
  const ids = [...new Set((Array.isArray(items) ? items : []).map((item) => item.related_book).filter(Boolean))];
  const books = new Map();
  if (!ids.length) return books;
  const page = await base44.entities.Book
    .filter({ id: { $in: ids } }, { limit: ids.length })
    .catch(() => ({ items: [] }));
  for (const book of page.items || []) {
    if (book.isPublished !== false && book.slug) {
      books.set(book.id, {
        title: book.title,
        slug: book.slug,
        bookType: book.bookType,
        category: book.category,
      });
    }
  }
  return books;
}