import React, { useEffect, useState } from "react";
import { Gauge } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { listProfiles } from "@/lib/readerProfiles";

const round = (value) => Math.round(Number(value) || 0);

// The child reading record on the parent dashboard: for each child profile, the
// words per minute of their latest reading check and their average across every
// saved check. Both come from the ReadingCheck records the check itself writes.
export default function ReadingCheckStats() {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [profiles, page] = await Promise.all([
          listProfiles(),
          base44.entities.ReadingCheck.filter({}, { sort: "-completed_at", limit: 200 }),
        ]);
        const checks = page?.items ?? (Array.isArray(page) ? page : []);
        if (!alive) return;
        setRows(
          profiles.map((profile) => {
            const own = checks.filter((check) => check.profileId === profile.id);
            const total = own.reduce((sum, check) => sum + (Number(check.wpm) || 0), 0);
            return {
              profile,
              count: own.length,
              latest: own[0] || null,
              average: own.length ? total / own.length : 0,
            };
          })
        );
      } catch {
        if (alive) setRows([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!rows || rows.length === 0) return null;

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-6 soft-shadow">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
          <Gauge className="h-5 w-5 text-primary" /> Reading Check
        </h2>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">
          Words per minute from each child's reading checks: the latest one and their average.
        </p>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {rows.map(({ profile, count, latest, average }) => (
          <div key={profile.id} className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-bold text-foreground">{profile.nickname}</p>
              <span className="text-xs font-semibold text-muted-foreground">
                {count === 0 ? "no checks yet" : `${count} check${count === 1 ? "" : "s"}`}
              </span>
            </div>
            {count === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Open any story and choose Reading Check to start one.
              </p>
            ) : (
              <>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-2xl font-extrabold text-foreground">{round(latest.wpm)}</p>
                    <p className="text-xs font-semibold text-muted-foreground">latest wpm</p>
                  </div>
                  <div>
                    <p className="text-2xl font-extrabold text-foreground">{round(average)}</p>
                    <p className="text-xs font-semibold text-muted-foreground">average wpm</p>
                  </div>
                </div>
                {latest.bookTitle && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {latest.bookTitle}
                    {latest.completedDate ? ` · ${latest.completedDate}` : ""}
                  </p>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}