import React from "react";

// The Ask Tota series description carries three things in one string: the
// series summary, a paragraph about the books, and a "Which age is right for my
// child?" run of ages. Here they are laid out as the author wrote them: the
// summary as the lead line, then the ages as a short list a parent can scan.
const SUMMARY = "Ask why. Find out. Try it!";
const AGE_QUESTION = "Which age is right for my child?";

function ageItems(text) {
  return String(text || "")
    .split(/(?=Age \d+:)/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const split = item.indexOf(":");
      if (split < 0) return { age: "", detail: item };
      return { age: item.slice(0, split).trim(), detail: item.slice(split + 1).trim() };
    });
}

export default function SeriesAgeGuide({ series }) {
  const raw = String(series?.description || "");
  const summary = raw.startsWith(SUMMARY) ? SUMMARY : "";
  const rest = summary ? raw.slice(SUMMARY.length).trim() : raw;
  const at = rest.indexOf(AGE_QUESTION);
  const intro = (at >= 0 ? rest.slice(0, at) : rest).trim();
  const items = at >= 0 ? ageItems(rest.slice(at + AGE_QUESTION.length)) : [];

  return (
    <>
      {summary && (
        <p className="mt-4 font-display text-xl font-extrabold text-foreground">{summary}</p>
      )}
      {intro && <p className="mt-3 max-w-2xl leading-relaxed text-foreground/80">{intro}</p>}
      {items.length > 0 && (
        <div className="mt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-primary">{AGE_QUESTION}</h2>
          <ul className="mt-3 grid max-w-2xl gap-2 sm:grid-cols-2">
            {items.map((item) => (
              <li
                key={item.age || item.detail}
                className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm leading-snug text-foreground/85"
              >
                <span className="font-bold text-foreground">{item.age}</span>
                {item.age && <span className="text-muted-foreground">: </span>}
                {item.detail}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}