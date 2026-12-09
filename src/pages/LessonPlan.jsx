import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import useTeacherAccess from "@/hooks/useTeacherAccess";
import { authorCreditName } from "@/lib/authors";

const TYPE_LABEL = { recall: "Recall", inference: "Inference", feeling: "Feelings" };

// A print-ready lesson plan for one book: objectives, the standards it has been
// approved for, vocabulary, its three end-of-story questions and an extension
// activity tied to a real printable. Laid out to run to one or two sheets.
export default function LessonPlan() {
  const { bookId } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const { isTeacher, loading: accessLoading } = useTeacherAccess();
  const [plan, setPlan] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (accessLoading) return;
      if (!isTeacher) {
        setStatus("locked");
        return;
      }
      try {
        const res = await base44.functions.invoke("lessonPlan", { bookId });
        if (cancelled) return;
        setPlan(res.data);
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        setStatus(err?.response?.status === 403 ? "locked" : "error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId, isTeacher, accessLoading]);

  if (settingLoading || accessLoading) return <PageLoader />;

  if (status === "locked") {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">Lesson plans are for teachers</h1>
          <p className="mt-2 text-muted-foreground">
            They come with the Teacher plan, which is verified with your school's access code.
          </p>
          <Link
            to="/teachers"
            className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground"
          >
            See the classroom tier
          </Link>
        </div>
      </PageShell>
    );
  }

  if (status === "loading") return <PageLoader />;

  if (status === "error" || !plan) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">We could not build that plan</h1>
          <Link to="/books" className="mt-6 inline-flex text-primary font-semibold">
            Back to the library
          </Link>
        </div>
      </PageShell>
    );
  }

  const book = plan.book;
  const questions = plan.questions || [];
  const discussion = plan.discussionQuestions || [];

  return (
    <PageShell
      setting={setting}
      seo={{
        title: `${book.title} — lesson plan`,
        description: `A print-ready lesson plan for ${book.title}: reading focus, vocabulary, discussion questions and a follow-up activity for the classroom.`,
        path: `/lesson-plan/${book.id}`,
      }}
    >
      <div className="container-pad mx-auto max-w-3xl py-8">
        <div className="lp-no-print flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/books/${book.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="w-4 h-4" /> Back to the book
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground"
          >
            <Printer className="w-4 h-4" /> Print this plan
          </button>
        </div>

        <article className="lp-page mt-5 rounded-2xl border border-border bg-card p-8">
          <header className="border-b border-border pb-3">
            <p className="lp-kicker">Lesson plan · Access Labs</p>
            <h1 className="mt-1 font-heading text-2xl font-extrabold text-foreground">{book.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {[authorCreditName(book.author), book.ageRange, book.readingLevel].filter(Boolean).join(" · ")}
            </p>
          </header>

          <section className="lp-block">
            <h2 className="lp-h2">Learning objectives</h2>
            <ul className="lp-list">
              {plan.objectives.map((objective, index) => (
                <li key={index}>{objective}</li>
              ))}
            </ul>
          </section>

          <section className="lp-block">
            <h2 className="lp-h2">Standards</h2>
            {plan.standards.length === 0 ? (
              <p className="lp-text">No standards have been approved for this book yet.</p>
            ) : (
              <ul className="lp-list">
                {plan.standards.map((standard) => (
                  <li key={standard.code}>
                    <strong>{standard.code}</strong> ({standard.grade}) — {standard.description}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="lp-block">
            <h2 className="lp-h2">Vocabulary</h2>
            {plan.vocabulary.length === 0 ? (
              <p className="lp-text">No vocabulary list is set for this book.</p>
            ) : (
              <p className="lp-text">{plan.vocabulary.join(" · ")}</p>
            )}
          </section>

          <section className="lp-block">
            <h2 className="lp-h2">Talk about the story</h2>
            {questions.length > 0 ? (
              <ol className="lp-list">
                {questions.map((question, index) => (
                  <li key={index}>
                    {question.text}
                    <span className="lp-tag">{TYPE_LABEL[question.type] || question.type}</span>
                  </li>
                ))}
              </ol>
            ) : discussion.length > 0 ? (
              <ol className="lp-list">
                {discussion.slice(0, 3).map((text, index) => (
                  <li key={index}>{text}</li>
                ))}
              </ol>
            ) : (
              <p className="lp-text">No questions are set for this book yet.</p>
            )}
          </section>

          <section className="lp-block">
            <h2 className="lp-h2">Extension activity</h2>
            {plan.extension ? (
              <p className="lp-text">
                Send the activity home or run it at a table: <strong>{plan.extension.title}</strong>
                {plan.extension.kind === "printable"
                  ? " pairs with this story and can be printed for each child."
                  : " is a safety sheet that pairs with this story's theme."}{" "}
                <Link to={plan.extension.url} className="lp-link">
                  Open: {plan.extension.url}
                </Link>
              </p>
            ) : (
              <p className="lp-text">
                Re-read the story and have each child draw the moment they liked best, then tell a
                partner why.
              </p>
            )}
          </section>

          <footer className="lp-foot">
            {book.lesson_learned ? <p>What we learn: {book.lesson_learned}</p> : null}
            <p className="lp-muted">Prepared from this book's own records · accesslabsapps.com</p>
          </footer>
        </article>
      </div>
    </PageShell>
  );
}