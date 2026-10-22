import React from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import LegalDraftBanner from "@/components/legal/LegalDraftBanner";

export default function LegalPage({ title, lastUpdated, intro, sections }) {
  return (
    <div className="container-pad mx-auto max-w-pad py-10">
      <LegalDraftBanner />
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
        <Link to="/" className="hover:text-primary">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">{title}</span>
      </nav>
      <div className="max-w-3xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">{title}</h1>
        {lastUpdated && <p className="mt-2 text-sm text-muted-foreground">Last updated: {lastUpdated}</p>}
        {intro && <p className="mt-6 text-lg text-muted-foreground leading-relaxed">{intro}</p>}
        <div className="mt-10 space-y-10">
          {sections.map((s, i) => (
            <section key={i}>
              <h2 className="text-2xl font-bold text-foreground">{s.heading}</h2>
              <div className="mt-3 space-y-3 text-foreground/80 leading-relaxed">
                {s.paragraphs.map((p, j) => (
                  <p key={j}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}