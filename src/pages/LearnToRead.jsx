import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Lock, Sparkles, Volume2 } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import usePhonicsChild from "@/hooks/usePhonicsChild";
import usePhonicsPass from "@/hooks/usePhonicsPass";
import {
  LESSON_TYPES,
  isUnlocked,
  loadPhonicsData,
  loadProgress,
  playableTypes,
  progressMap,
  unitDone,
} from "@/lib/phonics";

const LEVELS = [
  { level: 1, title: "Level 1 · First sounds", blurb: "One letter, one sound — s a t p and friends." },
  { level: 2, title: "Level 2 · Two letters, one sound", blurb: "Digraphs like sh and ch, then blending three sounds." },
  { level: 3, title: "Level 3 · Long vowels and blends", blurb: "ai, ee, igh, oa, oo, and consonants that hold hands." },
  { level: 4, title: "Level 4 · Growing reader", blurb: "Tricky words to know by sight, and words with two beats." },
];

export default function LearnToRead() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const { profileId, nickname, loading: childLoading, isAuthenticated } = usePhonicsChild();
  const pass = usePhonicsPass();
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loaded = await loadPhonicsData();
        if (!cancelled) setData(loaded);
      } catch {
        if (!cancelled) setData({ units: [], lessons: [] });
      }
    })();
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

  const locked = pass.status === "locked";

  const units = data.units || [];
  const lessons = data.lessons || [];
  const map = progressMap(rows);
  const doneCount = units.filter((u) => unitDone(map, u.order, playableTypes(lessons, u.order))).length;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Learn to Read · phonics for ages 3–7 | Access Labs Apps",
        description:
          "A gentle phonics path for ages 3–7: hear each sound, find it, blend it into a word, then read a little book made only from sounds your child knows.",
        path: "/learn-to-read",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <div className="rounded-3xl border border-border bg-card p-6 md:p-10 soft-shadow">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/20 text-accent-foreground text-xs font-bold uppercase tracking-wide">
            <Sparkles className="w-4 h-4" /> Ages 3–7
          </span>
          <h1 className="mt-4 text-4xl md:text-5xl font-extrabold text-foreground text-balance">
            Learn to Read
          </h1>
          <p className="mt-3 text-lg text-muted-foreground max-w-2xl">
            A phonics path of its own: hear each sound, find it in a picture, blend it into a word,
            then read a little book made only from the sounds your child already knows. Separate
            from the story library — nothing here changes the stories.
          </p>

          {locked && (
            <div className="mt-5 rounded-2xl border border-border bg-muted/40 p-4">
              <p className="font-semibold text-foreground">Try the first lesson free.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Unit 1, Hear it, is open now. The rest of the path opens for seven days with a code
                from a membership or from the person who gave you one.{" "}
                <Link to="/membership" className="font-semibold text-primary underline underline-offset-2">
                  See membership
                </Link>
                .
              </p>
              <Link
                to="/learn-to-read/1/hear"
                className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                Open the free lesson
              </Link>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm font-semibold text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-primary" /> Every sound has audio
            </span>
            {nickname ? (
              <span>
                Reading as <span className="text-foreground">{nickname}</span> ·{" "}
                {doneCount} of {units.length} units finished
              </span>
            ) : (
              <span>
                {isAuthenticated
                  ? "Choose a child profile in Settings to keep progress on every device."
                  : "Progress is saved in this browser — sign in to keep it everywhere."}
              </span>
            )}
          </div>
        </div>

        {LEVELS.map((level) => {
          const levelUnits = units.filter((u) => Number(u.level) === level.level);
          if (!levelUnits.length) return null;
          return (
            <section key={level.level} className="mt-10">
              <h2 className="text-xl font-extrabold text-foreground">{level.title}</h2>
              <p className="text-sm text-muted-foreground mt-1">{level.blurb}</p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {levelUnits.map((unit) => {
                  const playable = playableTypes(lessons, unit.order);
                  const unlocked = locked ? Number(unit.order) === 1 : isUnlocked(units, map, unit.order, lessons);
                  const done = unitDone(map, unit.order, playable);
                  const finished = map[unit.order] || new Set();
                  const previous = units.find((u) => Number(u.order) === Number(unit.order) - 1);
                  return (
                    <div
                      key={unit.id}
                      className={`rounded-2xl border bg-card p-5 flex flex-col ${
                        unlocked ? "border-border soft-shadow" : "border-dashed border-border opacity-80"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                            Unit {unit.order}
                          </p>
                          <h3 className="text-lg font-extrabold text-foreground">{unit.title}</h3>
                        </div>
                        {done ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                            <Check className="w-4 h-4" /> Done
                          </span>
                        ) : !unlocked ? (
                          <Lock className="w-4 h-4 text-muted-foreground" />
                        ) : null}
                      </div>

                      {unit.focus_sounds && unit.focus_sounds.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {unit.focus_sounds.map((sound) => (
                            <span
                              key={sound}
                              className="px-2 py-0.5 rounded-md bg-muted text-xs font-bold text-foreground"
                            >
                              {sound}
                            </span>
                          ))}
                        </div>
                      )}

                      <p className="mt-3 text-sm text-muted-foreground flex-1">{unit.summary}</p>

                      <div className="mt-3 flex items-center gap-1.5">
                        {LESSON_TYPES.map((lesson) => (
                          <span
                            key={lesson.type}
                            title={lesson.label}
                            className={`h-1.5 flex-1 rounded-full ${
                              finished.has(lesson.type) ? "bg-primary" : "bg-muted"
                            }`}
                          />
                        ))}
                      </div>

                      {unlocked ? (
                        <Link
                          to={locked ? "/learn-to-read/1/hear" : `/learn-to-read/${unit.order}`}
                          className="mt-4 inline-flex items-center justify-center min-h-[48px] rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition-colors"
                        >
                          {locked ? "Open the free lesson" : done ? "Play again" : finished.size > 0 ? "Continue" : "Start unit"}
                        </Link>
                      ) : (
                        <p className="mt-4 text-sm font-semibold text-muted-foreground">
                          Finish {previous ? `“${previous.title}”` : "the unit before"} to open this
                          one.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        {units.length === 0 && (
          <p className="mt-10 text-center text-muted-foreground">
            The phonics path is being prepared. Please check back soon.
          </p>
        )}

        {/* Lessons are counted per child, so the parent can see the path working. */}
        {units.length > 0 && (
          <p className="mt-10 text-sm text-muted-foreground">
            {lessons.length} lessons across {units.length} units.{" "}
            <Link to="/settings" className="font-semibold text-primary hover:underline">
              Choose a child profile
            </Link>{" "}
            to track each child on their own.
          </p>
        )}
      </div>
    </PageShell>
  );
}