import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { digitalPrice } from "@/lib/bookPricing";

const MAX_MESSAGE = 300;
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

function today() {
  return new Date().toISOString().slice(0, 10);
}

// The gift form. It writes the gift — who it is for, the note, the day it goes —
// and then hands the buyer to the store's own checkout for that book. Nothing is
// unlocked and no email goes out until Base44 Payments confirms the payment.
export default function GiftBookForm({ book, onStarted }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [recipientEmail, setRecipientEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sendDate, setSendDate] = useState(today());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const usd = digitalPrice(book).usd;
  const priceLine = usd > 0 ? `$${usd.toFixed(2)}` : "";

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!user) {
      base44.auth.redirectToLogin(window.location.href);
      return;
    }
    const email = recipientEmail.trim();
    if (!EMAIL.test(email)) {
      setError("Please enter a valid recipient email address.");
      return;
    }
    if (!sendDate || sendDate < today()) {
      setError("Please choose today or a future date");
      return;
    }
    if (message.length > MAX_MESSAGE) {
      setError(`Keep the message to ${MAX_MESSAGE} characters or fewer.`);
      return;
    }
    setBusy(true);
    try {
      const gift = await base44.entities.GiftOrder.create({
        bookId: book.id,
        bookTitle: book.title,
        buyerUserId: user.id,
        buyerEmail: user.email || "",
        recipientEmail: email,
        giftMessage: message.trim(),
        sendDate,
        status: "pending_payment",
        createdAt: new Date().toISOString(),
      });
      onStarted?.();
      navigate(`/Checkout?gift=${encodeURIComponent(gift.id)}`);
    } catch {
      setError("That didn't save just now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="gift-email">Recipient email</Label>
        <Input
          id="gift-email"
          type="email"
          value={recipientEmail}
          onChange={(e) => setRecipientEmail(e.target.value)}
          placeholder="them@example.com"
          className="min-h-[44px]"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="gift-message">Gift message</Label>
          <span className="text-xs text-muted-foreground">
            {message.length}/{MAX_MESSAGE}
          </span>
        </div>
        <Textarea
          id="gift-message"
          value={message}
          maxLength={MAX_MESSAGE}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          placeholder="A line to read with the story…"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="gift-date">Send on</Label>
        <Input
          id="gift-date"
          type="date"
          value={sendDate}
          min={today()}
          onChange={(e) => setSendDate(e.target.value)}
          className="min-h-[44px]"
        />
      </div>

      <div className="rounded-xl border border-border bg-muted/40 p-3">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Preview</p>
        <p className="mt-1 text-sm text-foreground">
          {message.trim() || "Your message will appear here."}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          For {recipientEmail.trim() || "your recipient"} on {sendDate || "the chosen date"} — {book.title}
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-coral px-5 py-3 font-semibold text-coral-foreground hover:bg-coral/90 disabled:opacity-60"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {busy
          ? "Opening checkout…"
          : priceLine
            ? `Continue to payment — ${priceLine}`
            : "Continue to payment"}
      </button>
      <p className="text-xs text-muted-foreground">
        You pay for the book now on the secure payment page. The gift email goes out on the date you
        choose, and only once the payment has cleared.
      </p>
    </form>
  );
}