// Adult titles stay off the children's sitemap and counts. Same rule as
// src/lib/restrictedBooks.js: Novel type, Fiction aged 13+, Fiction with no age,
// or the adult health book.

function ageStart(book: any): number | null {
  const min = Number(book?.age_min);
  const max = Number(book?.age_max);
  if (Number.isFinite(min) && Number.isFinite(max) && min >= 0 && max >= min) return min;
  const text = String(book?.ageRange || "");
  const match = text.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/i) || text.match(/(\d+)\s*\+/);
  if (match) return Number(match[1]);
  return null;
}

const ADULT_HEALTH_SLUGS = [
  "complete-guide-for-health-and-fitness",
  "complete-health-and-fitness-guide-telugu",
];

function isAdultHealthBook(book: any): boolean {
  const slug = String(book?.slug || "").trim().toLowerCase();
  if (ADULT_HEALTH_SLUGS.includes(slug)) return true;
  return String(book?.title || "").trim().toLowerCase() === "complete health and fitness guide";
}

export function isAdultNovel(book: any): boolean {
  if (!book) return false;
  if (isAdultHealthBook(book)) return true;
  const type = String(book.bookType || "").trim().toLowerCase().replace(/[^a-z]/g, "");
  if (type === "novel") return true;
  const category = String(book.category || "").trim();
  if (category !== "Fiction" && category.toLowerCase() !== "novel") return false;
  const start = ageStart(book);
  if (start == null) return true;
  return start >= 13;
}
