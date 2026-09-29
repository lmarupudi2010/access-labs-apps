import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, ShieldCheck, Eye, HeartHandshake, Phone } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookTile from "@/components/books/BookTile";
import PrintableCard from "@/components/shared/PrintableCard";
import GuideCard from "@/components/guides/GuideCard";
import { themeTags } from "@/lib/bookFilters";
import { usePageMeta } from "@/lib/seo";

const SAFETY_RE = /safe|safety|stranger|online|screen|boundar|consent|trust/i;

const PROMISES = [
  {
    Icon: ShieldCheck,
    title: "No tracking, ever",
    body: "This corner is a reading room, not a monitoring app. There is no location tracking, no SOS button and nothing that watches your child.",
  },
  {
    Icon: Eye,
    title: "Nothing about your child is stored",
    body: "We never ask for a child's name, age, photo or school. Worksheets are filled in on paper, at home.",
  },
  {
    Icon: HeartHandshake,
    title: "Talk-first resources",
    body: "Every guide is written to help a grown-up start a calm conversation — never to frighten a child.",
  },
  {
    Icon: Phone,
    title: "Emergency details stay on paper",
    body: "The contacts card is a printable for your fridge, not a form on our site.",
  },
];

// Family Safety Corner: a content hub of safety-themed stories, printables and
// grown-up guides. Deliberately no tracking, no SOS, no child data.
export default function FamilySafety() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [books, setBooks] = useState([]);
  const [printables, setPrintables] = useState([]);
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);

  usePageMeta({
    title: "Family Safety Corner",
    description:
      "Safety-themed stories, printable resources and grown-up guides — family screen-time agreements, emergency contacts cards, My Safe Adults and more. No tracking, no child data.",
    path: "/safety",
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [bookRows, printableRows, guideRows] = await Promise.all([
        base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500).catch(() => []),
        base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 200).catch(() => []),
        base44.entities.Guide.filter({ status: "published" }, "-updated_date", 100).catch(() => []),
      ]);
      if (cancelled) return;
      setBooks(
        (bookRows || [])
          .filter((b) => themeTags(b).includes("safety") || SAFETY_RE.test(String(b.themes || "")))
          .slice(0, 6)
      );
      setPrintables(
        (printableRows || []).filter(
          (p) => p.skill === "safety" || SAFETY_RE.test(String(p.themes || "")) || SAFETY_RE.test(String(p.title || ""))
        )
      );
      setGuides((guideRows || []).filter((g) => SAFETY_RE.test(`${g.theme || ""} ${g.title || ""}`)));
      setLoading(false);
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
          <span className="text-foreground font-medium">Family Safety Corner</span>
        </nav>

        <header className="rounded-3xl bg-secondary/50 border border-border p-8 md:p-12">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/20 text-accent-foreground text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" /> Family Safety Corner
          </span>
          <h1 className="mt-4 text-4xl md:text-5xl font-extrabold text-foreground leading-tight text-balance">
            Calm safety habits, taught through stories
          </h1>
          <p className="mt-4 text-lg text-foreground/80 max-w-3xl leading-relaxed">
            Stories, printables and conversation guides for the safety lessons that are easiest to avoid
            and most worth having: who your safe adults are, what to do if you feel unsure, and how screens
            fit into family life. Everything here is a conversation starter you can print and use today.
          </p>
          <p className="mt-4 text-sm font-semibold text-muted-foreground">
            This is a content hub — not a tracking app. No location tracking, no SOS features, no child data.
          </p>
        </header>

        <section className="mt-14">
          <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">Printable safety toolkit</h2>
          <p className="mt-2 text-muted-foreground max-w-2xl">
            Print these, fill them in together and keep them where the family can find them.
          </p>
          {loading ? (
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-64 rounded-2xl bg-muted animate-pulse" />
              ))}
            </div>
          ) : printables.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
              Our safety printables are being prepared.
            </div>
          ) : (
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {printables.map((p) => (
                <PrintableCard key={p.id} item={p} />
              ))}
            </div>
          )}
        </section>

        <section className="mt-14">
          <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">Guides for grown-ups</h2>
          <p className="mt-2 text-muted-foreground max-w-2xl">
            How to have the conversation — without scaring anyone.
          </p>
          {guides.length === 0 && !loading ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
              Safety guides are on the way.
            </div>
          ) : (
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {guides.map((g) => (
                <GuideCard key={g.id} guide={g} />
              ))}
            </div>
          )}
        </section>

        {books.length > 0 && (
          <section className="mt-14">
            <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">Safety stories to read together</h2>
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {books.map((b) => (
                <BookTile key={b.id} book={b} />
              ))}
            </div>
            <Link to="/books?theme=safety" className="mt-6 inline-flex items-center gap-1.5 text-primary font-semibold">
              See all safety-themed stories <ChevronRight className="w-4 h-4" />
            </Link>
          </section>
        )}

        <section className="mt-14 grid sm:grid-cols-2 gap-6">
          {PROMISES.map(({ Icon, title, body }) => (
            <div key={title} className="rounded-2xl bg-card border border-border p-6 soft-shadow">
              <span className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Icon className="w-5 h-5" strokeWidth={2} />
              </span>
              <h3 className="mt-4 text-lg font-bold text-foreground">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{body}</p>
            </div>
          ))}
        </section>
      </div>
    </PageShell>
  );
}