import React from "react";
import { Check, Lock, Users } from "lucide-react";
import usePlans from "@/hooks/usePlans";

// The classroom licence in plain English, moved here from the old /schools page.
// The price, the trial and what is covered are read from the Classroom plan
// record itself, so the page can never quote a figure the checkout would not
// charge. Nothing renders until that record is loaded and priced.
const PRIVACY = [
  "Students join with a class code and a nickname they choose. There is no student account.",
  "No student email, full name, photo, birthday or location is collected or stored.",
  "A teacher sees a student's nickname and their reading activity for the class books.",
];

export default function ClassroomPlanFacts() {
  const { plans } = usePlans();
  const plan = plans.find((p) => p.isSchool) || null;
  if (!plan) return null;

  const term = plan.yearly || plan.monthly;
  if (!term) return null;

  return (
    <section className="mt-12 grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-6">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
          <Users className="h-3.5 w-3.5" /> Classroom licence
        </span>
        <h2 className="mt-3 font-display text-xl font-extrabold text-foreground">
          One teacher, one class, one year
        </h2>
        <p className="mt-2 font-display text-2xl font-extrabold text-foreground">
          {term.label}
          <span className="text-sm font-semibold text-muted-foreground">{term.cadence}</span>
        </p>
        {plan.trialDays > 0 && (
          <p className="mt-1 text-sm text-muted-foreground">
            {plan.trialDays}-day free trial for verified teachers.
          </p>
        )}
        <ul className="mt-4 space-y-2.5 text-sm text-foreground/85">
          {(plan.features || []).map((feature) => (
            <li key={feature} className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <h2 className="font-display text-xl font-extrabold text-foreground">
          How student privacy works
        </h2>
        <ul className="mt-4 space-y-3 text-sm text-foreground/85">
          {PRIVACY.map((line) => (
            <li key={line} className="flex gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}