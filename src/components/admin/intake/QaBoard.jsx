import React, { useMemo } from "react";

const STAGES = ["Cover Review", "Interior Review", "ReadAlong Review", "Final QA"];
const SEVERITIES = ["High", "Medium", "Low"];

function sevClass(s) {
  switch (s) {
    case "High": return "bg-red-100 text-red-700 border-red-200";
    case "Medium": return "bg-amber-100 text-amber-700 border-amber-200";
    default: return "bg-muted text-muted-foreground border-border";
  }
}

export default function QaBoard({ issues, booksById }) {
  const grouped = useMemo(() => {
    const map = {};
    for (const s of STAGES) map[s] = { High: [], Medium: [], Low: [] };
    for (const i of issues || []) {
      const st = STAGES.includes(i.review_stage) ? i.review_stage : "Final QA";
      const sv = SEVERITIES.includes(i.severity) ? i.severity : "Medium";
      map[st][sv].push(i);
    }
    return map;
  }, [issues]);

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {STAGES.map((st) => {
        const total = SEVERITIES.reduce((n, s) => n + grouped[st][s].length, 0);
        return (
          <div key={st} className="min-w-[240px] w-[240px] shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold">{st}</span>
              <span className="text-xs text-muted-foreground">{total}</span>
            </div>
            <div className="space-y-3">
              {SEVERITIES.map((sv) => (
                <div key={sv}>
                  <div className="text-[11px] font-semibold mb-1">{sv} ({grouped[st][sv].length})</div>
                  <div className="space-y-1.5">
                    {grouped[st][sv].map((i) => (
                      <div key={i.id} className={`rounded-md border p-2 text-xs ${sevClass(sv)}`}>
                        <div className="font-semibold">{i.issue_type || "(no type)"}</div>
                        <div className="text-[10px] opacity-80">{i.page_or_section || i.file_type || ""}</div>
                        <div className="text-[10px] opacity-70">
                          {booksById[i.book_id]?.title || "—"} · {i.status}
                        </div>
                      </div>
                    ))}
                    {grouped[st][sv].length === 0 && <p className="text-[11px] text-muted-foreground italic">—</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}