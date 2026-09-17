import React from "react";
import { Link } from "react-router-dom";

export default function StatTile({ to, label, value, Icon, accent }) {
  return (
    <Link
      to={to}
      className="rounded-2xl bg-card border border-border p-6 soft-shadow hover:-translate-y-1 transition-transform"
    >
      <div className="flex items-center justify-between">
        <span
          className={`w-11 h-11 rounded-xl flex items-center justify-center ${
            accent ? "bg-accent/15 text-accent-foreground" : "bg-primary/10 text-primary"
          }`}
        >
          <Icon className="w-5 h-5" />
        </span>
        <div className="text-3xl font-extrabold text-foreground">{value}</div>
      </div>
      <div className="mt-3 text-sm font-medium text-muted-foreground">{label}</div>
    </Link>
  );
}