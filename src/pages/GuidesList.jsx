import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, BookOpen, FileText, Heart } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import GuideCard from "@/components/guides/GuideCard";
import GuideThemeFilter from "@/components/guides/GuideThemeFilter";
import ColoringBooksButton from "@/components/shared/ColoringBooksButton";
import { applySeo } from "@/lib/seo";

// Parent & teacher guides — article list at /guides.
export default function GuidesList() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [guides, setGuides] = useState([]);
  const [related, setRelated] = useState({ booksById: {}, printablesById: {} });
  const [loading, setLoading] = useState(true);
  // Which theme chip is selected. Filtering happens in the loaded list, so the
  // grid changes the instant a chip is picked.
  const [activeTheme, setActiveTheme] = useState("all");

  useEffect(() => {
    (async () => {
      const rows = await base44.entities.Guide.filter({ status: "published" }, "-created_date", 100).catch(() => []);
      const list = rows || [];
      setGuides(list);
      setLoading(false);

      // Fetch the books and printables each guide pairs with, so cards can show them.
      const bookIds = [...new Set(list.flatMap((g) => g.related_books || []))];
      const printableIds = [...new Set(list.flatMap((g) => g.related_printables || []))];
      const [books, printables] = await Promise.all([
        bookIds.length ? base44.entities.Book.filter({ id: { $in: bookIds } }).catch(() => []) : [],
        printableIds.length ? base44.entities.Printable.filter({ id: { $in: printableIds } }).catch(() => []) : [],
      ]);
      const booksById = {};
      (books || []).forEach((b) => { booksById[b.id] = b; });
      const printablesById = {};
      (printables || []).forEach((p) => { printablesById[p.id] = p; });
      setRelated({ booksById, printablesById });
    })();
    applySeo({
      title: "Parent & Teacher Guides",
      description:
        "Short, practical guides for parents and teachers: reading aloud, online safety, and talking about stranger awareness without fear.",
      path: "/guides",
    });
  }, []);

  if (settingLoading || loading) return <PageLoader />;

  const visibleGuides =
    activeTheme === "all"
      ? guides
      : guides.filter((guide) => (guide.theme || "").trim() === activeTheme);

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
          <p className="mt-3 text-base font-bold text-primary">All our parent guides are free.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-card border border-border text-foreground/80">
              <Heart className="w-3.5 h-3.5 text-coral" /> Calm, practical
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-card border border-border text-foreground/80">
              <BookOpen className="w-3.5 h-3.5 text-primary" /> Paired with stories
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-card border border-border text-foreground/80">
              <FileText className="w-3.5 h-3.5 text-accent-foreground" /> Paired with printables
            </span>
          </div>
          <div className="mt-5">
            <ColoringBooksButton />
          </div>
        </header>

        {guides.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <BookOpen className="w-10 h-10 mx-auto text-muted-foreground/40" strokeWidth={1.5} />
            <p className="mt-4 text-muted-foreground">Our first guides are being written. Check back soon.</p>
          </div>
        ) : (
          <>
            <GuideThemeFilter guides={guides} active={activeTheme} onChange={setActiveTheme} />
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleGuides.map((guide) => (
                <GuideCard
                  key={guide.id}
                  guide={guide}
                  booksById={related.booksById}
                  printablesById={related.printablesById}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}