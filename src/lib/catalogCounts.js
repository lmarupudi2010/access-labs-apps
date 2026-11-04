import { base44 } from "@/api/base44Client";
import { reviewSummary } from "@/lib/reviewStats";

// One source of truth for every catalogue figure the site advertises, so the
// hero, the home bands, the Shop and About can never drift apart. The counts
// are made server-side (BookPage is admin-only, so the browser cannot count it)
// and are the exact number of records the page each one points at lists:
//   books      → /books and /Catalog/Books        (published)
//   products   → /Shop and /Catalog/Digital       (published)
//   pages      → the illustrated spreads inside the books
//   safety     → /safety-printables               (published)
//   printables → /Catalog/Printables              (published)
//   menus      → /nutrition                       (published)
// The rating counts only approved reviews written by a real account — sample
// rows sit outside the average and the review count, exactly as reviewStats does.
export async function fetchCatalogCounts() {
  const [response, reviews] = await Promise.all([
    base44.functions.invoke("getCatalogCounts").catch(() => null),
    base44.entities.Review.filter({ isApproved: true }, null, 200).catch(() => []),
  ]);
  const counts = (response && response.data) || {};
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const { average, count } = reviewSummary(reviews);

  return {
    books: num(counts.books),
    products: num(counts.products),
    pages: num(counts.pages),
    safety: num(counts.safety),
    printables: num(counts.printables),
    menus: num(counts.menus),
    rating: { average, count },
  };
}