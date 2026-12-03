import React from "react";
import { Clock } from "lucide-react";

// A ready-to-run lesson structure that works with any title in the library. It
// is a suggestion, not a programme of study, and it claims no curriculum
// alignment. Moved here from the old /schools page.
const LESSON = [
  { step: "Read together", minutes: 10, text: "Read the story aloud on the projector in classroom mode, or read it in pairs." },
  { step: "Talk about the story", minutes: 7, text: "Use the discussion questions for the title, or ask: what did the character choose, and why?" },
  { step: "One worksheet", minutes: 10, text: "Hand out one worksheet that comes with the title, or the matching printable from the library." },
  { step: "Share back", minutes: 3, text: "Two or three children say one thing they noticed. Nothing is marked or scored." },
];

export default function ClassroomLessonPlan() {
  return (
    <section className="mt-12">
      <h2 className="font-display text-xl font-extrabold text-foreground">
        A 30-minute lesson, ready to run
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        A generic structure that works with any title in the library. It is a suggestion, not a
        programme of study.
      </p>
      <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {LESSON.map((item, index) => (
          <li key={item.step} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                {index + 1}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {item.minutes} min
              </span>
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-foreground">{item.step}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{item.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}