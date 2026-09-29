import React from "react";
import { MessageCircle } from "lucide-react";

// Parent-facing conversation starters shown after a story ends in the reader.
// These are prompts for a grown-up to talk through with the child — not a quiz:
// no inputs, no answers, no scoring. Renders nothing when a book has none.
export default function DiscussionQuestionsCard({ questions = [] }) {
  const prompts = (Array.isArray(questions) ? questions : [])
    .map((q) => (typeof q === "string" ? q.trim() : ""))
    .filter(Boolean);

  if (prompts.length === 0) return null;

  return (
    <div className="mt-6 rounded-2xl border border-border bg-card p-5 max-w-lg w-full text-left soft-shadow">
      <p className="text-sm font-bold text-foreground flex items-center gap-1.5">
        <MessageCircle className="w-4 h-4 text-accent" /> Talk about this story
      </p>
      <ul className="mt-3 list-disc pl-5 space-y-2">
        {prompts.map((q, i) => (
          <li key={i} className="text-sm text-muted-foreground leading-relaxed">
            {q}
          </li>
        ))}
      </ul>
    </div>
  );
}