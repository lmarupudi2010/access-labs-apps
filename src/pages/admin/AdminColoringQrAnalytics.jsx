import React from "react";
import { Link } from "react-router-dom";
import { Loader2, TrendingUp } from "lucide-react";
import useColoringScanStats from "@/hooks/useColoringScanStats";
import ScanTrendChart from "@/components/admin/coloring/ScanTrendChart";
import ScansByBookChart from "@/components/admin/coloring/ScansByBookChart";
import ScansRankingTable from "@/components/admin/coloring/ScansRankingTable";

// How coloring book QR scans move over the last 30 days, and which books are
// scanned most. Counts come from ColoringScan records.
export default function AdminColoringQrAnalytics() {
  const { loading, days, books, total, busiest } = useColoringScanStats();

  const stats = [
    { label: "Scans in 30 days", value: total },
    { label: "Books scanned", value: books.filter((b) => b.count > 0).length },
    { label: "Busiest day", value: busiest?.count ? `${busiest.count} · ${busiest.label}` : "—" },
  ];

  return (
    <div className="p-6 max-w-5xl">
      <div className="flex items-center gap-2">
        <TrendingUp className="w-5 h-5 text-primary" />
        <h1 className="text-2xl font-extrabold text-foreground">QR scan trends</h1>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Scans of printed coloring QR codes over the last 30 days.{" "}
        <Link to="/admin/coloring-qr" className="font-semibold text-primary underline">
          See all-time counts
        </Link>
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{stat.label}</p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">{loading ? "…" : stat.value}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading scans…
        </p>
      ) : total === 0 ? (
        <div className="mt-6 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No scans in the last 30 days yet. Counts start as soon as the first QR code printed from this
          site is scanned.
        </div>
      ) : (
        <>
          <section className="mt-6 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Scans per day</h2>
            <div className="mt-3">
              <ScanTrendChart days={days} />
            </div>
          </section>

          <section className="mt-6 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Most scanned books</h2>
            <div className="mt-3">
              <ScansByBookChart books={books} />
            </div>
          </section>

          <section className="mt-6 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
              All books, ranked (last 30 days)
            </h2>
            <div className="mt-3">
              <ScansRankingTable books={books} total={total} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}