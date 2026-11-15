import React from "react";
import { BookOpen, ShieldCheck, Apple, FileText } from "lucide-react";
import { COUNT_LABELS, showCount } from "@/lib/catalogCounts";

// Data-driven "by the numbers" band: surfaces the real size of the catalog so
// visitors feel the breadth of the library. Every figure is formatted by the one
// shared count module (src/lib/catalogCounts) — exact, grouped, never typed,
// rounded up or abbreviated. A count that has not loaded yet shows nothing, so
// the band never claims a false zero.
export default function ContentTotals({ bookCount = null, safetyCount = null, menuCount = null, pageCount = null }) {
  const stats = [
    { value: showCount(bookCount), label: COUNT_LABELS.stories, Icon: BookOpen },
    { value: showCount(pageCount), label: COUNT_LABELS.pages, Icon: FileText },
    { value: showCount(safetyCount), label: COUNT_LABELS.safety, Icon: ShieldCheck },
    { value: showCount(menuCount), label: COUNT_LABELS.menus, Icon: Apple },
  ].filter((stat) => stat.value);

  if (stats.length === 0) return null;

  return (
    <section className="container-pad mx-auto max-w-pad py-10">
      <div className="rounded-3xl bg-secondary/50 border border-border p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
          {stats.map(({ value, label, Icon }) => (
            <div key={label} className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" strokeWidth={2} />
              </span>
              <div>
                <div className="text-2xl font-extrabold text-foreground leading-none">{value}</div>
                <div className="text-xs text-muted-foreground mt-1">{label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}