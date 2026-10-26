import React from "react";
import { CheckCircle2 } from "lucide-react";

// The store's payment provider, shown on the admin dashboard. Base44 Payments is the only
// checkout — products, books and club plans all sell through it — so there is no provider key
// to configure from here. Nothing is probed: a probe would have to start a real checkout
// session. Transactions, refunds and payouts live in the Base44 dashboard.
export default function PaymentStatusCard() {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 flex items-start gap-3">
      <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold text-foreground text-sm">Base44 Payments — the only checkout</p>
        <p className="text-xs text-muted-foreground mt-1">
          Every purchase in the store — digital downloads, single books and Read-Along Club plans —
          runs through Base44 Payments. Manage transactions, refunds, payouts and account
          verification in the Base44 dashboard under Overview → Payments → Manage.
        </p>
      </div>
    </div>
  );
}