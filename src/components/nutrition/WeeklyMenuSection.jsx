import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, Download, Apple, Sun, Cookie, Moon, Info } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { downloadWeeklyMenuPdf } from "@/lib/weeklyMenuPdf";

const BANDS = [
  { slug: "3-5", label: "Ages 3–5" },
  { slug: "6-8", label: "Ages 6–8" },
  { slug: "9-12", label: "Ages 9–12" },
];

const MEALS = [
  { key: "breakfast", label: "Breakfast", Icon: Sun },
  { key: "lunch", label: "Lunch", Icon: Apple },
  { key: "snack", label: "Snack", Icon: Cookie },
  { key: "dinner", label: "Dinner", Icon: Moon },
];

export default function WeeklyMenuSection() {
  const [menus, setMenus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [band, setBand] = useState("3-5");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    base44.entities.WeeklyMenu
      .filter({ isPublished: true }, { sort: "sortOrder", limit: 10 })
      .then((page) => { if (!cancelled) setMenus(page.items || []); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const active = useMemo(
    () => menus.find((m) => m.age_band === band) || null,
    [menus, band]
  );

  const handleDownload = () => {
    if (!active) return;
    setDownloading(true);
    try { downloadWeeklyMenuPdf(active); } finally { setDownloading(false); }
  };

  return (
    <section className="mt-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-accent/15 text-accent-foreground">
            <CalendarDays className="w-3.5 h-3.5" /> Weekly Menus
          </span>
          <h2 className="mt-3 font-display text-2xl md:text-3xl font-extrabold text-foreground">
            A full week of meals, planned by age
          </h2>
          <p className="mt-2 text-muted-foreground max-w-2xl">
            Seven days of breakfast, lunch, snack, and dinner for each age band — read it here or
            download the printable to keep on your fridge.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {BANDS.map((b) => (
          <button
            key={b.slug}
            type="button"
            onClick={() => setBand(b.slug)}
            className={`px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
              band === b.slug
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-foreground border-border hover:border-primary"
            }`}
          >
            {b.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
          Loading this week's menu…
        </div>
      ) : !active ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
          A weekly menu for this age is on the way. Check back soon.
        </div>
      ) : (
        <div className="mt-6">
          <div className="rounded-3xl bg-card border border-border p-6 md:p-8 soft-shadow">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl md:text-2xl font-extrabold text-foreground">
                  {active.title}
                </h3>
                {active.diet_name && (
                  <div className="mt-1 text-sm font-semibold text-primary">{active.diet_name}</div>
                )}
                {active.intro && (
                  <p className="mt-3 text-muted-foreground max-w-2xl">{active.intro}</p>
                )}
              </div>
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                {downloading ? "Preparing…" : "Download PDF"}
              </button>
            </div>

            {/* Day cards */}
            <div className="mt-6 grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {(active.days || []).map((d) => (
                <div key={d.day} className="rounded-2xl border border-border bg-background/60 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-display font-bold text-foreground">{d.day}</h4>
                  </div>
                  <ul className="space-y-2.5">
                    {MEALS.map(({ key, label, Icon }) => (
                      <li key={key} className="flex items-start gap-2.5">
                        <span className="mt-0.5 w-7 h-7 rounded-lg bg-accent/15 text-accent-foreground flex items-center justify-center shrink-0">
                          <Icon className="w-3.5 h-3.5" strokeWidth={2} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</div>
                          <div className="text-sm text-foreground leading-snug">{d[key] || "—"}</div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {d.notes && (
                    <p className="mt-3 pt-3 border-t border-border text-xs text-muted-foreground italic">
                      {d.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {(active.nutritional_note || active.tips) && (
              <div className="mt-6 grid md:grid-cols-2 gap-4">
                {active.nutritional_note && (
                  <div className="rounded-2xl bg-secondary/50 border border-border p-5">
                    <div className="flex items-center gap-2 mb-2">
                      <Info className="w-4 h-4 text-primary" />
                      <h4 className="font-bold text-foreground">What this week delivers</h4>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{active.nutritional_note}</p>
                  </div>
                )}
                {active.tips && (
                  <div className="rounded-2xl bg-secondary/50 border border-border p-5">
                    <div className="flex items-center gap-2 mb-2">
                      <Apple className="w-4 h-4 text-primary" />
                      <h4 className="font-bold text-foreground">Dietitian tips</h4>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{active.tips}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}