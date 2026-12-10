import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Download, Loader2, Package } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { fetchDigitalDownload } from "@/lib/digitalCheckout";

// The member's own orders: every purchase recorded for this account, with the date, the amount
// and one way back into what was bought — the book itself, or the file. The list comes from the
// server, which returns only the signed-in buyer's rows, so another customer's order can never
// appear here. A payment whose webhook has not landed yet reads "Confirming payment".

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

function money(amount, currency) {
  const symbol = currency === "INR" ? "₹" : "$";
  return `${symbol}${Number(amount || 0).toFixed(2)}`;
}

export default function OrdersSection() {
  const { toast } = useToast();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await base44.functions.invoke("myOrders", {});
      setOrders(res.data?.orders || []);
      setError(false);
    } catch {
      setError(true);
      setOrders((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // A payment confirms within seconds of the buyer returning; while an order is still waiting,
  // look again a few times so the page settles on its own.
  const hasPending = (orders || []).some((order) => order.status === "pending");
  useEffect(() => {
    if (!hasPending) return undefined;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tries > 10) {
        clearInterval(timer);
        return;
      }
      load();
    }, 6000);
    return () => clearInterval(timer);
  }, [hasPending, load]);

  const download = async (productId, orderId) => {
    setBusyId(orderId);
    try {
      const data = await fetchDigitalDownload(productId);
      if (data?.url) window.open(data.url, "_blank", "noopener,noreferrer");
      else toast({ title: data?.error || "We couldn't open your download", variant: "destructive" });
    } catch {
      toast({
        title: "We couldn't open your download",
        description: "Please try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const action = (order) => {
    if (order.kind === "book" && order.bookSlug) {
      return (
        <Link
          to={`/books/${order.bookSlug}`}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 font-semibold text-foreground hover:border-primary/40"
        >
          <BookOpen className="h-4 w-4" /> Open the book
        </Link>
      );
    }
    if (order.kind === "download" && order.hasFile) {
      return (
        <button
          type="button"
          onClick={() => download(order.productId, order.id)}
          disabled={busyId === order.id}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-accent px-4 font-semibold text-accent-foreground hover:bg-accent/90 disabled:opacity-60"
        >
          {busyId === order.id ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Download again
        </button>
      );
    }
    if (order.kind === "download" && order.isBundle) {
      return (
        <Link
          to={`/catalog/digital/${order.productId}`}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 font-semibold text-foreground hover:border-primary/40"
        >
          <BookOpen className="h-4 w-4" /> Open what I bought
        </Link>
      );
    }
    return null;
  };

  return (
    <section className="mt-10">
      <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-foreground">
        <Package className="h-5 w-5 text-primary" /> Orders
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Every purchase on this account, newest first. Your card receipt comes from Base44 Payments
        by email.
      </p>

      {orders === null ? (
        <div className="mt-4 space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-[86px] animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
          <Package className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          {error
            ? "We couldn't load your orders just now. Please refresh the page."
            : "No orders yet. Books and downloads you buy appear here, ready to open again."}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {orders.map((order) => {
            const pending = order.status === "pending";
            const orderAction = pending ? null : action(order);
            return (
              <li
                key={order.id}
                className="rounded-2xl border border-border bg-card p-4 soft-shadow"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{order.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {pending ? "Started" : "Paid"} {formatDate(order.date)}
                      {" · "}
                      <span className="font-semibold text-foreground">
                        {money(order.amount, order.currency)}
                      </span>
                    </p>
                  </div>
                  {pending ? (
                    <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs font-bold text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Confirming payment
                    </span>
                  ) : (
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                      Paid
                    </span>
                  )}
                </div>
                {orderAction ? <div className="mt-3 flex flex-wrap gap-2">{orderAction}</div> : null}
              </li>
            );
          })}
        </ul>
      )}

      {error && orders && orders.length > 0 ? (
        <button
          type="button"
          onClick={load}
          className="mt-3 text-sm font-semibold text-primary hover:underline"
        >
          Try loading your orders again
        </button>
      ) : null}
    </section>
  );
}