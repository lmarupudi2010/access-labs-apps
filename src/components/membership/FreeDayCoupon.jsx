import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { CalendarClock, ArrowRight, Loader2 } from "lucide-react";
import { readPromoPass, savePromoPass } from "@/lib/promoPass";

// A free 24-hour coupon: one tap opens every read-along for 24 hours from the
// moment it is used, with no account and no card. The window comes from the
// coupon's own record (FREEDAY1, one day, all books), which the server counts as
// 24 hours from redemption rather than to midnight, and the pass it issues is
// checked on every read — so nothing is charged and nothing renews.
export const FREE_DAY_COUPON = "FREEDAY1";

export default function FreeDayCoupon({ className = "" }) {
  const [state, setState] = useState("idle"); // idle | working | done | error
  const [message, setMessage] = useState("");
  const pass = readPromoPass();
  // A pass that has run out no longer counts, so the coupon can be used again.
  const already = Boolean(pass && (!pass.expiresAt || new Date(pass.expiresAt).getTime() > Date.now()));

  const redeem = async () => {
    if (state === "working") return;
    setState("working");
    setMessage("");
    try {
      const res = await base44.functions.invoke("redeemAccessCode", { code: FREE_DAY_COUPON });
      const data = (res && res.data) || {};
      if (!data.ok) {
        setState("error");
        setMessage(data.message || "That coupon didn't open this time. Please try again.");
        return;
      }
      savePromoPass(data, FREE_DAY_COUPON);
      setState("done");
    } catch (err) {
      setState("error");
      setMessage(
        (err && err.response && err.response.data && err.response.data.message) ||
          "That coupon didn't open this time. Please try again."
      );
    }
  };

  const open = state === "done" || already;

  return (
    <section
      className={`mt-6 rounded-2xl border border-primary/25 bg-primary/5 p-5 soft-shadow ${className}`}
    >
      <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-foreground">
        <CalendarClock className="h-4 w-4 text-primary" /> Free 24-hour coupon
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Use coupon <span className="font-bold text-foreground">{FREE_DAY_COUPON}</span> and every
        read-along opens for 24 hours from the moment you use it, narration included. No account, no
        card, no plan: it stops on its own 24 hours later and nothing is charged.
      </p>

      {open ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-sm font-bold text-foreground">
            Your 24 hours are open — they run from when you started.
          </p>
          <Link
            to="/books"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Start reading <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <button
          type="button"
          onClick={redeem}
          disabled={state === "working"}
          className="mt-3 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-70"
        >
          {state === "working" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {state === "working" ? "Opening your 24 hours…" : "Use my free 24 hours"}
          {state !== "working" ? <ArrowRight className="h-4 w-4" /> : null}
        </button>
      )}

      {message && <p className="mt-3 text-sm font-semibold text-destructive">{message}</p>}
      {!open && (
        <p className="mt-2 text-xs text-muted-foreground">
          Have a different coupon? Enter it on the{" "}
          <Link to="/redeem" className="font-semibold text-primary hover:underline">
            code page
          </Link>
          .
        </p>
      )}
    </section>
  );
}