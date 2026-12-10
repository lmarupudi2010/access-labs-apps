import React from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import LegalDraftBanner from "@/components/legal/LegalDraftBanner";

// showDraftBanner is on for the pages still awaiting review. The Privacy Policy
// has been brought up to date with what the app stores, so it turns the banner off.
export default function LegalPage({ title, lastUpdated, intro, sections, showDraftBanner = true }) {
  return (
    <div className="container-pad mx-auto max-w-pad py-10">
      {showDraftBanner && <LegalDraftBanner />}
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
                {(s.paragraphs || []).map((p, j) => (
                  <p key={j}>{p}</p>
                ))}
                {s.table && (
                  <div className="mt-5 overflow-x-auto rounded-2xl border border-border">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-secondary/60 text-foreground">
                        <tr>
                          {s.table.columns.map((c) => (
                            <th key={c} scope="col" className="px-4 py-3 font-bold">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {s.table.rows.map((row, r) => (
                          <tr key={r} className="border-t border-border align-top">
                            {row.map((cell, c) => (
                              <td key={c} className="px-4 py-3 text-foreground/80">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {(s.paragraphsAfter || []).map((p, j) => (
                  <p key={`after-${j}`}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}