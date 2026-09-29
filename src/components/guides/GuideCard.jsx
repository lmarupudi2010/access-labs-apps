import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// One guide (parent & teacher article) in a list.
export default function GuideCard({ guide }) {
  return (
    <Link
      to={`/guides/${guide.slug || guide.id}`}
      className="group rounded-2xl bg-card border border-border soft-shadow p-6 flex flex-col h-full hover:-translate-y-1 hover:border-coral/40 transition-all duration-300"
    >
      {hasText(guide.theme) && (
        <span className="inline-block self-start px-3 py-1 rounded-full text-[11px] font-bold bg-coral/10 text-coral">
          {guide.theme}
        </span>
      )}
      <h3 className="mt-4 text-xl font-bold text-foreground leading-snug">{guide.title}</h3>
      {hasText(guide.summary) && (
        <p className="mt-3 text-muted-foreground flex-1 line-clamp-4">{guide.summary}</p>
      )}
      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:text-coral transition-colors">
        Read the guide <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </span>
    </Link>
  );
}