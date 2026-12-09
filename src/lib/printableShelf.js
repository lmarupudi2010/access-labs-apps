import { base44 } from "@/api/base44Client";

// A book publishes several PDFs (the complete book, the parents and teachers
// guide, worksheets, a classroom reader). The Free Printables shelf shows one
// card per book, so these helpers name a file's kind and choose which of a
// book's flagged files the card uses: the guide first, then the worksheets.
const KINDS = [
  { kind: "guide", match: /parents and teachers guide/i },
  { kind: "worksheets", match: /worksheets and answer key/i },
  { kind: "complete", match: /complete book/i },
  { kind: "classroom", match: /classroom reader/i },
];

// Order the shelf prefers when a book carries more than one flagged file.
const RANK = { guide: 0, worksheets: 1, complete: 2, classroom: 3, other: 4 };

export function printableKind(record) {
  const title = String(record?.title || "");
  const hit = KINDS.find((entry) => entry.match.test(title));
  return hit ? hit.kind : "other";
}

// One record per book: its guide, else its worksheets, else the single flagged
// file. A sheet with no book is a card of its own.
export function shelfCards(items) {
  const byBook = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const key = item.related_book || `solo:${item.id}`;
    const current = byBook.get(key);
    if (!current || RANK[printableKind(item)] < RANK[printableKind(current)]) {
      byBook.set(key, item);
    }
  }
  return Array.from(byBook.values());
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