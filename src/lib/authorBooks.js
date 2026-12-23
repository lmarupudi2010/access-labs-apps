import { base44 } from "@/api/base44Client";
import { authorCreditName } from "@/lib/authors";

// Every book record credits its author in one of two ways: the plain name, or
// "Recreated by <name>" for a retelling. Both are the same person (see
// authorCreditName), so an author's count and shelf read both spellings.
export function authorCredits(name) {
  const plain = authorCreditName(name);
  if (!plain) return [];
  return [plain, `Recreated by ${plain}`];
}

// How many published books this author is credited with.
export async function countAuthorBooks(name) {
  const credits = authorCredits(name);
  const counts = await Promise.all(
    credits.map((author) =>
      base44.entities.Book.count({ author, isPublished: true }).catch(() => 0)
    )
  );
  return counts.reduce((sum, n) => sum + (Number(n) || 0), 0);
}

// The published books this author is credited with, newest first.
export function filterAuthorBooks(name, options = {}) {
  const credits = authorCredits(name);
  return base44.entities.Book.filter(
    { isPublished: true, author: { $in: credits } },
    { sort: "-created_date", limit: 12, ...options }
  );
}