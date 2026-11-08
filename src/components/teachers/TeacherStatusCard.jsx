import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { BadgeCheck, Clock } from "lucide-react";
import ToConfirmNote from "@/components/shared/ToConfirmNote";

// Teacher verification state and the 30-day trial that starts when an admin
// verifies the teacher. The trial clock is teacherVerifiedAt, written only by
// the admin function — so the button below can ask for a check, never grant one.
const STATES = {
  unverified: {
    title: "Not verified yet",
    body: "Ask to be verified to start the 30-day teacher trial.",
  },
  pending: {
    title: "Verification requested",
    body: "We have your request. The trial starts once a teacher is verified.",
  },
  verified: {
    title: "Verified teacher",
    body: "Your 30-day teacher trial runs from the date below.",
  },
};

export default function TeacherStatusCard({ profile, onRequested }) {
  const [busy, setBusy] = useState(false);
  const state = profile?.teacherVerification || "unverified";
  const meta = STATES[state] || STATES.unverified;
  const verifiedAt = profile?.teacherVerifiedAt ? new Date(profile.teacherVerifiedAt) : null;
  const trialEnd = verifiedAt ? new Date(verifiedAt.getTime() + 30 * 24 * 60 * 60 * 1000) : null;

  const request = async () => {
    setBusy(true);
    try {
      if (profile?.id) {
        await base44.entities.UserProfile.update(profile.id, { teacherVerification: "pending" });
      } else {
        await base44.entities.UserProfile.create({
          userId: profile?.userId,
          teacherVerification: "pending",
        });
      }
      await onRequested();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
        {state === "verified" ? (
          <BadgeCheck className="w-4 h-4 text-primary" />
        ) : (
          <Clock className="w-4 h-4 text-primary" />
        )}
        Teacher plan
      </h2>
      <p className="mt-2 text-sm font-bold text-foreground">{meta.title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{meta.body}</p>

      {verifiedAt && (
        <p className="mt-2 text-xs text-muted-foreground">
          Verified {verifiedAt.toLocaleDateString()}
          {trialEnd ? ` · trial ends ${trialEnd.toLocaleDateString()}` : ""}
        </p>
      )}

      {state === "unverified" && (
        <button
          type="button"
          onClick={request}
          disabled={busy}
          className="mt-3 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          Ask to be verified
        </button>
      )}

      <ToConfirmNote>TO CONFIRM: teacher verification method</ToConfirmNote>
    </section>
  );
}