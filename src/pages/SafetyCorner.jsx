import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, ShieldCheck, Lock, EyeOff, Ban, HeartPulse, Phone } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import BookTile from "@/components/books/BookTile";
import PrintableCard from "@/components/shared/PrintableCard";
import GuideCard from "@/components/guides/GuideCard";
import TimelySafetySection from "@/components/safety/TimelySafetySection";
import SafetyAlertsSignup from "@/components/safety/SafetyAlertsSignup";
import HowToPrintSection from "@/components/safety/HowToPrintSection";
import { applySeo } from "@/lib/seo";

// Family Safety Corner — a content hub, deliberately NOT a tracking app.
// It gathers safety stories, printable resources and grown-up guides. There is
// no location tracking, no SOS button, and nothing that collects data about a
// child anywhere on this page.
const SAFETY_PATTERN = /safe|safety|stranger|boundar|screen|emergency|kindness|careful|trusted/i;
const SAFETY_THEMES = ["safety", "courage", "feelings", "kindness"];

const PROMISES = [
  { Icon: EyeOff, text: "No location tracking" },
  { Icon: Ban, text: "No SOS button or tracking alerts" },
  { Icon: Lock, text: "We don't sell personal data or show ads in our stories." },
  { Icon: ShieldCheck, text: "Analytics only with your permission" },
];

export default function SafetyCorner() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [loading, setLoading] = useState(true);
  const [books, setBooks] = useState([]);
  const [printables, setPrintables] = useState([]);
  const [guides, setGuides] = useState([]);

  useEffect(() => {
    (async () => {
      const [allBooks, allPrintables, allGuides] = await Promise.all([
        base44.entities.Book.filter({ isPublished: true }, "sortOrder", 500).catch(() => []),
        base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 200).catch(() => []),
        base44.entities.Guide.filter({ status: "published" }, "-created_date", 100).catch(() => []),
      ]);
      setBooks(
        (allBooks || [])
          .filter((b) => {
            const tags = b.theme_tags || [];
            const text = `${b.title} ${b.description || ""} ${b.themes || ""}`;
            return tags.some((t) => SAFETY_THEMES.includes(t)) || SAFETY_PATTERN.test(text);
          })
          .slice(0, 8)
      );
      setPrintables(
        (allPrintables || [])
          .filter((p) => {
            const text = `${p.title} ${p.description || ""} ${p.category || ""} ${p.skill || ""}`;
            return p.skill === "safety" || p.skill === "feelings" || SAFETY_PATTERN.test(text);
          })
          .slice(0, 6)
      );
      setGuides(
        (allGuides || [])
          .filter((g) => {
            const text = `${g.title} ${g.theme || ""} ${g.summary || ""}`;
            return SAFETY_PATTERN.test(text);
          })
          .slice(0, 6)
      );
      setLoading(false);
    })();
    applySeo({
      title: "Family Safety Corner",
      description:
        "Timely seasonal safety tips and emergency numbers for your country, plus safety stories, printables and grown-up guides on online safety and stranger awareness.",
      path: "/safety",
    });
  }, []);

  if (settingLoading || loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Family Safety Corner</span>
        </nav>

        <header className="rounded-3xl bg-secondary/50 border border-border p-6 md:p-12">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
            <ShieldCheck className="w-3.5 h-3.5" /> Family Safety Corner
          </span>
          <h1 className="mt-5 font-display text-3xl md:text-5xl font-extrabold text-foreground leading-tight max-w-3xl">
            Calm, practical safety — for reading together, not tracking
          </h1>
          <p className="mt-5 text-lg text-muted-foreground max-w-2xl">
            This is a library of stories, printables and grown-up guides that help families talk
            about staying safe. It is not an app that watches your child.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {PROMISES.map(({ Icon, text }) => (
              <span
                key={text}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-card border border-border text-sm font-semibold text-foreground"
              >
                <Icon className="w-4 h-4 text-coral" strokeWidth={2} /> {text}
              </span>
            ))}
          </div>
        </header>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/emergency-contacts"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors soft-shadow"
          >
            <Phone className="w-4 h-4" /> Make your family contact list
          </Link>
          <Link
            to="/sick-day-planner"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 transition-colors soft-shadow"
          >
            <HeartPulse className="w-4 h-4" /> Open the Sick Day Care Planner
          </Link>
        </div>

        <TimelySafetySection />

        <SafetyAlertsSignup />

        <section className="mt-14">
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
            Safety stories to read together
          </h2>
          <p className="mt-2 text-muted-foreground max-w-2xl">
            Gentle picture books that open a conversation without frightening anyone.
          </p>
          {books.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
              Safety stories are on the way.
            </div>
          ) : (
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {books.map((book) => (
                <BookTile key={book.id} book={book} />
              ))}
            </div>
          )}
        </section>

        <section className="mt-16">
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
            Printable resources
          </h2>
          <p className="mt-2 text-muted-foreground max-w-2xl">
            Fill them in together and keep them on the fridge — a family screen-time agreement, an
            emergency contacts card, and a "My Safe Adults" worksheet.
          </p>
          {printables.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
              Printable safety resources are on the way.
            </div>
          ) : (
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {printables.map((item) => (
                <PrintableCard key={item.id} item={item} />
              ))}
            </div>
          )}
          <div className="mt-6">
            <Link to="/Catalog/Printables" className="inline-flex items-center gap-1.5 text-primary font-semibold">
              All free printables <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        <HowToPrintSection />

        <section className="mt-16">
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
            Guides for grown-ups
          </h2>
          <p className="mt-2 text-muted-foreground max-w-2xl">
            Online safety and stranger awareness, in plain language, with no scare tactics.
          </p>
          {guides.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
              Our safety guides are being written. Check back soon.
            </div>
          ) : (
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {guides.map((guide) => (
                <GuideCard key={guide.id} guide={guide} />
              ))}
            </div>
          )}
          <div className="mt-6">
            <Link to="/guides" className="inline-flex items-center gap-1.5 text-primary font-semibold">
              All parent &amp; teacher guides <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </div>
    </PageShell>
  );
}