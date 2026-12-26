// Draw Every Animal is three published books. The drawing pages live on the
// complete collection, split into three PDFs:
//   part 1 — Books 1 and 2
//   part 2 — Books 3 and 4
//   part 3 — Book 5
// The pair books have no PDF of their own. A draw link for one of them opens
// the part whose own text names those books.

export const COMPLETE_DRAW_SLUG = "draw-every-animal-complete-5-book-collection";

export function isDrawEveryAnimalBook(book) {
  const title = String(book?.title || "");
  const slug = String(book?.slug || "");
  return /draw every animal/i.test(title) || /draw-every-animal/i.test(slug);
}

// "Draw Every Animal Book 3 - Parents and Teachers Guide" → 3.
export function animalBookNumber(text) {
  const match = /draw every animal book\s+(\d+)/i.exec(String(text || ""));
  if (!match) return 0;
  const number = Number(match[1]);
  return number >= 1 && number <= 5 ? number : 0;
}

// Book numbers named in a title or a part's "books" line.
// "Books 1 and 2" and "Books 1-2" are the same pair. A complete-set title
// names no single book, so it returns an empty set.
export function bookNumbers(text) {
  const value = String(text || "").toLowerCase();
  if (/complete/.test(value)) return new Set();
  const nums = new Set();
  const range = /books?\s*(\d+)\s*[-–]\s*(\d+)/.exec(value);
  if (range) {
    const start = Number(range[1]);
    const end = Number(range[2]);
    const from = Math.min(start, end);
    const to = Math.max(start, end);
    for (let n = from; n <= to && n - from < 10; n += 1) nums.add(n);
  }
  const pair = /books?\s*(\d+)\s+and\s+(\d+)/.exec(value);
  if (pair) {
    nums.add(Number(pair[1]));
    nums.add(Number(pair[2]));
  }
  for (const match of value.matchAll(/books?\s+(\d+)/g)) nums.add(Number(match[1]));
  return nums;
}

export function drawingParts(book) {
  const parts = Array.isArray(book?.parts) ? book.parts : [];
  return parts
    .map((part, index) => {
      const label = String(part?.label || "").trim();
      const pdfUrl = String(part?.pdfUrl || "").trim();
      if (!label && !pdfUrl) return null;
      return {
        index,
        label: label || `Part ${index + 1}`,
        books: String(part?.books || "").trim(),
        pages: Number(part?.pages) || 0,
        pdfUrl,
      };
    })
    .filter(Boolean);
}

function overlaps(left, right) {
  for (const number of left) {
    if (right.has(number)) return true;
  }
  return false;
}

// "1 of 3". The total is the number of parts this book actually has.
export function partChoiceLabel(number, total) {
  return `${number} of ${total}`;
}

// Parts shown before any page loads. A book with its own PDFs uses those.
// One of the five Draw Every Animal books borrows the whole set, so the
// buttons are 1 of 3, 2 of 3, and 3 of 3 when the set has three parts.
export function drawPartChoices(book, hostParts) {
  const own = drawingParts(book);
  if (own.length) return own;
  const available = Array.isArray(hostParts) ? hostParts : [];
  if (isDrawEveryAnimalBook(book) && available.length) return available;
  return partsForBook(book, available);
}

// Parts this book can be drawn from. A book that carries its own PDFs uses
// those. A pair book uses the collection part that names the same books.
export function partsForBook(book, hostParts) {
  const own = drawingParts(book);
  if (own.length) return own;
  const available = Array.isArray(hostParts) ? hostParts : [];
  const wanted = bookNumbers(book?.title);
  if (!wanted.size) return available;
  const matched = available.filter((part) => overlaps(wanted, bookNumbers(`${part.label} ${part.books}`)));
  return matched.length ? matched : available;
}

export function partForAnimalBook(bookNumber) {
  if (bookNumber === 1 || bookNumber === 2) return 1;
  if (bookNumber === 3 || bookNumber === 4) return 2;
  if (bookNumber === 5) return 3;
  return 0;
}

export function drawViewPath(book) {
  const slug = String(book?.slug || book?.id || "").trim();
  if (!slug) return "";
  // A single Draw Every Animal book opens the part that holds that book,
  // not the list of three parts.
  const part = partForAnimalBook(animalBookNumber(book?.title));
  if (part && !drawingParts(book).length) return `/draw/${encodeURIComponent(slug)}/${part}`;
  return `/draw/${encodeURIComponent(slug)}`;
}

// The parent-guide card for Book 1–5 opens the drawing PDF that contains it.
export function guideDrawPath(record) {
  const part = partForAnimalBook(animalBookNumber(record?.title));
  if (!part) return "";
  return `/draw/${COMPLETE_DRAW_SLUG}/${part}`;
}
