import React from "react";
import { Crown, Sparkles } from "lucide-react";
import MembershipPlansButton from "@/components/shared/MembershipPlansButton";
import useMembership from "@/hooks/useMembership";
import { useStoreBuild } from "@/components/store/StoreModeProvider";
import StoreBuildPriceNote from "@/components/store/StoreBuildPriceNote";

// Membership block on the Reading Dashboard. A member sees their plan instead of a
// second sales ask; anyone else is pointed at the membership page to choose a plan.
export default function MembershipPanel() {
  const { membership, loading, isMember } = useMembership();
  const storeBuild = useStoreBuild();

  if (loading) return null;

  if (isMember) {
    const planName = String(membership?.planName || "").replace(/\s*\([^)]*\)\s*$/, "") || "Your membership";
    return (
      <div className="rounded-2xl border border-primary/30 bg-primary/5 px-5 py-4 mb-8 flex items-center gap-3">
        <Crown className="w-5 h-5 text-primary shrink-0" />
        <p className="font-semibold text-foreground">{planName} is active.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-accent/40 bg-accent/10 p-5 mb-8 flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="font-bold text-foreground flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" /> Membership
        </p>
        <p className="text-sm text-muted-foreground mt-1">Every original book with read-along narration.</p>
      </div>
      {storeBuild ? <StoreBuildPriceNote /> : <MembershipPlansButton />}
    </div>
  );
}
