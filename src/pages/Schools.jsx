import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, Check, Clock, Lock, Users } from "lucide-react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import QuoteRequestForm from "@/components/schools/QuoteRequestForm";
import ToConfirmNote from "@/components/shared/ToConfirmNote";

// /schools — the teacher and classroom plan in plain English. Prices come from
// the Teacher record in Plans; the figures below are only the fallback labels
// for that record. No curriculum alignment, accreditation or outcome claims.
const LESSON = [
  { step: "Read together", minutes: 10, text: "Read the story aloud on the projector in classroom mode, or read it in pairs." },
  { step: "Talk about the story", minutes: 7, text: "Use the discussion questions for the title, or ask: what did the character choose, and why?" },
  { step: "One worksheet", minutes: 10, text: "Hand out one worksheet that comes with the title, or the matching printable from the library." },
  { step: "Share back", minutes: 3, text: "Two or three children say one thing they noticed. Nothing is marked or scored." },
];

export default function Schools() {
  const { setting } = useSiteSetting();

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Schools & teachers | Access Labs",
        description:
          "A classroom licence for Access Labs: $59 a year for one teacher and up to 35 students, with a 30-day free trial for verified teachers.",
        path: "/schools",
      }}
    >
      <section className="container-pad mx-auto max-w-pad py-12 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-primary">
              <Users className="w-3.5 h-3.5" /> Teacher plan
            </span>
            <h1 className="mt-5 font-heading text-3xl sm:text-4xl lg:text-5xl font-extrabold text-foreground text-balance">
              One teacher, one class, one year of stories.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-muted-foreground">
              $59 a year for one teacher and up to 35 students. Verified teachers get a 30-day free
              trial first. Children join with a class code and a nickname, and nothing else.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#quote"
                className="inline-flex items-center gap-2 rounded-full bg-coral px-6 py-3 text-sm font-bold text-coral-foreground"
              >
                Ask for a quote
              </a>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-6 py-3 text-sm font-bold text-foreground"
              >
                Create a teacher account
              </Link>
            </div>

            <dl className="mt-8 grid gap-3 sm:grid-cols-3">
              {[
                { label: "Price", value: "$59 / year" },
                { label: "Covered", value: "1 teacher, 35 students" },
                { label: "Trial", value: "30 days, verified teachers" },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-border bg-card p-4">
                  <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{item.label}</dt>
                  <dd className="mt-1 font-heading text-lg font-bold text-foreground">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 soft-shadow">
            <h2 className="font-heading text-xl font-bold text-foreground">How student privacy works</h2>
            <ul className="mt-4 space-y-3 text-sm text-foreground/85">
              {[
                "Students join with a class code and a nickname they choose. There is no student account.",
                "No student email, full name, photo, birthday or location is collected or stored.",
                "A teacher sees a student's nickname and their reading activity for the class books.",
              ].map((line) => (
                <li key={line} className="flex gap-2.5">
                  <Lock className="mt-0.5 w-4 h-4 shrink-0 text-primary" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <ToConfirmNote>TO CONFIRM: legal review of student privacy wording</ToConfirmNote>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-secondary/40 py-12 sm:py-16">
        <div className="container-pad mx-auto max-w-pad">
          <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-foreground">
            A 30-minute lesson, ready to run
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            A generic structure that works with any title in the library. It is a suggestion, not a
            programme of study.
          </p>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {LESSON.map((item, index) => (
              <li key={item.step} className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-center justify-between">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {index + 1}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground">
                    <Clock className="w-3.5 h-3.5" /> {item.minutes} min
                  </span>
                </div>
                <h3 className="mt-3 font-heading text-base font-bold text-foreground">{item.step}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{item.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-pad mx-auto max-w-pad py-12 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-foreground">
              What the classroom gets
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-foreground/85">
              {[
                "A class code your students use to join, and a roster of nicknames.",
                "Any published title assigned to the class, with an optional due date and note.",
                "A progress view: not started, in progress or finished, from real reading records.",
                "Classroom mode on a projector: large text, illustration beside the story, arrow keys.",
                "Every title tagged with the Common Core ELA and CASEL standards it really meets, and a library filter to find books by standard.",
                "A printable lesson plan for any book: objectives, its standards, vocabulary and the discussion questions.",
                "A class report per student and per assignment — books finished, minutes read, quiz scores and reading level — with a CSV export, plus a standards coverage report for the term.",
                "Each title's own guide and worksheets gathered in one panel.",
              ].map((line) => (
                <li key={line} className="flex gap-2.5">
                  <Check className="mt-0.5 w-4 h-4 shrink-0 text-primary" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <Link
              to="/teacher"
              className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"
            >
              <BookOpen className="w-4 h-4" /> Open the teacher dashboard
            </Link>
          </div>

          <div id="quote" className="scroll-mt-24">
            <h2 className="font-heading text-2xl font-extrabold text-foreground">Ask for a quote</h2>
            <p className="mb-5 mt-2 text-sm text-muted-foreground">
              For a whole school or district — a licence across several teachers or classes. A single
              teacher buys the $59 licence above; tell us what you need and we will reply to the email
              you give us.
            </p>
            <QuoteRequestForm />
          </div>
        </div>
      </section>
    </PageShell>
  );
}