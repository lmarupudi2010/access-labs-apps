import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import BookCard from "@/components/shared/BookCard";
import { AGE_BANDS, bandForLowestAge, bandLabel } from "@/lib/ageBands";
import { MIN_BAND_ITEMS } from "@/lib/bookFilters";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import { withoutRestrictedBooks } from "@/lib/restrictedBooks";
import PlainTerm from "@/components/shared/PlainTerm";

// Only stories belong on this shelf: a colouring book, a collection or a guide
// is not something a parent picks by their child's age.
const STORY_CATEGORIES = ["picture book", "chapter book", "fiction"];

// What a card draws, so reading the whole shelf stays a small request.
const CARD_FIELDS = [
  "id", "slug", "title", "author", "category", "coverImageUrl", "ageRange",
  "age_min", "age_max", "age_band", "themes", "theme_tags", "price", "isFree",
  "price_digital_inr", "price_paper_usd", "price_paper_inr", "amazon_url",
  "kindle_url", "readAlongEnabled", "readAlongUrl", "hasReadForMe", "hasReadToMyself", "reading_level", "level_source",
  "reading_time_minutes", "word_count", "featured", "sortOrder",
];

const PER_BAND = 4;
const STORAGE_KEY = "homeAgeBand";

function savedBand() {
  try {
    return localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function rememberBand(id) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // A browser that blocks storage simply forgets the choice.
  }
}

// "Books for your child's age": one tap picks the child's band (0–2, 3–5, 6–8,
// 9–12, 13+) and the shelf shows the stories the catalogue files in that band,
// the same band rule the library's age filter uses, so the "See all" link opens
// exactly the books shown here. The choice is remembered on the device, so a
// returning visitor lands on their own child's shelf.
export default function RecommendedByBand() {
  const [books, setBooks] = useState([]);
  const [band, setBand] = useState(savedBand);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const page = await base44.entities.Book.filter(
        { isPublished: true },
        { sort: "-created_date", limit: 400, fields: CARD_FIELDS }
      ).catch(() => ({ items: [] }));
      if (cancelled) return;
      const stories = withoutRestrictedBooks(withoutArchivedDuplicates(page?.items || [])).filter(
        (book) => STORY_CATEGORIES.includes(String(book.category || "").trim().toLowerCase())
      );
      setBooks(stories);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Each band with the books the catalogue files in it.
  const byBand = useMemo(() => {
    const map = {};
    books.forEach((book) => {
      const id = bandForLowestAge(book);
      if (!id) return;
      if (!map[id]) map[id] = [];
      map[id].push(book);
    });
    return map;
  }, [books]);

  // A band is offered once the shelf really holds titles in it (five, the same
  // rule the library's age filter uses), so "Ages 0–2" stays hidden until the
  // library can fill it.
  const bands = useMemo(
    () => AGE_BANDS.filter((b) => (byBand[b.id] || []).length >= MIN_BAND_ITEMS),
    [byBand]
  );

  // The band shown: the visitor's own saved choice, else the one most of the
  // shelf is written for, so the section always has books in it.
  const activeBand = useMemo(() => {
    if (bands.some((b) => b.id === band)) return band;
    if (bands.some((b) => b.id === "3-5")) return "3-5";
    const best = bands.reduce(
      (top, b) => ((byBand[b.id] || []).length > (byBand[top?.id] || []).length ? b : top),
      bands[0]
    );
    return best?.id || "";
  }, [bands, band, byBand]);

  const pick = (id) => {
    setBand(id);
    rememberBand(id);
  };

  const shown = (byBand[activeBand] || []).slice(0, PER_BAND);
  if (!ready || !activeBand || shown.length === 0) return null;

  return (
    <section id="books-by-age" className="bg-secondary/40 scroll-mt-24">
      <div className="container-pad mx-auto max-w-pad py-14 md:py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1 text-sm font-semibold text-accent-foreground">
              <Sparkles className="w-4 h-4" /> Picked by age
            </div>
            <h2 className="mt-3 text-3xl md:text-4xl font-extrabold text-foreground text-balance">
              Books for your child&rsquo;s age
            </h2>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              Choose the band your child reads in and we&rsquo;ll show the stories written for it.
            </p>
            <PlainTerm term="age band" className="mt-2" />
          </div>
          <Link
            to={`/books?age=${activeBand}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-accent"
          >
            See all {bandLabel(activeBand).toLowerCase()} books <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Choose your child's age band">
          {bands.map((b) => {
            const active = b.id === activeBand;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => pick(b.id)}
                aria-pressed={active}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary"
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      </div>
    </section>
  );
}