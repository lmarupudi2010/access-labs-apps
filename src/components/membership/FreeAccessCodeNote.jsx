import React from "react";
import { Link } from "react-router-dom";
import { Ticket } from "lucide-react";

// What the free access code actually does, in one block beside the plans. It is
// a code, not a trial: no card, no plan, and it stops on its own after its days
// are used. The code itself comes from Site Settings, so the block and the
// banner never name a different one. Hidden while no code is set.
export default function FreeAccessCodeNote({ setting }) {
  const code = String(setting?.bannerCode || "").trim();
  if (!code) return null;

  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-5 soft-shadow">
      <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-foreground">
        <Ticket className="h-4 w-4 text-primary" /> Reading free with a code
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        <span className="font-bold text-foreground">{code}</span> opens every read-along in the
        library for 7 days, narration and word highlighting included. No card, no plan, and no
        account is required to redeem it. When the 7 days end the code stops on its own, so nothing is charged
        and nothing renews, and the free books stay free.
      </p>
      <Link
        to={`/redeem?code=${encodeURIComponent(code)}`}
        className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
      >
        Redeem {code}
      </Link>
    </section>
  );
}