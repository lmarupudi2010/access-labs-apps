import React from "react";
import { Printer } from "lucide-react";

// Two print-ready lesson plan templates for schools: one for a single book and
// one for a week. Both are deliberately blank. The plan the site builds for a
// title is filled from that book's own objectives, approved standards,
// vocabulary and discussion questions, so a written-out sample here would have
// to invent alignment the book does not have.

function Lines({ count = 2 }) {
  return (
    <div>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="lp-line" />
      ))}
    </div>
  );
}

function Fields({ labels }) {
  return (
    <div className="lp-grid lp-grid-2">
      {labels.map((label) => (
        <div key={label}>
          <p className="lp-field">{label}</p>
          <div className="lp-line" />
        </div>
      ))}
    </div>
  );
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export default function SampleLessonPlans() {
  return (
    <section className="lp-templates container-pad mx-auto max-w-pad pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-foreground">
            Sample lesson plan templates
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Two blank templates a school can hand to a teacher today. Print them, write on them, or
            keep them as the house format for the year. On the Classroom plan, every title also
            builds its own plan with the book&rsquo;s objectives, its approved standards, its
            vocabulary and its discussion questions already filled in.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="lp-no-print inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40 transition-colors"
        >
          <Printer className="w-4 h-4" /> Print both templates
        </button>
      </div>

      <article className="lp-page mt-6 rounded-2xl border border-border bg-card p-8">
        <header className="border-b border-border pb-3">
          <p className="lp-kicker">Sample template · Access Labs</p>
          <h3 className="mt-1 font-heading text-2xl font-extrabold text-foreground">
            Read-aloud lesson plan: one book
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            One class · about 40 minutes · any title in the library
          </p>
        </header>

        <section className="lp-block">
          <h4 className="lp-h2">Book, class and date</h4>
          <Fields labels={["Title and series", "Age band or reading level", "Class and year group", "Date and session length"]} />
        </section>

        <section className="lp-block">
          <h4 className="lp-h2">Learning objectives</h4>
          <p className="lp-text text-xs text-muted-foreground">
            Two or three, taken from what the story is about and what it teaches.
          </p>
          <Lines count={3} />
        </section>

        <section className="lp-block">
          <h4 className="lp-h2">Standards</h4>
          <p className="lp-text text-xs text-muted-foreground">
            The Common Core ELA and CASEL codes you are covering with this session.
          </p>
          <Lines count={2} />
        </section>

        <section className="lp-block">
          <h4 className="lp-h2">Vocabulary</h4>
          <p className="lp-text text-xs text-muted-foreground">The words you will talk about before the story.</p>
          <Lines count={1} />
        </section>

        <section className="lp-block">
          <h4 className="lp-h2">Before reading · 5 minutes</h4>
          <p className="lp-text text-xs text-muted-foreground">What you ask or show to set the story up.</p>
          <Lines count={2} />
        </section>

        <section className="lp-block">
          <h4 className="lp-h2">Read together · 10 minutes</h4>
          <p className="lp-text text-xs text-muted-foreground">
            Projector, pairs or read-along narration — and what you want children to listen for.
          </p>
          <Lines count={2} />
        </section>

        <section className="lp-block">
          <h4 className="lp-h2">Talk about the story · 10 minutes</h4>
          <p className="lp-text text-xs text-muted-foreground">Three questions. Nothing is marked or scored.</p>
          <Lines count={3} />
        </section>

        <section className="lp-block">
          <h4 className="lp-h2">After reading and extension · 10 minutes</h4>
          <p className="lp-text text-xs text-muted-foreground">A worksheet, a printable, or a short drawing task.</p>
          <Lines count={2} />
        </section>

        <section className="lp-block">
          <h4 className="lp-h2">Notes and differentiation</h4>
          <p className="lp-text text-xs text-muted-foreground">
            Who needs a shorter turn, a paired read, larger text, or a sentence starter.
          </p>
          <Lines count={2} />
        </section>

        <footer className="lp-foot">
          <p className="lp-muted">
            Blank template · accesslabsapps.com · the Classroom plan fills these sections in for any
            title automatically.
          </p>
        </footer>
      </article>

      <article className="lp-page lp-page-2 mt-6 rounded-2xl border border-border bg-card p-8">
        <header className="border-b border-border pb-3">
          <p className="lp-kicker">Sample template · Access Labs</p>
          <h3 className="mt-1 font-heading text-2xl font-extrabold text-foreground">
            Reading plan: week at a glance
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Five short sessions · one class · one title or a themed set
          </p>
        </header>

        <section className="lp-block">
          <h4 className="lp-h2">Week</h4>
          <Fields labels={["Class and year group", "Week beginning", "Story or series", "Standard in focus"]} />
        </section>

        <section className="lp-block">
          <h4 className="lp-h2">Sessions</h4>
          <table className="w-full table-fixed border-collapse text-xs">
            <thead>
              <tr>
                {["Day", "Story", "Focus", "Printable", "Notes"].map((heading) => (
                  <th
                    key={heading}
                    className="border border-border bg-secondary/40 px-2 py-1.5 text-left font-bold uppercase tracking-wide text-muted-foreground"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((day) => (
                <tr key={day}>
                  <td className="border border-border px-2 py-2 font-semibold text-foreground">{day}</td>
                  {[0, 1, 2, 3].map((cell) => (
                    <td key={cell} className="border border-border px-2 py-2 align-top text-foreground">
                      &nbsp;
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="lp-block">
          <h4 className="lp-h2">Looking back at the week</h4>
          <p className="lp-text text-xs text-muted-foreground">
            Which stories landed, who needs the next level up, what to read next.
          </p>
          <Lines count={3} />
        </section>

        <footer className="lp-foot">
          <p className="lp-muted">Blank template · accesslabsapps.com</p>
        </footer>
      </article>
    </section>
  );
}