import React from "react";
import { Gauge } from "lucide-react";

// The last screen of the reading check: what the child read, how fast, and how
// the questions went, already saved to their reading record.
export default function ReadingCheckDone({ result, profile, onClose }) {
  const wpm = Math.round(Number(result?.wpm) || 0);
  const tricky = Number(result?.trickyCount) || 0;

  return (
    <div className="animate-fade-up text-center">
      <div className="mx-auto inline-flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Gauge className="h-10 w-10" />
      </div>
      <h2 className="mt-4 font-display text-2xl font-extrabold text-foreground">
        {profile?.nickname ? `Well done, ${profile.nickname}!` : "Well done!"}
      </h2>
      <p className="mt-1 text-muted-foreground">Your reading check is saved.</p>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-2xl font-extrabold text-foreground">{wpm}</p>
          <p className="text-xs font-semibold text-muted-foreground">words a minute</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-2xl font-extrabold text-foreground">{Number(result?.words) || 0}</p>
          <p className="text-xs font-semibold text-muted-foreground">words read</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-2xl font-extrabold text-foreground">
            {Number(result?.score) || 0}/{Number(result?.total) || 0}
          </p>
          <p className="text-xs font-semibold text-muted-foreground">questions right</p>
        </div>
      </div>

      {tricky > 0 && (
        <p className="mt-4 text-sm font-semibold text-muted-foreground">
          {tricky} tricky word{tricky === 1 ? "" : "s"} marked for next time.
        </p>
      )}

      <button
        type="button"
        onClick={onClose}
        className="mt-6 inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-primary px-8 text-lg font-bold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        Done
      </button>
    </div>
  );
}