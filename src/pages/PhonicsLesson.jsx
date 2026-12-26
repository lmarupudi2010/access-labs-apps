import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import usePhonicsChild from "@/hooks/usePhonicsChild";
import usePhonicsPass from "@/hooks/usePhonicsPass";
import PhonicsGate from "@/components/phonics/PhonicsGate";
import LessonShell from "@/components/phonics/LessonShell";
import HearIt from "@/components/phonics/HearIt";
import FindIt from "@/components/phonics/FindIt";
import BlendIt from "@/components/phonics/BlendIt";
import ReadIt from "@/components/phonics/ReadIt";
import { LESSON_TYPES, completeLesson, isFreePhonicsLesson, lessonReady, loadPhonicsData } from "@/lib/phonics";

// Plays one phonics lesson and records it against the child who is reading.
export default function PhonicsLesson() {
  const { unitOrder, lessonType } = useParams();
  const order = Number(unitOrder);
  const navigate = useNavigate();
  const { setting, loading: settingLoading } = useSiteSetting();
  const { userId, profileId, nickname, loading: childLoading } = usePhonicsChild();
  const pass = usePhonicsPass();
  const [data, setData] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadPhonicsData().then((loaded) => {
      if (!cancelled) setData(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (settingLoading || !data || childLoading || pass.status === "checking") return <PageLoader />;
  if (pass.status === "locked" && !isFreePhonicsLesson(order, lessonType)) {
    return <PhonicsGate setting={setting} onUnlocked={pass.refresh} />;
  }

  const unit = data.units.find((u) => Number(u.order) === order);
  const lesson = data.lessons.find((l) => l.unit_order === order && l.type === lessonType);
  const meta = LESSON_TYPES.find((l) => l.type === lessonType);

  if (!unit || !lesson || !meta) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">That lesson isn’t here</h1>
          <Link
            to="/learn-to-read"
            className="mt-6 inline-flex px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold"
          >
            Back to Learn to Read
          </Link>
        </div>
      </PageShell>
    );
  }

  // A lesson still being written is never shown as an empty screen.
  if (!lessonReady(lesson)) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">This lesson is still being finished</h1>
          <p className="mt-2 text-muted-foreground">
            It will be ready soon. The rest of this unit is open now.
          </p>
          <Link
            to={`/learn-to-read/${order}`}
            className="mt-6 inline-flex px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold"
          >
            Back to the unit
          </Link>
        </div>
      </PageShell>
    );
  }

  const content = lesson.content || {};

  const finish = async () => {
    setSaving(true);
    await completeLesson({
      userId,
      profileId,
      unitOrder: order,
      lessonType,
      sounds: unit.focus_sounds || [],
    });
    setSaving(false);
    navigate(`/learn-to-read/${order}`);
  };

  const sounds = (unit.focus_sounds || []).join(", ");

  const body = (() => {
    if (lessonType === "hear") return <HearIt content={content} audioUrl={lesson.audio} />;
    if (lessonType === "find") return <FindIt content={content} />;
    if (lessonType === "blend") return <BlendIt content={content} />;
    return <ReadIt book={content} />;
  })();

  return (
    <PageShell
      setting={setting}
      seo={{
        title: `${meta.label}: ${unit.title}`,
        description: `A short phonics lesson${
          sounds ? ` on the sounds ${sounds}` : ""
        }: hear it, find it, blend it, then read a decodable mini-book built only from letters already taught.`,
        path: `/learn-to-read/${order}/${lessonType}`,
      }}
    >
      <div className="container-pad mx-auto max-w-3xl py-8">
        <LessonShell
          unitTitle={`Level ${unit.level} · ${unit.title}`}
          title={meta.label}
          subtitle={meta.blurb}
          backTo={`/learn-to-read/${order}`}
          onFinish={finish}
          finishLabel={saving ? "Saving…" : "Finish lesson"}
          canFinish={!saving}
        >
          {body}
        </LessonShell>

        {!profileId && (
          <p className="mt-4 text-center text-sm text-muted-foreground">
            This progress is saved in this browser.{" "}
            <Link to="/settings" className="font-semibold text-primary hover:underline">
              Choose a child profile
            </Link>{" "}
            to keep it on every device.
          </p>
        )}
      </div>
    </PageShell>
  );
}