import React from "react";
import { BookOpen, CheckCircle2, AlertTriangle, FileWarning, Headphones } from "lucide-react";

export default function ProductionKpiBar({ books }) {
  const total = books.length;
  const approvalReady = books.filter((b) => b.approval_ready).length;
  const blocking = books.filter((b) => (b.blocking_issues || 0) > 0).length;
  const missingFiles = books.filter((b) => b.missing_files && b.missing_files.trim()).length;
  const readalongReady = books.filter((b) => b.readalong_ready).length;

  const tiles = [
    { label: "Total Books", value: total, Icon: BookOpen, accent: false },
    { label: "Approval Ready", value: approvalReady, Icon: CheckCircle2, accent: true },
    { label: "Blocking Issues", value: blocking, Icon: AlertTriangle, accent: false },
    { label: "Missing Files", value: missingFiles, Icon: FileWarning, accent: false },
    { label: "Read-Along Ready", value: readalongReady, Icon: Headphones, accent: true },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-2xl bg-card border border-border p-5 soft-shadow">
          <div className="flex items-center justify-between">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                t.accent ? "bg-accent/15 text-accent-foreground" : "bg-primary/10 text-primary"
              }`}
            >
              <t.Icon className="w-5 h-5" />
            </span>
            <div className="text-3xl font-extrabold text-foreground">{t.value}</div>
          </div>
          <div className="mt-2 text-sm font-medium text-muted-foreground">{t.label}</div>
        </div>
      ))}
    </div>
  );
}