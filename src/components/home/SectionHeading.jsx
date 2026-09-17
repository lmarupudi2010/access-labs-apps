import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

export default function SectionHeading({ title, viewAllLabel, viewAllTo }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
      <h2 className="text-3xl md:text-4xl font-extrabold text-foreground text-balance">
        {hasText(title) ? title : <span className="text-muted-foreground/40">—</span>}
      </h2>
      {hasText(viewAllLabel) && viewAllTo && (
        <Link
          to={viewAllTo}
          className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
        >
          {viewAllLabel}
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      )}
    </div>
  );
}