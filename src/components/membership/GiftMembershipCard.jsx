import React, { useState } from "react";
import { Gift } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import GiftMembershipForm from "@/components/membership/GiftMembershipForm";

// "Gift a membership" on the membership page. The panel holds the form; the
// buyer is handed to Base44 Payments and the membership lands on the
// recipient's account only once that payment is confirmed.
export default function GiftMembershipCard({ plans = [] }) {
  const [open, setOpen] = useState(false);
  const giftable = plans.filter(
    (p) => !p.isFree && !p.isSchool && (p.monthly || p.sixMonth || p.yearly)
  );
  if (!giftable.length) return null;

  return (
    <section className="mt-10 rounded-3xl border border-border bg-card p-6 soft-shadow md:p-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary">
            <Gift className="h-3.5 w-3.5" /> Give a membership
          </span>
          <h2 className="mt-2 font-display text-2xl font-extrabold text-foreground">Gift a membership</h2>
          <p className="mt-2 max-w-xl text-muted-foreground">
            Pay for one term and it goes onto their account the moment the payment clears. They sign
            in with the email you choose — no code to pass on.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Gift className="h-4 w-4" /> Gift a membership
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Gift a membership</DialogTitle>
            <DialogDescription>
              Choose the plan and term, and who it is for. You pay once for that term.
            </DialogDescription>
          </DialogHeader>
          <GiftMembershipForm plans={giftable} />
        </DialogContent>
      </Dialog>
    </section>
  );
}