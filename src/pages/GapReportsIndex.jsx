import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, FileText } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageLoader from "@/components/layout/PageLoader";
import { applySeo } from "@/lib/seo";
import { GAP_REPORTS, GAP_REPORT_GROUPS } from "@/lib/gapReports";

export default function GapReportsIndex() {
  const { setting, loading } = useSiteSetting();

  useEffect(() => {
    applySeo({
      title: "Kids content gap reports",
      description:
        "Read-only gap analysis for Access Labs children's shelves, teen (13+) inventory, and the children's-only shelf design.",
      path: "/admin/reports/content-gap",
    });
  }, []);

  if (loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
          <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
            <Link to="/" className="hover:text-primary">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-foreground font-medium">Content gap reports</span>
          </nav>

          <div className="max-w-3xl">
            <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">Kids content gap reports</h1>
            <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
              Read-only analysis from December 2026. These pages document competitor gaps by age band, the combined
              500-book sourcing note, and the design for filtering the children&apos;s shelf. They do not change catalog
              data, prices, checkout, or age gates on the rest of the site.
            </p>
          </div>

          <div className="mt-12 space-y-12">
            {GAP_REPORT_GROUPS.map((group) => {
              const items = GAP_REPORTS.filter((r) => r.group === group.id);
              if (!items.length) return null;
              return (
                <section key={group.id}>
                  <h2 className="text-sm font-bold uppercase tracking-[0.16em] text-muted-foreground">{group.label}</h2>
                  <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                    {items.map((report) => (
                      <li key={report.slug}>
                        <Link
                          to={`/admin/reports/content-gap/${report.slug}`}
                          className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 soft-shadow hover:border-primary/40 transition-colors"
                        >
                          <span className="inline-flex items-center gap-2 text-primary">
                            <FileText className="h-4 w-4" aria-hidden />
                            <span className="text-xs font-bold uppercase tracking-wide">Report</span>
                          </span>
                          <span className="mt-3 text-lg font-bold text-foreground group-hover:text-primary transition-colors">
                            {report.title}
                          </span>
                          <span className="mt-2 flex-1 text-sm text-muted-foreground leading-relaxed">{report.summary}</span>
                          <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                            Read report
                            <ChevronRight className="h-4 w-4" />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
      </div>
    </PageShell>
  );
}