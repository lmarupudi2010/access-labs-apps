import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import BookCard from "@/components/shared/BookCard";
import { ageMatches, parseAgeRange } from "@/lib/ageMatch";
import { bandLabel } from "@/lib/ageBands";

const MAX_RECS = 4;

// Stage score for a catalog title: the size of the overlap between its age
// range and the child's, with a nudge for books pitched at the reading level
// the parent set. Bigger overlap = closer to the child's developmental stage.
function stageScore(book, childRange, readingLevel) {
  const b = parseAgeRange(book.ageRange);
  let score = 0;
  if (b && childRange) {
    score = Math.min(b[1], childRange[1]) - Math.max(b[0], childRange[0]);
  }
  if (readingLevel && book.readingLevel === readingLevel) score += 1;
  return score;
}

// Age-matched storybook shelf for the Parent Dashboard. Reads the reader's
// age group (and reading level) from the parent's profile, keeps published
// books whose age range overlaps it, skips books already started, and ranks
// the closest stage matches first.
export default function RecommendedStorybooks({ excludeBookIds }) {
  const [state, setState] = useState({
    loading: true,
    ageGroup: "",
    readingLevel: "",
    recs: [],
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let profile = null;
      try {
        const user = await base44.auth.me();
        const list = await base44.entities.UserProfile.filter({ userId: user.id }, null, 1);
        profile = list && list[0];
      } catch {
        profile = null;
      }

      const ageGroup = profile?.ageGroup || "";
      const readingLevel = profile?.readingLevel || "";
      if (!ageGroup) {
        if (!cancelled) setState({ loading: false, ageGroup: "", readingLevel: "", recs: [] });
        return;
      }

      const books = await base44.entities.Book.filter(
        { isPublished: true },
        "sortOrder",
        100
      ).catch(() => []);
      if (cancelled) return;

      const childRange = parseAgeRange(ageGroup);
      const skip = excludeBookIds || new Set();
      const recs = (books || [])
        .filter((b) => ageMatches(b.ageRange, ageGroup) && !skip.has(b.id))
        .sort(
          (a, b) =>
            stageScore(b, childRange, readingLevel) -
              stageScore(a, childRange, readingLevel) ||
            (a.sortOrder || 0) - (b.sortOrder || 0)
        )
        .slice(0, MAX_RECS);

      setState({ loading: false, ageGroup, readingLevel, recs });
    })();
    return () => {
      cancelled = true;
    };
  }, [excludeBookIds]);

  const { loading, ageGroup, readingLevel, recs } = state;

  return (
    <section className="mt-10">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-xl font-extrabold text-foreground flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-accent" /> Recommended for Your Reader
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {ageGroup
              ? `Storybooks matched to ${bandLabel(ageGroup) || `ages ${ageGroup}`}${readingLevel ? ` · ${readingLevel}` : ""}`
              : "Set your reader's age to get story picks for their stage."}
          </p>
        </div>
        <Link
          to="/Catalog/Books"
          className="text-sm font-semibold text-primary hover:underline shrink-0"
        >
          Browse all
        </Link>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array.from({ length: MAX_RECS }).map((_, i) => (
            <div key={i} className="h-72 rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : !ageGroup ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
          <Sparkles className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" strokeWidth={1.5} />
          <p className="text-muted-foreground">
            Add your reader&rsquo;s age range so we can suggest stories that fit their stage.
          </p>
          <Link
            to="/onboarding"
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            Set age group
          </Link>
        </div>
      ) : recs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
          <p className="text-muted-foreground">
            No published storybooks match ages {ageGroup} yet.
          </p>
          <Link
            to="/Catalog/Books"
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            Browse the catalog
          </Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {recs.map((b) => (
            <BookCard key={b.id} book={b} />
          ))}
        </div>
      )}
    </section>
  );
}