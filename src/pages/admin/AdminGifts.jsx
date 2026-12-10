import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Send, Gift, AlertTriangle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";

const STATUS_STYLE = {
  pending_payment: "bg-muted text-muted-foreground",
  paid: "bg-accent/15 text-foreground",
  // Legacy: gifts created before gifting was a purchase. Nothing was paid for
  // them, so they are never emailed.
  scheduled: "bg-muted text-muted-foreground",
  sent: "bg-primary/10 text-primary",
  cancelled: "bg-muted text-muted-foreground",
  failed: "bg-coral/10 text-coral",
};

// Admin-only gift queue. It shows what has been scheduled and what really
// happened, and it can run the send for today's gifts on demand.
export default function AdminGifts() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [gifts, setGifts] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const rows = (await base44.entities.GiftOrder.list("-created_date", 200).catch(() => [])) || [];
    setGifts(rows);
  };

  useEffect(() => {
    load();
  }, []);

  const sendDue = async () => {
    setBusy(true);
    try {
      const res = await base44.functions.invoke("sendGiftOrders", {});
      const data = res.data || {};
      toast({ title: `Sent ${data.sent || 0}, not sent ${data.failed || 0}` });
      await load();
    } catch {
      toast({ title: "The gift send could not run just now", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (user?.role !== "admin") {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-extrabold text-foreground">Not available</h1>
        <p className="mt-2 text-muted-foreground">The gift queue is for admins only.</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">Gift queue</h1>
          <p className="mt-1 text-muted-foreground">
            Every scheduled book gift, with what actually happened to it.
          </p>
        </div>
        <button
          type="button"
          onClick={sendDue}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Send today&rsquo;s gifts
        </button>
      </div>

      <div className="rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm text-foreground">
        <p className="flex items-center gap-2 font-bold">
          <AlertTriangle className="h-4 w-4" /> TO CONFIRM: gift email delivery
        </p>
        <p className="mt-1 text-muted-foreground">
          A gift is only emailed once Base44 Payments has confirmed its payment, and the recipient
          opens the book from the link in that email by signing in with the address it was sent to.
          The app&rsquo;s email service always reaches registered app users; reaching any other address
          needs a verified custom sending domain on the app. Until that is set up, a gift to an
          address that is not an app user is kept as failed with the reason, and never marked sent.
        </p>
      </div>

      {gifts === null ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading gifts…
        </p>
      ) : gifts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
          No gifts scheduled yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="p-3">Send date</th>
                <th className="p-3">Book</th>
                <th className="p-3">Buyer</th>
                <th className="p-3">Recipient</th>
                <th className="p-3">Status</th>
                <th className="p-3">Note</th>
              </tr>
            </thead>
            <tbody>
              {gifts.map((gift) => (
                <tr key={gift.id} className="border-t border-border align-top">
                  <td className="whitespace-nowrap p-3 font-semibold text-foreground">{gift.sendDate}</td>
                  <td className="p-3">
                    {gift.bookId ? (
                      <Link to={`/books/${gift.bookId}`} className="text-primary underline underline-offset-2">
                        {gift.bookTitle || "Open the book"}
                      </Link>
                    ) : (
                      gift.bookTitle || "—"
                    )}
                  </td>
                  <td className="p-3 text-muted-foreground">{gift.buyerEmail || gift.buyerUserId}</td>
                  <td className="p-3">{gift.recipientEmail}</td>
                  <td className="p-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[gift.status] || "bg-muted text-muted-foreground"}`}>
                      {gift.status}
                    </span>
                  </td>
                  <td className="p-3 text-muted-foreground">
                    {gift.status === "sent" && gift.sentAt
                      ? `Sent ${String(gift.sentAt).slice(0, 10)}`
                      : gift.lastError || gift.giftMessage || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Gift className="h-4 w-4" /> A gift is only ever marked sent when the email really went.
      </p>
    </div>
  );
}