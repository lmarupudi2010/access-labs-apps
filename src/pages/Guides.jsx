import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Compass } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import GuideCard from "@/components/guides/GuideCard";
import { usePageMeta } from "@/lib/seo";

// Parent & Teacher Guides — the article index.
export default function Guides() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);

  usePageMeta({
    title: "Parent & Teacher Guides",
    description:
      "Short, practical guides for parents and teachers — reading routines, online safety, stranger awareness and talking about feelings.",
    path: "/guides",
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const rows = await base44.entities.Guide.filter({ status: "published" }, "-updated_date", 100).catch(() => []);
      if (!cancelled) {
        setGuides(rows || []);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Guides</span>
        </nav>

        <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">Parent &amp; Teacher Guides</h1>
        <p className="mt-3 text-muted-foreground max-w-2xl">
          Short, practical reads for the grown-ups — how to talk about tricky topics and how to build a
          reading routine that sticks. Each guide comes with the books and printables that go with it.
        </p>

        {loading ? (
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-52 rounded-2xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : guides.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <span className="inline-flex w-14 h-14 rounded-2xl bg-muted text-muted-foreground items-center justify-center mb-4">
              <Compass className="w-7 h-7" strokeWidth={1.5} />
            </span>
            <p className="font-bold text-foreground text-lg">Guides are on the way</p>
            <p className="mt-1 text-muted-foreground">Our first guides are being written.</p>
          </div>
        ) : (
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {guides.map((g) => (
              <GuideCard key={g.id} guide={g} />
            ))}
          </div>
        )}

        <div className="mt-12 rounded-3xl bg-secondary/50 border border-border p-8">
          <h2 className="text-2xl font-extrabold text-foreground">Looking for safety resources?</h2>
          <p className="mt-2 text-muted-foreground max-w-2xl">
            The Family Safety Corner gathers our safety-themed stories, printables and guides in one place.
          </p>
          <Link
            to="/safety"
            className="mt-5 inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-accent text-accent-foreground font-bold hover:bg-accent/90 transition-colors"
          >
            Visit the Family Safety Corner
          </Link>
        </div>
      </div>
    </PageShell>
  );
}