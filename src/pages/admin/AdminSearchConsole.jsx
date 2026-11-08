import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Search, RefreshCw } from "lucide-react";
import SearchStatGrid from "@/components/admin/search/SearchStatGrid";
import SearchRowsTable from "@/components/admin/search/SearchRowsTable";

const RANGES = [7, 28, 90];

export default function AdminSearchConsole() {
  const [days, setDays] = useState(28);
  const [siteUrl, setSiteUrl] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await base44.functions.invoke("getSearchConsoleStats", {
          days,
          siteUrl: siteUrl || undefined,
        });
        if (cancelled) return;
        setData(res.data);
        if (!siteUrl && res.data?.siteUrl) setSiteUrl(res.data.siteUrl);
      } catch (e) {
        if (!cancelled) setError(e?.response?.data?.error || "Could not reach Google Search Console.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [days, siteUrl]);

  const sites = data?.sites || [];

  return (
    <div className="p-6 md:p-10 max-w-6xl">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Search className="w-4 h-4" /> Google Search Console
          </div>
          <h1 className="text-3xl font-extrabold text-foreground mt-1">Search performance</h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-xl">
            The searches parents type into Google before they reach the site. Google reports with a
            three-day lag, so the window ends three days ago.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sites.length > 1 && (
            <select
              value={siteUrl}
              onChange={(e) => setSiteUrl(e.target.value)}
              className="h-10 rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground"
            >
              {sites.map((s) => (
                <option key={s.siteUrl} value={s.siteUrl}>
                  {s.siteUrl}
                </option>
              ))}
            </select>
          )}
          <div className="flex rounded-xl border border-border bg-card p-1">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setDays(r)}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                  days === r ? "bg-primary text-primary-foreground" : "text-foreground/70 hover:bg-muted"
                }`}
              >
                {r} days
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && (
        <div className="mt-10 flex items-center gap-3 text-sm text-muted-foreground">
          <RefreshCw className="w-4 h-4 animate-spin" /> Loading your search data…
        </div>
      )}

      {!loading && error && (
        <div className="mt-8 rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">
          {error}
        </div>
      )}

      {!loading && !error && sites.length === 0 && (
        <div className="mt-8 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
          This Google account has no verified Search Console properties yet. Add the site in Search
          Console, then reload this page.
        </div>
      )}

      {!loading && !error && data?.totals && (
        <div className="mt-8 space-y-6">
          <SearchStatGrid totals={data.totals} />
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            <SearchRowsTable
              title="What parents search"
              subtitle="Top queries that showed the site"
              rows={data.queries || []}
            />
            <SearchRowsTable
              title="Pages earning clicks"
              subtitle="Top pages in search results"
              rows={data.pages || []}
              pathOnly
            />
          </div>
          {data.range && (
            <p className="text-xs text-muted-foreground">
              {data.range.startDate} to {data.range.endDate} · {data.siteUrl}
            </p>
          )}
        </div>
      )}
    </div>
  );
}