import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { BadgeCheck, Clock, KeyRound, Loader2 } from "lucide-react";

// Teacher verification by school access code. The code is checked server-side
// (redeemTeacherCode), which is the only thing that can stamp teacherVerifiedAt
// — so this card can ask to be verified, never grant it. Verification unlocks
// the teacher platform and starts the 30-day trial.
export default function TeacherStatusCard({ profile, onVerified }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const verified = Boolean(profile?.teacherVerifiedAt);
  const verifiedAt = verified ? new Date(profile.teacherVerifiedAt) : null;
  const trialEnd = verifiedAt ? new Date(verifiedAt.getTime() + 30 * 24 * 60 * 60 * 1000) : null;

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!code.trim()) {
      setError("Enter the access code your school gave you.");
      return;
    }
    setBusy(true);
    try {
      await base44.functions.invoke("redeemTeacherCode", { code: code.trim() });
      setCode("");
      await onVerified();
    } catch (err) {
      setError(err?.response?.data?.error || "We could not check that code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
        {verified ? (
          <BadgeCheck className="w-4 h-4 text-primary" />
        ) : (
          <Clock className="w-4 h-4 text-primary" />
        )}
        Teacher plan
      </h2>

      {verified ? (
        <>
          <p className="mt-2 text-sm font-bold text-foreground">Verified teacher</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {profile.teacherSchool
              ? `Verified with ${profile.teacherSchool}.`
              : "Your school code has been confirmed."}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Verified {verifiedAt.toLocaleDateString()}
            {trialEnd ? ` · trial ends ${trialEnd.toLocaleDateString()}` : ""}
          </p>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm font-bold text-foreground">Not verified yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter the access code your school office gave you. You can set up your class and
            share the class code now; assigning books and Classroom Mode unlock once your code
            is confirmed.
          </p>

          <form onSubmit={submit} className="mt-3">
            <label htmlFor="teacher-code" className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              School access code
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <input
                id="teacher-code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. K7QM4XTB"
                autoComplete="off"
                spellCheck={false}
                maxLength={20}
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 font-mono text-sm tracking-wider outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                Verify
              </button>
            </div>
            {error && <p className="mt-2 text-sm font-semibold text-destructive">{error}</p>}
          </form>
        </>
      )}
    </section>
  );
}