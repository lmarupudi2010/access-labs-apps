import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";

// Reads checkout return params (?paid=1, ?subscribed=1, ?canceled=1) from the
// URL, shows an appropriate toast, and clears the params. Returns a "pending"
// flag while a payment webhook may still be processing so the UI can show a
// "verifying access" state instead of immediately showing the locked panel.
export function useCheckoutReturn() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const paid = searchParams.get("paid");
    const subscribed = searchParams.get("subscribed");
    const canceled = searchParams.get("canceled");

    if (canceled) {
      toast({ title: "Checkout canceled", description: "Your payment was not completed." });
    } else if (paid) {
      toast({ title: "Payment received!", description: "Unlocking your book…" });
      setPending(true);
    } else if (subscribed) {
      toast({ title: "Welcome to your membership!", description: "Activating your subscription…" });
      setPending(true);
    }

    if (paid || subscribed || canceled) {
      // Clean the URL so the toast doesn't re-fire on refresh.
      const next = new URLSearchParams(searchParams);
      next.delete("paid");
      next.delete("subscribed");
      next.delete("canceled");
      setSearchParams(next, { replace: true });
    }
    // Clear pending after a short window (webhook usually arrives within seconds).
    if (paid || subscribed) {
      const t = setTimeout(() => setPending(false), 8000);
      return () => clearTimeout(t);
    }
  }, []); // run once on mount
  // eslint-disable-line react-hooks/exhaustive-deps

  return { pending };
}