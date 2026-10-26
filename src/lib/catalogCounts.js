import { base44 } from "@/api/base44Client";
import { reviewSummary } from "@/lib/reviewStats";

// One source of truth for every catalogue figure the site advertises, so the
// hero, the home bands and the Shop can never drift apart. Each count is the
// exact number of records the page it points at actually lists:
//   books      → /books and /Catalog/Books        (published)
//   products   → /Shop and /Catalog/Digital       (published)
//   safety     → /safety-printables               (published)
//   printables → /Catalog/Printables              (published)
//   menus      → /nutrition                       (published)
// The rating counts only approved reviews written by a real account — sample
// rows sit outside the average and the review count, exactly as reviewStats does.
export async function fetchCatalogCounts() {
  const safe = (promise, fallback) => promise.catch(() => fallback);
  const [books, products, safety, printables, menus, reviews] = await Promise.all([
    safe(base44.entities.Book.count({ isPublished: true }), 0),
    safe(base44.entities.DigitalProduct.count({ isPublished: true }), 0),
    safe(base44.entities.SafetyPrintable.count({ status: "published" }), 0),
    safe(base44.entities.Printable.count({ isPublished: true }), 0),
    safe(base44.entities.WeeklyMenu.count({ isPublished: true }), 0),
    safe(base44.entities.Review.filter({ isApproved: true }, null, 200), []),
  ]);
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const { average, count } = reviewSummary(reviews);

  return {
    books: num(books),
    products: num(products),
    safety: num(safety),
    printables: num(printables),
    menus: num(menus),
    rating: { average, count },
  };
}