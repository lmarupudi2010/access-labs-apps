import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import { saveClassroomSession } from "@/lib/classroomSession";

// A student joins with the code from the board and a nickname. Nothing else is
// asked for, because nothing else can be stored on ClassroomStudent.
export default function JoinClass() {
  const { setting } = useSiteSetting();
  const [classCode, setClassCode] = useState("");
  const [nickname, setNickname] = useState("");
  const [joined, setJoined] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await base44.functions.invoke("classroomJoin", {
        classCode,
        nickname,
      });
      saveClassroomSession({
        classroomId: res.data.classroom?.id,
        className: res.data.classroom?.className,
        studentId: res.data.student?.id,
        nickname: res.data.student?.nickname,
        joinedAt: new Date().toISOString(),
      });
      setJoined(res.data);
    } catch (err) {
      setError(err?.response?.data?.error || "We could not join that class. Please check the code.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Join a class | Access Labs",
        description: "Join your class with the code from the board and a nickname.",
        path: "/join-class",
      }}
    >
      <div className="container-pad mx-auto max-w-xl py-12">
        {joined ? (
          <div className="rounded-2xl border border-primary/25 bg-secondary/60 p-8 text-center">
            <CheckCircle2 className="mx-auto w-10 h-10 text-primary" />
            <h1 className="mt-3 font-heading text-2xl font-extrabold text-foreground">
              You're in {joined.classroom?.className}
            </h1>
            <p className="mt-2 text-muted-foreground">
              You joined as <span className="font-bold text-foreground">{joined.student?.nickname}</span>. Your
              teacher can see your nickname and which books you read.
            </p>
            <Link to="/books" className="mt-5 inline-flex rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">
              Find something to read
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-6 sm:p-8 soft-shadow">
            <h1 className="font-heading text-2xl font-extrabold text-foreground">Join your class</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Type the class code on the board and pick a nickname. You do not need an email or a
              full name.
            </p>

            <label className="mt-5 block">
              <span className="text-sm font-bold text-foreground">Class code</span>
              <input
                value={classCode}
                onChange={(e) => setClassCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={6}
                placeholder="ABC234"
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3.5 py-3 font-mono text-2xl tracking-[0.3em] uppercase outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </label>

            <label className="mt-4 block">
              <span className="text-sm font-bold text-foreground">Nickname</span>
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={24}
                autoComplete="off"
                placeholder="e.g. Blue Tiger"
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <span className="mt-1 block text-xs text-muted-foreground">
                A nickname only — please do not type an email address.
              </span>
            </label>

            {error && <p className="mt-4 text-sm font-semibold text-destructive">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Join class
            </button>
          </form>
        )}
      </div>
    </PageShell>
  );
}