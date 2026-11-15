import React, { useEffect } from "react";
import { BookOpen, Calendar } from "lucide-react";
import CategoryCard from "@/components/browse/CategoryCard";
import {
  AGE_BANDS,
  THEME_ORDER,
  ageBandCounts,
  ageBandsFor,
  ageRangeOf,
  themeLabel,
  themeTags,
} from "@/lib/bookFilters";

const THEME_LIMIT = 12;

function inBand(book, band) {
  const range = ageRangeOf(book);
  if (!range) return false;
  return range[0] <= band.max && range[1] >= band.min;
}

// "Browse by theme and age": the shortcut cards that used to be a separate page,
// now a section of the one catalogue at /books. Each card opens this same page
// with that filter already applied, so a pick lands on real books.
export default function BrowseShortcuts({ books = [] }) {
  // The nav link "Browse by age" carries #browse-by-age, and the cards only
  // exist once the books have loaded, so the anchor is honoured here — otherwise
  // a phone lands at the top of the page.
  useEffect(() => {
    if (!books.length || window.location.hash !== "#browse-by-age") return;
    const timer = window.setTimeout(() => {
      document.getElementById("browse-by-age")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [books.length]);

  // Themes are the real subjects a book carries, most-used first, capped short.
  const themeCount = {};
  for (const book of books) {
    for (const theme of themeTags(book)) themeCount[theme] = (themeCount[theme] || 0) + 1;
  }
  const themes = THEME_ORDER.filter((theme) => themeCount[theme] > 0)
    .sort((a, b) => themeCount[b] - themeCount[a])
    .slice(0, THEME_LIMIT);

  // Only the bands the catalogue really fills are offered — the same rule the
  // filter panel uses.
  const bandCounts = ageBandCounts(books);
  const ages = ageBandsFor(books).map((band) => ({ ...band, count: bandCounts[band.id] }));

  // Each card shows a real cover from the books inside it.
  const themeCover = {};
  const ageCover = {};
  for (const book of books) {
    const cover = book.coverImageUrl;
    if (!cover) continue;
    for (const theme of themeTags(book)) if (!themeCover[theme]) themeCover[theme] = cover;
    for (const band of AGE_BANDS) if (!ageCover[band.id] && inBand(book, band)) ageCover[band.id] = cover;
  }

  if (themes.length === 0 && ages.length === 0) return null;

  return (
    <section id="browse-by-age" className="mt-14 scroll-mt-24 border-t border-border pt-10">
      <h2 className="text-2xl font-extrabold text-foreground">Browse by theme and age</h2>
      <p className="mt-2 text-muted-foreground max-w-2xl">
        Jump straight to the stories that fit your child best. Each card applies that filter to this
        same page, so the address always matches what you see.
      </p>

      {themes.length > 0 && (
        <div className="mt-8">
          <div className="flex items-center gap-2 mb-4">
            <BookOpen className="w-5 h-5 text-accent" />
            <h3 className="text-lg font-extrabold text-foreground">Browse by theme</h3>
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {themes.map((theme) => (
              <CategoryCard
                key={theme}
                to={`/books?theme=${encodeURIComponent(theme)}`}
                title={themeLabel(theme)}
                count={themeCount[theme]}
                countLabel={themeCount[theme] === 1 ? "book" : "books"}
                image={themeCover[theme]}
                icon={BookOpen}
              />
            ))}
          </div>
        </div>
      )}

      {ages.length > 0 && (
        <div className="mt-10">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-primary" />
            <h3 className="text-lg font-extrabold text-foreground">Browse by age range</h3>
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {ages.map((band) => (
              <CategoryCard
                key={band.id}
                to={`/books?age=${encodeURIComponent(band.id)}`}
                title={band.label}
                count={band.count}
                countLabel={band.count === 1 ? "title" : "titles"}
                image={ageCover[band.id]}
                icon={Calendar}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}