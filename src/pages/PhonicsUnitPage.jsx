import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, ChevronRight, Lock } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import usePhonicsChild from "@/hooks/usePhonicsChild";
import usePhonicsPass from "@/hooks/usePhonicsPass";
import PhonicsGate from "@/components/phonics/PhonicsGate";
import {
  LESSON_TYPES,
  isUnlocked,
  lessonReady,
  lessonsForUnit,
  loadPhonicsData,
  loadProgress,
  progressMap,
} from "@/lib/phonics";

// One phonics unit: its four lessons, in order, with what the child has already
// finished marked. A lesson that is still being written says so plainly.
export default function PhonicsUnitPage() {
  const { unitOrder } = useParams();
  const order = Number(unitOrder);
  const { setting, loading: settingLoading } = useSiteSetting();
  const { profileId, nickname, loading: childLoading } = usePhonicsChild();
  const pass = usePhonicsPass();
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let cancelled = false;
    loadPhonicsData().then((loaded) => {
      if (!cancelled) setData(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadProgress(profileId).then((progress) => {
      if (!cancelled) setRows(progress || []);
    });
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  if (settingLoading || !data || childLoading || pass.status === "checking") return <PageLoader />;
  if (pass.status === "locked" && order !== 1) {
    return <PhonicsGate setting={setting} onUnlocked={pass.refresh} />;
  }

  const unit = data.units.find((u) => Number(u.order) === order);
  if (!unit) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">That unit isn’t here</h1>
          <p className="mt-2 text-muted-foreground">It may have been moved or retired.</p>
          <Link to="/learn-to-read" className="mt-6 inline-flex px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold">
            Back to Learn to Read
          </Link>
        </div>
      </PageShell>
    );
  }

  const map = progressMap(rows);
  const unlocked = isUnlocked(data.units, map, unit.order, data.lessons);
  const finished = map[unit.order] || new Set();
  const lessons = lessonsForUnit(data.lessons, unit.order);

  return (
    <PageShell
      setting={setting}
      seo={{
        title: `Unit ${unit.order}: ${unit.title} · Learn to Read`,
        description: unit.summary || "A phonics unit from the Learn to Read path.",
        path: `/learn-to-read/${unit.order}`,
      }}
    >
      <div className="container-pad mx-auto max-w-3xl py-10">
        <Link
          to="/learn-to-read"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="w-4 h-4" /> Learn to Read
        </Link>

        <p className="mt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Level {unit.level} · Unit {unit.order}
        </p>
        <h1 className="text-3xl md:text-4xl font-extrabold text-foreground">{unit.title}</h1>
        <p className="mt-2 text-muted-foreground">{unit.summary}</p>
        {nickname && <p className="mt-1 text-sm font-semibold text-primary">Reading as {nickname}</p>}

        {!unlocked ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-card p-6 text-center">
            <Lock className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="mt-3 font-bold text-foreground">This unit is still locked</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Finish every lesson in the unit before it, and this one opens.
            </p>
            <Link
              to="/learn-to-read"
              className="mt-5 inline-flex px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold"
            >
              See the path
            </Link>
          </div>
        ) : (
          <ul className="mt-8 space-y-3">
            {LESSON_TYPES.filter((lesson) => pass.status !== "locked" || lesson.type === "hear").map((lesson) => {
              const record = lessons.find((l) => l.type === lesson.type);
              const isDone = finished.has(lesson.type);
              const inReview = !lessonReady(record);

              return (
                <li key={lesson.type}>
                  {inReview ? (
                    <div className="rounded-2xl border border-border bg-card p-5 flex items-center justify-between gap-4 opacity-80">
                      <div>
                        <h2 className="font-extrabold text-foreground">{lesson.label}</h2>
                        <p className="text-sm text-muted-foreground">
                          {lesson.type === "read"
                            ? "This little book is being checked before it goes live."
                            : "This lesson is being finished before it goes live."}
                        </p>
                      </div>
                      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        In review
                      </span>
                    </div>
                  ) : (
                    <Link
                      to={`/learn-to-read/${unit.order}/${lesson.type}`}
                      className="rounded-2xl border border-border bg-card p-5 flex items-center justify-between gap-4 hover:border-primary transition-colors"
                    >
                      <div>
                        <h2 className="font-extrabold text-foreground">{lesson.label}</h2>
                        <p className="text-sm text-muted-foreground">{lesson.blurb}</p>
                      </div>
                      {isDone ? (
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">
                          <Check className="w-4 h-4" /> Done
                        </span>
                      ) : (
                        <ChevronRight className="w-5 h-5 text-muted-foreground" />
                      )}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PageShell>
  );
}