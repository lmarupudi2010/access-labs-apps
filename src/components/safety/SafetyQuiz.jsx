import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, ArrowRight, RefreshCw, BookOpen, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import SafetyPrintableCard from "@/components/safety/SafetyPrintableCard";
import { AGE_BAND_IDS, bandLabel } from "@/lib/ageBands";

// A brief two-question quiz for the safety hub: the child's age band, then the
// topics the family is working on. It then suggests matching safety printables
// (from the hub's loaded items) and published books (loaded here), ranked by
// age overlap and topic. Purely client-side; nothing is sent anywhere.

// The site-wide bands, so the quiz asks the same ages everything else uses.
const AGE_BANDS = [
  ...AGE_BAND_IDS.map((id) => ({ id, label: bandLabel(id) })),
  { id: "all", label: "All ages" },
];

const TOPICS = [
  { id: "emergency", label: "Emergency contacts", cats: ["Emergency & Contacts"], themes: ["safety"] },
  { id: "fire", label: "Fire & home safety", cats: ["Home & Fire"], themes: ["safety"] },
  { id: "online", label: "Online & screens", cats: ["Online & Screens"], themes: ["safety"] },
  { id: "body", label: "Body safety", cats: ["Body Safety"], themes: ["safety"] },
  { id: "road", label: "Outdoors & road", cats: ["Outdoors & Road"], themes: ["safety"] },
  { id: "strangers", label: "Safe adults & strangers", cats: ["Safe Adults"], themes: ["safety"] },
  { id: "feelings", label: "Big feelings & friendships", cats: [], themes: ["feelings", "empathy", "friendship"] },
  { id: "festivals", label: "Festivals & seasons", cats: ["India Seasonal Safety"], themes: [] },
];

// Does a record's age range overlap the chosen band? Records with no age info
// are treated as all-ages and always match.
function ageMatches(item, band) {
  if (band === "all") return true;
  const [lo, hi] = band.split("-").map(Number);
  let iMin = item.age_min;
  let iMax = item.age_max;
  if ((iMin == null || iMax == null) && item.age_band) {
    const [a, b] = item.age_band.split("-").map(Number);
    if (iMin == null) iMin = a;
    if (iMax == null) iMax = b;
  }
  if (iMin == null && iMax == null) return true;
  const low = iMin ?? 0;
  const high = iMax ?? 18;
  return lo <= high && hi >= low;
}

export default function SafetyQuiz({ items }) {
  const [step, setStep] = useState("age");
  const [age, setAge] = useState("");
  const [picked, setPicked] = useState([]);
  const [books, setBooks] = useState(null);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Book
      .filter({ status: "published" }, "-created_date", 100)
      .then((rows) => {
        if (!cancelled) setBooks(rows || []);
      })
      .catch(() => {
        if (!cancelled) setBooks([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = (id) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const reset = () => {
    setStep("age");
    setAge("");
    setPicked([]);
  };

  const results = useMemo(() => {
    if (step !== "results") return null;
    const topics = TOPICS.filter((t) => picked.includes(t.id));
    const cats = new Set(topics.flatMap((t) => t.cats));
    const themes = new Set(topics.flatMap((t) => t.themes));

    const printables = (items || [])
      .filter((it) => it.status === "published" && ageMatches(it, age))
      .filter((it) => cats.size === 0 || cats.has(it.category))
      .slice(0, 4);

    const matchedBooks = (books || [])
      .filter((b) => b.isPublished !== false)
      .filter((b) => ageMatches(b, age))
      .filter((b) => themes.size === 0 || (b.theme_tags || []).some((tg) => themes.has(tg)))
      .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0))
      .slice(0, 4);

    return { printables, books: matchedBooks };
  }, [step, picked, age, items, books]);

  return (
    <section className="mt-8 rounded-3xl border border-primary/15 bg-card p-6 md:p-7">
      <div className="flex items-start gap-3">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-accent/15 text-coral shrink-0">
          <Sparkles className="w-5 h-5" />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-coral">Quick quiz</p>
          <h2 className="mt-1 font-display text-xl md:text-2xl font-extrabold text-foreground">
            Find the right safety sheets and books
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground max-w-2xl">
            Two quick questions and we'll suggest printables and stories for your child.
          </p>
        </div>
      </div>

      {step === "age" && (
        <div className="mt-6">
          <p className="text-sm font-bold text-foreground mb-3">1. How old is your child?</p>
          <div className="flex flex-wrap gap-2.5">
            {AGE_BANDS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setAge(b.id);
                  setStep("topics");
                }}
                className={`px-4 py-2.5 rounded-2xl border font-semibold text-sm transition-all ${
                  age === b.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background hover:border-primary/40"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {step === "topics" && (
        <div className="mt-6">
          <p className="text-sm font-bold text-foreground mb-1">
            2. What are you working on right now?
          </p>
          <p className="text-xs text-muted-foreground mb-3">Pick as many as you like.</p>
          <div className="flex flex-wrap gap-2.5">
            {TOPICS.map((t) => {
              const on = picked.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggle(t.id)}
                  className={`px-4 py-2.5 rounded-2xl border font-semibold text-sm transition-all ${
                    on
                      ? "border-coral bg-coral/10 text-coral"
                      : "border-border bg-background hover:border-coral/40"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex items-center gap-4">
            <button
              type="button"
              disabled={picked.length === 0}
              onClick={() => setStep("results")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-primary/90 transition-colors"
            >
              Show suggestions <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={reset}
              className="text-sm font-semibold text-muted-foreground hover:text-foreground"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {step === "results" && results && (
        <div className="mt-6 space-y-7">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-sm text-muted-foreground">
              {age === "all"
                ? "For all ages"
                : `For a ${AGE_BANDS.find((b) => b.id === age)?.label.toLowerCase()} child`}
              {picked.length
                ? `, focusing on ${TOPICS.filter((t) => picked.includes(t.id))
                    .map((t) => t.label.toLowerCase())
                    .join(", ")}.`
                : "."}
            </p>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Start over
            </button>
          </div>

          <div>
            <h3 className="font-display text-lg font-extrabold text-foreground mb-4 flex items-center gap-2">
              <FileText className="w-4 h-4 text-coral" /> Printables
            </h3>
            {results.printables.length ? (
              <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
                {results.printables.map((it) => (
                  <SafetyPrintableCard key={it.id} item={it} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground rounded-2xl border border-dashed border-border bg-muted/30 p-5">
                No printables for that topic yet — try the book picks below, or pick another topic.
              </p>
            )}
          </div>

          <div>
            <h3 className="font-display text-lg font-extrabold text-foreground mb-4 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-coral" /> Books
            </h3>
            {results.books.length ? (
              <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
                {results.books.map((b) => (
                  <Link
                    key={b.id}
                    to={b.slug ? `/books/${b.slug}` : `/Catalog/Books/${b.id}`}
                    className="rounded-2xl bg-background border border-border p-4 hover:-translate-y-0.5 hover:border-primary/30 transition-all"
                  >
                    <div className="aspect-[3/4] rounded-xl overflow-hidden bg-muted mb-3">
                      {resolveImage(b) ? (
                        <Image
                          src={resolveImage(b)}
                          alt={`Cover of ${b.title}${b.author ? ` by ${b.author}` : ""}`}
                          fittingType="fill"
                          className="w-full h-full"
                        />
                      ) : null}
                    </div>
                    <h4 className="font-bold text-foreground leading-tight">{b.title}</h4>
                    {b.author ? (
                      <p className="text-xs text-muted-foreground mt-1">{b.author}</p>
                    ) : null}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground rounded-2xl border border-dashed border-border bg-muted/30 p-5">
                No books match that topic yet — try the printables above, or pick another topic.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}