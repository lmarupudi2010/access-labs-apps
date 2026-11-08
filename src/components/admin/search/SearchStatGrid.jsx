import React from "react";
import { MousePointerClick, Eye, Percent, TrendingUp } from "lucide-react";

const formatNumber = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n)));

export default function SearchStatGrid({ totals }) {
  const t = totals || { clicks: 0, impressions: 0, ctr: 0, position: 0 };
  const cards = [
    { label: "Clicks", value: formatNumber(t.clicks), Icon: MousePointerClick },
    { label: "Impressions", value: formatNumber(t.impressions), Icon: Eye },
    { label: "Click-through rate", value: `${(t.ctr * 100).toFixed(1)}%`, Icon: Percent },
    { label: "Average position", value: t.position ? t.position.toFixed(1) : "—", Icon: TrendingUp },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(({ label, value, Icon }) => (
        <div key={label} className="bg-card border border-border rounded-2xl p-5 soft-shadow">
          <div className="flex items-center gap-2 text-muted-foreground text-xs font-semibold uppercase tracking-wide">
            <Icon className="w-4 h-4" />
            {label}
          </div>
          <div className="mt-2 text-3xl font-extrabold text-foreground">{value}</div>
        </div>
      ))}
    </div>
  );
}