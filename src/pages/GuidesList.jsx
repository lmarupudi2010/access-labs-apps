import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import GuideCard from "@/components/guides/GuideCard";
import { applySeo } from "@/lib/seo";

// Parent & teacher guides — article list at /guides.
export default function GuidesList() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const rows = await base44.entities.Guide.filter({ status: "published" }, "-created_date", 100).catch(() => []);
      setGuides(rows || []);
      setLoading(false);
    })();
    applySeo({
      title: "Parent & Teacher Guides",
      description:
        "Short, practical guides for reading tricky themes with your child — from online safety and stranger awareness to big feelings.",
      path: "/guides",
    });
  }, []);

  if (settingLoading || loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Guides</span>
        </nav>

        <header className="max-w-3xl">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
            For grown-ups
          </span>
          <h1 className="mt-4 font-display text-3xl md:text-5xl font-extrabold text-foreground leading-tight">
            Parent &amp; Teacher Guides
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Short, calm guides for the conversations that matter — with the stories and printables
            that go with them.
          </p>
        </header>

        {guides.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <BookOpen className="w-10 h-10 mx-auto text-muted-foreground/40" strokeWidth={1.5} />
            <p className="mt-4 text-muted-foreground">Our first guides are being written. Check back soon.</p>
          </div>
        ) : (
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {guides.map((guide) => (
              <GuideCard key={guide.id} guide={guide} />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}