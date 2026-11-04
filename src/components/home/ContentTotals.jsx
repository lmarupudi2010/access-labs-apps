import React from "react";
import { BookOpen, ShieldCheck, Apple, FileText } from "lucide-react";

// Data-driven "by the numbers" band: surfaces the real size of the catalog so
// visitors feel the breadth of the library. Every figure is the exact live count
// from the server (useHomeData → getCatalogCounts) — nothing is rounded up or
// typed in.

export default function ContentTotals({ bookCount = 0, safetyCount = 0, menuCount = 0, pageCount = 0 }) {
  const stats = [
    bookCount > 0 ? { value: bookCount.toLocaleString(), label: "Original stories", Icon: BookOpen } : null,
    pageCount > 0 ? { value: pageCount.toLocaleString(), label: "Illustrated story pages", Icon: FileText } : null,
    safetyCount > 0 ? { value: safetyCount.toLocaleString(), label: "Safety printables", Icon: ShieldCheck } : null,
    menuCount > 0 ? { value: String(menuCount), label: "Age-banded menus", Icon: Apple } : null,
  ].filter(Boolean);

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