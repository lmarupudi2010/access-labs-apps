import React, { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import BookCard from "@/components/shared/BookCard";
import { ageMatches } from "@/lib/ageMatch";
import { bandLabel } from "@/lib/ageBands";
import { withoutArchivedDuplicates } from "@/lib/archivedDuplicates";
import { withoutRestrictedBooks } from "@/lib/restrictedBooks";

// Age-aware "Recommended for You" shelf. Reads the signed-in user's
// UserProfile.ageGroup and surfaces published books whose ageRange overlaps.
// Renders nothing for logged-out users or users without an age group set.
export default function RecommendedByAge() {
  const [recs, setRecs] = useState([]);
  const [ageGroup, setAgeGroup] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let user = null;
      try {
        user = await base44.auth.me();
      } catch {
        user = null;
      }
      if (!user) {
        if (!cancelled) setLoading(false);
        return;
      }
      let profile = null;
      try {
        const list = await base44.entities.UserProfile.filter({ userId: user.id }, null, 1);
        profile = list && list[0];
      } catch {
        profile = null;
      }
      const ag = profile?.ageGroup;
      if (!ag) {
        if (!cancelled) setLoading(false);
        return;
      }
      if (cancelled) return;
      setAgeGroup(ag);
      const books = await base44.entities.Book.filter({ isPublished: true }, "sortOrder", 100).catch(() => []);
      if (cancelled) return;
      const matched = withoutRestrictedBooks(withoutArchivedDuplicates(books))
        .filter((b) => b.isPublished !== false && ageMatches(b.ageRange, ag))
        .slice(0, 8);
      setRecs(matched);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || recs.length === 0) return null;

  return (
    <section id="recommended-age" className="container-pad mx-auto max-w-pad py-20 scroll-mt-24">
      <div className="mb-10">
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-accent-foreground bg-accent/15 px-3 py-1 rounded-full">
          <Sparkles className="w-4 h-4" /> {bandLabel(ageGroup) || `For ages ${ageGroup}`}
        </div>
        <h2 className="mt-3 text-3xl md:text-4xl font-extrabold text-foreground text-balance">
          Recommended for You
        </h2>
        <p className="mt-2 text-muted-foreground">Books picked for your reader&rsquo;s age range.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {recs.map((b) => (
          <BookCard key={b.id} book={b} />
        ))}
      </div>
    </section>
  );
}