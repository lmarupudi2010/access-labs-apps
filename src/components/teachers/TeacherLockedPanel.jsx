import React from "react";
import { Lock } from "lucide-react";

// What an unverified teacher cannot do yet. Class creation, the class code and
// the roster stay open so a teacher can set up before their school code is
// confirmed; assigning books and Classroom Mode are what verification unlocks.
const LOCKED = [
  "Assign books to your class",
  "Show a title in Classroom Mode on the projector",
];

export default function TeacherLockedPanel() {
  return (
    <section className="rounded-2xl border border-dashed border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
        <Lock className="w-4 h-4 text-primary" /> Locked until your school code is confirmed
      </h2>
      <ul className="mt-3 space-y-2">
        {LOCKED.map((item) => (
          <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/50" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Enter your code in the Teacher plan card on the left to unlock these.
      </p>
    </section>
  );
}