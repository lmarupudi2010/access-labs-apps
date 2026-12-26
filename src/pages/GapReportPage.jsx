import React, { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { applySeo } from "@/lib/seo";
import GapReportMarkdown from "@/components/reports/GapReportMarkdown";
import { gapReportBySlug } from "@/lib/gapReports";

export default function GapReportPage() {
  const { slug } = useParams();
  const report = gapReportBySlug(slug);
  const { setting, loading } = useSiteSetting();

  useEffect(() => {
    if (!report) return;
    applySeo({
      title: report.title,
      description: report.summary,
      path: `/admin/reports/content-gap/${report.slug}`,
      type: "article",
    });
  }, [report]);

  if (loading) return <PageLoader />;

  if (!report) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-pad py-16 text-center">
          <h1 className="text-2xl font-bold text-foreground">Report not found</h1>
          <Link to="/admin/reports/content-gap" className="mt-4 inline-block text-primary font-semibold hover:text-accent">
            Back to all gap reports
          </Link>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6 flex-wrap">
          <Link to="/" className="hover:text-primary">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <Link to="/admin/reports/content-gap" className="hover:text-primary">
            Content gap reports
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <span className="text-foreground font-medium truncate max-w-[min(100%,14rem)]">{report.title}</span>
        </nav>

        <p className="text-sm text-muted-foreground mb-6">
          Read-only research report. Last bundled for the site on 23 December 2026 (America/Chicago). Catalog, checkout,
          login, and shelf access rules on the live site were not changed by publishing this text.
        </p>

        <GapReportMarkdown markdown={report.markdown} />

        <footer className="mt-14 pt-8 border-t border-border">
          <Link to="/admin/reports/content-gap" className="text-sm font-semibold text-primary hover:text-accent">
            ← All content gap reports
          </Link>
        </footer>
      </article>
    </PageShell>
  );
}