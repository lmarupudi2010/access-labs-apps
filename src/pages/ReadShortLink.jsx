import React, { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { readSlug } from "@/lib/readSlug";

// Permanent short link from the printed QR campaign: /read/{slug}.
// Resolves the book with the frozen QR slug rule, then hands off to the
// existing reader route /read-along/{bookId} so narration, entitlement gating
// and the language picker behave exactly as they do from the catalog.
export default function ReadShortLink() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [status, setStatus] = useState("loading");
  const [bookId, setBookId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      const wanted = readSlug(slug);
      if (!wanted) {
        setStatus("notfound");
        return;
      }
      // Fast path: the stored slug is computed with this same rule.
      const stored = await base44.entities.Book.filter({ slug: wanted }, null, 2).catch(() => []);
      let found = (stored || [])[0] || null;
      // Safety net for a stored slug that ever drifts from the printed rule.
      if (!found || readSlug(found.slug) !== wanted) {
        const all = await base44.entities.Book.list("-created_date", 500).catch(() => []);
        found = (all || []).find((b) => readSlug(b.title) === wanted) || null;
      }
      if (cancelled) return;
      if (!found) {
        setStatus("notfound");
        return;
      }
      setBookId(found.id);
      setStatus("redirect");
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (status === "redirect" && bookId) return <Navigate to={`/read-along/${bookId}`} replace />;
  if (settingLoading || status === "loading") return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Opening your book",
        description: "Taking you to the book you asked for.",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-16">
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 md:p-12 text-center">
          <BookOpen className="w-10 h-10 mx-auto text-primary/40" strokeWidth={1.5} />
          <h1 className="mt-4 text-2xl font-extrabold text-foreground">We couldn&apos;t find that book</h1>
          <p className="mt-2 text-muted-foreground">
            This read-along link may be mistyped, or the book may no longer be available.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-6">
            <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Browse the library
            </Link>
            <Link to="/" className="inline-flex items-center gap-1.5 text-primary font-semibold">
              Go to the home page
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}