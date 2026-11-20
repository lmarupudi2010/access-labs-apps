import React from "react";
import { BookOpen, ChevronDown, Volume2 } from "lucide-react";

// The way out of a silent page. When neither this device nor the narration
// server can voice the book's language, the reader offers the two things that
// always work: Read by Myself, and the three settings steps that add the voice.
// It replaces the old dead end, where the play button simply stopped.
const STEPS = {
  te: [
    "Android: Settings > System > Languages > Text-to-speech > Google TTS > install Telugu.",
    "iPhone: Settings > Accessibility > Spoken Content > Voices > Telugu.",
    "Desktop Chrome has no Telugu voice: use Read by Myself here.",
  ],
};

export default function ReaderNoVoicePanel({
  language = "te",
  reason = "no-voice",
  expanded = false,
  onToggle,
  onReadByMyself,
}) {
  const label = language === "te" ? "Telugu" : String(language || "").toUpperCase();
  const steps =
    STEPS[language] ||
    [
      `Android: Settings > System > Languages > Text-to-speech > install ${label}.`,
      `iPhone: Settings > Accessibility > Spoken Content > Voices > ${label}.`,
      "Desktop Chrome may have no voice for this language: use Read by Myself here.",
    ];
  const message =
    reason === "failed"
      ? `This page's narration could not be loaded, and this device has no ${label} voice installed.`
      : `This device has no ${label} voice installed, and this book has no recorded narration yet.`;

  return (
    <section className="mt-4 rounded-2xl border border-border bg-card/85 p-4 text-left">
      <div className="flex items-start gap-2.5">
        <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">This page can't be read aloud yet</p>
          <p className="mt-1 text-sm text-muted-foreground">{message}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onReadByMyself}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <BookOpen className="h-4 w-4" strokeWidth={1.8} />
              Read by Myself
            </button>
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 rounded-full border border-border px-3.5 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
            >
              How to add a {label} voice
              <ChevronDown
                className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
                strokeWidth={1.8}
              />
            </button>
          </div>
          {expanded && (
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}