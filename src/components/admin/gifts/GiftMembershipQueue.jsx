import React, { useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

const STATUS_STYLE = {
  pending_payment: "bg-muted text-muted-foreground",
  paid: "bg-accent/15 text-accent-foreground",
  granted: "bg-primary/10 text-primary",
  failed: "bg-coral/10 text-coral",
};

const TERM_LABEL = { monthly: "one month", six_month: "six months", yearly: "one year" };

function money(amount, currency) {
  const value = Number(amount) || 0;
  if (String(currency).toUpperCase() === "INR") return `₹${Math.round(value).toLocaleString("en-IN")}`;
  return `$${value.toFixed(2)}`;
}

// The membership gifts, and what really happened to each. A gift that is paid
// but still waiting on the recipient's account can be finished here with one
// click; nothing is ever granted before its payment is confirmed.
export default function GiftMembershipQueue() {
  const { toast } = useToast();
  const [rows, setRows] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    const page = await base44.entities.GiftMembership.list("-created_date", 200).catch(() => null);
    setRows((page && page.items) || page || []);
  };

  useEffect(() => {
    load();
  }, []);

  const grant = async (gift) => {
    setBusyId(gift.id);
    try {
      const res = await base44.functions.invoke("grantGiftMembership", { giftId: gift.id });
      const data = res.data || {};
      toast({
        title: data.granted
          ? `Membership granted to ${gift.recipientEmail}`
          : data.reason || "That gift could not be granted yet",
        variant: data.granted ? undefined : "destructive",
      });
      await load();
    } catch {
      toast({ title: "That gift could not be granted just now", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-extrabold text-foreground">Membership gifts</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Paid for through Base44 Payments. The membership is added to the recipient&rsquo;s account
          only after the payment is confirmed.
        </p>
      </div>

      {rows === null ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading membership gifts…
        </p>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-muted-foreground">
          No membership gifts yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[880px] text-sm">
            <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="p-3">Started</th>
                <th className="p-3">Plan</th>
                <th className="p-3">Buyer</th>
                <th className="p-3">Recipient</th>
                <th className="p-3">Paid</th>
                <th className="p-3">Status</th>
                <th className="p-3">Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((gift) => (
                <tr key={gift.id} className="border-t border-border align-top">
                  <td className="whitespace-nowrap p-3 font-semibold text-foreground">
                    {String(gift.createdAt || gift.created_date || "").slice(0, 10)}
                  </td>
                  <td className="p-3">
                    {gift.planName} — {TERM_LABEL[gift.term] || gift.term}
                  </td>
                  <td className="p-3 text-muted-foreground">{gift.buyerEmail || gift.buyerUserId || "—"}</td>
                  <td className="p-3">{gift.recipientEmail}</td>
                  <td className="whitespace-nowrap p-3">{money(gift.amount, gift.currency)}</td>
                  <td className="p-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[gift.status] || "bg-muted text-muted-foreground"}`}
                    >
                      {gift.status}
                    </span>
                  </td>
                  <td className="p-3 text-muted-foreground">
                    {gift.status === "paid" ? (
                      <button
                        type="button"
                        onClick={() => grant(gift)}
                        disabled={busyId === gift.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                      >
                        {busyId === gift.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        Grant now
                      </button>
                    ) : gift.status === "granted" ? (
                      `Granted ${String(gift.grantedAt || "").slice(0, 10)}${gift.periodEnd ? `, until ${String(gift.periodEnd).slice(0, 10)}` : ""}`
                    ) : (
                      gift.lastError || "Waiting for payment"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}