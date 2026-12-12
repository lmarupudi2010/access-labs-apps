import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { downloadableIds } from "@/lib/protectedDownloads";
import PrintableCard from "@/components/shared/PrintableCard";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  Headphones,
  Printer,
  Users,
  Check,
} from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { applySeo } from "@/lib/seo";
import { columnForPrintable } from "@/lib/freePrintableColumns";
import QuoteRequestForm from "@/components/schools/QuoteRequestForm";
import ClassroomPlanBlock from "@/components/teachers/ClassroomPlanBlock";
import ClassroomPlanFacts from "@/components/teachers/ClassroomPlanFacts";
import ClassroomLessonPlan from "@/components/teachers/ClassroomLessonPlan";

// The teacher's door into the site: how the read-along and the printables work
// in a classroom, where the free classroom printables and the Parent & Teacher
// Guides live, and a way to ask about a classroom licence. No price is quoted
// here — the classroom plan is priced in a reply, never invented on the page.
const READ_ALONG_POINTS = [
  "Open a book and read it to the whole class from the board: the pages and the narration move together.",
  "Five narration voices and three speeds, so a slow pace can follow a child's finger and a faster one keeps a fluent reader moving.",
  "The words highlight as the voice reads them, so children can track print while they listen.",
  "Works in any web browser on a phone, tablet, computer or classroom projector — nothing to install.",
  "Every child can also open the same book on their own device and read it again at their own pace.",
];

const PRINTABLE_POINTS = [
  "Free printables: colouring pages, activity sheets, habit charts and safety sheets, each with its own PDF.",
  "A printable lesson plan for a book, for teachers on the classroom tier.",
  "Safety sheets for the country your class is in, including emergency numbers to fill in together.",
  "Print one page or the whole pack — the ink-saver versions use less toner for a class set.",
];

export default function Teachers() {
  const { setting, loading } = useSiteSetting();
  const [showForm, setShowForm] = useState(false);
  // A few real classroom sheets, read from the printables library itself.
  const [printables, setPrintables] = useState([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      base44.entities.Printable.filter({ isPublished: true }, "sortOrder", 60),
      downloadableIds("printable"),
    ])
      .then(([rows, withFile]) => {
        if (cancelled) return;
        const items = rows?.items || rows || [];
        setPrintables(items.filter((item) => withFile.has(String(item.id)) && columnForPrintable(item)).slice(0, 3));
      })
      .catch(() => {
        if (!cancelled) setPrintables([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    applySeo({
      title: "For teachers: read-along and printables in the classroom",
      description:
        "How the read-along works on a classroom board or a child's device, where the free classroom printables and Parent & Teacher Guides live, and how to ask about a classroom licence.",
      path: "/teachers",
      // The brand mark is the only image this page owns; a share card never
      // borrows a book's cover.
      image: "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/e6446bb34_logo.png",
    });
  }, []);

  if (loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-12">
        <header className="rounded-3xl border border-border bg-secondary/40 p-6 md:p-12">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
            <GraduationCap className="h-3.5 w-3.5" /> For teachers
          </span>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-extrabold leading-tight text-foreground md:text-5xl">
            Read-along books and printables, made for a classroom
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-foreground/80">
            Everything here works on the screen you already have — a projector, a tablet trolley or
            the children's own devices — and the printables are free to print for your class.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/books"
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <BookOpen className="h-4 w-4" /> Browse the library
            </Link>
            <Link
              to="/free-printables"
              className="inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-5 py-3 font-semibold text-foreground hover:border-primary/40"
            >
              <Printer className="h-4 w-4" /> Free Printables
            </Link>
          </div>
        </header>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-border bg-card p-6">
            <Headphones className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="mt-2 font-display text-xl font-extrabold text-foreground">
              Read-along in the classroom
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-foreground/85">
              {READ_ALONG_POINTS.map((point) => (
                <li key={point} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <Link
              to="/read-for-me"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              What is a Read for Me edition? <ArrowRight className="h-4 w-4" />
            </Link>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6">
            <Printer className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="mt-2 font-display text-xl font-extrabold text-foreground">
              Printables in the classroom
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-foreground/85">
              {PRINTABLE_POINTS.map((point) => (
                <li key={point} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <Link
              to="/safety-printables"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              Safety sheets <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
        </div>

        {printables.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-xl font-extrabold text-foreground">
              Free classroom printables
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Print these for the class — each one is a free PDF.
            </p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {printables.map((item) => (
                <PrintableCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        <section className="mt-12 rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-xl font-extrabold text-foreground">
            Parent &amp; Teacher Guides
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-foreground/85">
            Where a guide has been written for a book, that book&rsquo;s own page carries a{" "}
            <strong>Parents and Teachers Guide</strong> link, so you can read the questions and the
            talking points for the story you are about to share. Every guide is also listed in one
            place.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              to="/guides"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              All guides <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/free-printables"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40"
            >
              Free classroom printables
            </Link>
          </div>
        </section>

        {/* The classroom licence, its trial and the student privacy rules,
            moved here from the old /schools page. */}
        <ClassroomPlanFacts />
        <ClassroomLessonPlan />

        {/* The two classroom prices, shown only once an admin has filled them
            in (Admin → Site). Empty means this block renders nothing. */}
        <ClassroomPlanBlock />

        <section className="mt-12 rounded-3xl border border-primary/20 bg-primary/5 p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-card px-3 py-1 text-xs font-bold text-primary">
                <Users className="h-3.5 w-3.5" /> Classroom plan
              </span>
              <h2 className="mt-3 font-display text-2xl font-extrabold text-foreground">
                One licence for your whole class
              </h2>
              <p className="mt-2 text-sm text-foreground/85">
                Tell us how many teachers and children you cover and we&rsquo;ll reply with the
                classroom price. No price is quoted on this page because a class licence is priced
                per school.
              </p>
            </div>
            {!showForm && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Request classroom pricing <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
          {showForm && (
            <div className="mt-6">
              <QuoteRequestForm />
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}