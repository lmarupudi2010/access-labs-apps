import { base44 } from "@/api/base44Client";
import { reviewSummary } from "@/lib/reviewStats";

// The browser side of the one count definition (base44/functions/getCatalogCounts).
// Every page reads these keys and nothing else, so a figure shown in two places
// is the same number by construction:
//   stories    → published read-along books        (/books, "Read-along stories")
//   books      → every published book record       (catalogue-wide labels only)
//   pages      → sum of pageCount of those books   ("Illustrated story pages")
//   printables → published Printable records, bundles excluded (/Catalog/Printables)
//   safety     → published SafetyPrintable records (/safety-printables)
//   digital    → published paid digital items      (/Shop, /Catalog/Digital)
//   menus      → published WeeklyMenu records      (/nutrition)
export async function fetchCatalogCounts() {
  const [response, reviews] = await Promise.all([
    base44.functions.invoke("getCatalogCounts").catch(() => null),
    base44.entities.Review.filter({ status: "approved" }, null, 200).catch(() => []),
  ]);
  const counts = (response && response.data) || {};
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const { average, count } = reviewSummary(reviews);

  return {
    stories: num(counts.stories),
    books: num(counts.books),
    pages: num(counts.pages),
    printables: num(counts.printables),
    safety: num(counts.safety),
    digital: num(counts.digital),
    menus: num(counts.menus),
    // The ages the published stories cover — null when the catalogue is empty.
    ageMin: typeof counts.ageMin === "number" ? counts.ageMin : null,
    ageMax: typeof counts.ageMax === "number" ? counts.ageMax : null,
    rating: { average, count },
  };
}