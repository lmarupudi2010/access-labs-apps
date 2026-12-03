import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { applyPromoCode, FALLBACK_PROMO_CODE, readPromoPass } from "@/lib/promoPass";

// "Try every read-along free for 7 days". One tap redeems the site's READFREE7
// code for this browser — no card, no plan — and opens the library. A reader who
// is signed in is granted the seven days on their account instead.
export default function FreeWeekButton({ className = "", tone = "primary" }) {
  const navigate = useNavigate();
  const [state, setState] = useState("idle"); // idle | working | error
  const already = Boolean(readPromoPass());

  const start = async () => {
    if (already) {
      navigate("/books");
      return;
    }
    setState("working");
    try {
      const result = await applyPromoCode(FALLBACK_PROMO_CODE);
      if (result.ok) {
        navigate("/books");
        return;
      }
      setState("error");
    } catch {
      setState("error");
    }
  };

  const look =
    tone === "light"
      ? "bg-card text-foreground border border-border hover:border-primary/40"
      : "bg-primary text-primary-foreground hover:bg-primary/90 soft-shadow";

  return (
    <div className={className}>
      <button
        type="button"
        onClick={start}
        disabled={state === "working"}
        className={`inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 font-semibold transition-colors disabled:opacity-70 ${look}`}
      >
        <Sparkles className="h-4 w-4" />
        {state === "working"
          ? "Opening your free week…"
          : already
            ? "Your free week is open — start reading"
            : "Try every read-along free for 7 days"}
        <ArrowRight className="h-4 w-4" />
      </button>
      <p className="mt-2 text-sm text-muted-foreground">No card needed.</p>
      {state === "error" && (
        <p className="mt-1 text-sm font-semibold text-destructive">
          That code did not open this time.{" "}
          <Link to="/redeem?code=READFREE7" className="underline underline-offset-2">
            Enter it on the code page
          </Link>
          .
        </p>
      )}
    </div>
  );
}