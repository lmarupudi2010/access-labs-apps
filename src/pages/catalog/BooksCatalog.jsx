import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import CatalogLayout from "@/components/catalog/CatalogLayout";
import { BookCard } from "@/components/catalog/CatalogCards";
import AuthorSection from "@/components/home/AuthorSection";
import AiBookRecommendations from "@/components/catalog/AiBookRecommendations";
import ColoringBooksButton from "@/components/shared/ColoringBooksButton";
import { AGE_BANDS, THEME_ORDER, ageRangeOf, themeLabel, themeTags } from "@/lib/bookFilters";
import {
  LANGUAGE_IDS,
  bookInLanguage,
  bookLanguages,
  languageLabel,
  languagesComingSoon,
} from "@/lib/languages";

// A facet must offer real subjects, never the raw free-text field: series and
// volume labels ("Book 1 of 15", "Volume 3 of 10") and sentence-length values are
// dropped. The themes shown are the canonical ones that actually have books,
// most-used first, capped to a short list.
const THEME_LIMIT = 12;
const AGE_LABELS = Object.fromEntries(AGE_BANDS.map((b) => [b.id, b.label]));

function inBand(item, band) {
  const range = ageRangeOf(item);
  if (!range) return false;
  return range[0] <= band.max && range[1] >= band.min;
}

function themeOptions(books) {
  const counts = {};
  for (const b of books) for (const t of themeTags(b)) counts[t] = (counts[t] || 0) + 1;
  return THEME_ORDER.filter((t) => counts[t] > 0)
    .sort((a, b) => counts[b] - counts[a])
    .slice(0, THEME_LIMIT);
}

// The 26 overlapping bands the records carry are grouped into the four bands the
// catalogue already uses, and only bands with a book in them are offered.
function ageOptions(books) {
  return AGE_BANDS.filter((band) => books.some((b) => inBand(b, band))).map((band) => band.id);
}

export default function BooksCatalog() {
  React.useEffect(() => {
    applySeo({
      title: "Books & guides catalogue",
      description:
        "Every original title with its age range, themes and reading level, plus the parent guides that pair with our stories.",
      path: "/Catalog/Books",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <CatalogLayout
        entityName="Book"
        title="Books & Guides"
        sectionLabel="Books"
        valueFilters={[
          {
            key: "ageRange",
            label: "Age Group",
            optionsFrom: ageOptions,
            labelFor: (id) => AGE_LABELS[id] || id,
            // An older shared link that carries a raw band still resolves.
            match: (book, id) => {
              const band = AGE_BANDS.find((b) => b.id === id);
              return band ? inBand(book, band) : book.ageRange === id;
            },
          },
          { key: "readingLevel", label: "Reading Level", accessor: (b) => b.readingLevel },
          // Every language is listed; one the shelf holds no titles in is marked
          // coming soon instead of being left out.
          {
            key: "language",
            label: "Language",
            options: LANGUAGE_IDS,
            accessor: (b) => bookLanguages(b).join(","),
            splitOn: ",",
            labelFor: languageLabel,
            disabledWhen: (records) => languagesComingSoon(records, bookInLanguage),
          },
          {
            key: "theme",
            label: "Theme",
            optionsFrom: themeOptions,
            labelFor: themeLabel,
            match: (book, slug) => themeTags(book).includes(slug),
          },
        ]}
        priceAccessor={(b) => b.price}
        freeAccessor={(b) => b.isFree === true}
        nameAccessor={(b) => b.title}
        searchFields={(b) => [
          b.title,
          b.author,
          b.category,
          b.themes,
          b.ageRange,
          b.readingLevel,
          Array.isArray(b.character_names) ? b.character_names.join(" ") : "",
        ]}
        renderCard={(b) => <BookCard book={b} />}
        topSlot={({ selectedValues, filtered }) => (
          <>
            <div className="mb-6">
              <ColoringBooksButton />
            </div>
            <AiBookRecommendations selectedValues={selectedValues} books={filtered} />
          </>
        )}
      />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}