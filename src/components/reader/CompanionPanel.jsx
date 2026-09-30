import React, { useEffect, useState } from "react";
import {
  X,
  Sparkles,
  Eye,
  Headphones,
  Volume2,
  MessageCircle,
  Hand,
  Hash,
  Heart,
} from "lucide-react";
import { buildCompanionPrompts } from "@/lib/companionPrompts";
import CompanionPromptCard from "@/components/reader/CompanionPromptCard";

// Icon key (from the prompt templates) → icon component.
const ICONS = {
  eye: Eye,
  headphones: Headphones,
  volume: Volume2,
  message: MessageCircle,
  hand: Hand,
  hash: Hash,
  sparkles: Sparkles,
  heart: Heart,
};

// Read-Along Companion — slides over the reader and offers a few activity
// ideas built from the page that is on screen. The tick-offs are per page and
// live only in this session, so turning the page starts a fresh set.
export default function CompanionPanel({ open, onClose, page, pageIndex, totalPages }) {
  const [done, setDone] = useState({});

  // Fresh checklist for each page.
  useEffect(() => {
    setDone({});
  }, [pageIndex]);

  if (!open) return null;
  const prompts = buildCompanionPrompts(page, pageIndex, totalPages);
  const doneCount = prompts.filter((p) => done[p.id]).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-foreground/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-card border-l border-border shadow-2xl overflow-y-auto animate-fade-up">
        <div className="sticky top-0 bg-card border-b border-border px-5 py-4 flex items-center justify-between">
          <h2 className="font-extrabold text-foreground flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" /> Read-Along Companion
          </h2>
          <button
            onClick={onClose}
            aria-label="Close companion"
            className="p-2 rounded-lg hover:bg-muted"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-sm text-muted-foreground">
            Page {pageIndex + 1} of {totalPages} — try an idea together before you turn the page.
          </p>

          {prompts.map((prompt) => (
            <CompanionPromptCard
              key={prompt.id}
              icon={ICONS[prompt.icon] || Sparkles}
              title={prompt.title}
              text={prompt.text}
              done={!!done[prompt.id]}
              onToggle={() => setDone((d) => ({ ...d, [prompt.id]: !d[prompt.id] }))}
            />
          ))}

          {prompts.length > 0 && doneCount === prompts.length && (
            <p className="text-sm font-semibold text-primary text-center pt-1">
              Every idea done — turn the page for new ones.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}