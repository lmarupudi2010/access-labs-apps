import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// One guide in the guides list and in the Safety Corner.
export default function GuideCard({ guide }) {
  const path = `/guides/${guide?.slug || guide?.id || ""}`;
  return (
    <Link
      to={path}
      className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full p-6 hover:-translate-y-1 transition-transform duration-300"
    >
      {hasText(guide.theme) && (
        <span className="self-start px-3 py-1 rounded-full text-[11px] font-bold bg-primary/10 text-primary">
          {guide.theme}
        </span>
      )}
      <h3 className="mt-3 text-xl font-extrabold text-foreground leading-tight group-hover:text-primary transition-colors">
        {guide.title}
      </h3>
      {hasText(guide.summary) && (
        <p className="mt-2 text-muted-foreground text-sm leading-relaxed flex-1">{guide.summary}</p>
      )}
      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
        <BookOpen className="w-4 h-4" /> Read the guide
        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </span>
    </Link>
  );
}