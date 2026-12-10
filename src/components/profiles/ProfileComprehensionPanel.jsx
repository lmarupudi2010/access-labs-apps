import React, { useEffect, useState } from "react";
import { Gauge, Loader2, MessageCircleQuestion } from "lucide-react";
import { base44 } from "@/api/base44Client";

const asRows = (page) => page?.items ?? (Array.isArray(page) ? page : []);

const TYPE_LABELS = {
  recall: "Remembering",
  inference: "Working it out",
  feeling: "Feelings",
};

function readAnswers(record) {
  if (!record?.answers) return [];
  try {
    const parsed = JSON.parse(record.answers);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const pct = (correct, total) => (total > 0 ? Math.round((correct / total) * 100) : 0);

// One child's end-of-story checks, read from the QuizResult records their reader
// saved: how many they answered, how often the answer matched the story, and the
// same split by what the question asked (remembering, working it out, feelings).
export default function ProfileComprehensionPanel({ profile, booksFinished = 0 }) {
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState([]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    base44.entities.QuizResult.filter({ child_profile_id: profile.id }, { sort: "-created_date", limit: 200 })
      .then((page) => {
        if (alive) setResults(asRows(page));
      })
      .catch(() => {
        if (alive) setResults([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [profile.id]);

  const totals = results.reduce(
    (acc, record) => {
      readAnswers(record).forEach((answer) => {
        const type = TYPE_LABELS[answer?.type] ? answer.type : "recall";
        acc.answered += 1;
        acc.byType[type].answered += 1;
        if (answer?.correct) {
          acc.correct += 1;
          acc.byType[type].correct += 1;
        }
      });
      return acc;
    },
    {
      answered: 0,
      correct: 0,
      byType: {
        recall: { answered: 0, correct: 0 },
        inference: { answered: 0, correct: 0 },
        feeling: { answered: 0, correct: 0 },
      },
    }
  );

  // The read-aloud half of the reading check: the latest page read out loud and
  // the average across every check, so a parent can watch the number grow.
  const readAloud = results.filter((record) => Number(record.fluency_wpm) > 0);
  const latestRead = readAloud[0];
  const averageWpm = readAloud.length
    ? Math.round(readAloud.reduce((sum, record) => sum + Number(record.fluency_wpm), 0) / readAloud.length)
    : 0;

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h4 className="flex items-center gap-2 text-sm font-bold text-foreground">
        <MessageCircleQuestion className="w-4 h-4 text-primary" /> Talk about the story
      </h4>

      {loading ? (
        <p className="mt-2 text-sm text-muted-foreground inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Counting story talks…
        </p>
      ) : totals.answered === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">
          No reading checks yet. They appear here after the reading check at the end of a book.
        </p>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: "Books finished", value: String(booksFinished) },
              { label: "Questions answered", value: String(totals.answered) },
              { label: "Answer matched", value: `${pct(totals.correct, totals.answered)}%` },
            ].map((tile) => (
              <div key={tile.label} className="rounded-lg bg-secondary/50 p-2.5">
                <dt className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  {tile.label}
                </dt>
                <dd className="mt-0.5 text-base font-extrabold text-foreground">{tile.value}</dd>
              </div>
            ))}
          </dl>

          <ul className="mt-3 space-y-1.5">
            {Object.entries(TYPE_LABELS).map(([type, label]) => {
              const stat = totals.byType[type];
              return (
                <li key={type} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-semibold text-foreground">
                    {stat.answered === 0
                      ? "not yet"
                      : `${stat.correct} of ${stat.answered} · ${pct(stat.correct, stat.answered)}%`}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {!loading && readAloud.length > 0 && (
        <div className="mt-3 rounded-lg border border-border p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            <Gauge className="h-3.5 w-3.5 text-primary" /> Reading out loud
          </p>
          <p className="mt-1.5 text-base font-extrabold text-foreground">
            {latestRead.fluency_wpm} words a minute
            <span className="ml-2 text-xs font-semibold text-muted-foreground">latest check</span>
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {readAloud.length === 1 ? "1 read-aloud check" : `${readAloud.length} read-aloud checks`} ·
            average {averageWpm} words a minute
          </p>
        </div>
      )}
    </section>
  );
}