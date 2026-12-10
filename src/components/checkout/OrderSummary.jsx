import React from "react";
import { CreditCard } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// What the buyer is about to pay for, shown while the secure checkout opens. The price
// here is the record's own display price: the amount actually charged is resolved
// server-side, so this card can never change what is billed.
export default function OrderSummary({ item, children }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 md:p-6 soft-shadow">
      <div className="flex items-start gap-4">
        <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <CreditCard className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {hasText(item?.subtitle) ? item.subtitle : "Your order"}
          </p>
          <h2 className="mt-1 font-display text-xl font-extrabold text-foreground leading-tight">
            {hasText(item?.title) ? item.title : "Checkout"}
          </h2>
          {hasText(item?.amount) && (
            <p className="mt-1 text-lg font-bold text-foreground">{item.amount}</p>
          )}
        </div>
      </div>
      {/* A basket lists what is in it, line by line, before the total. */}
      {Array.isArray(item?.lines) && item.lines.length > 0 && (
        <ul className="mt-4 space-y-2 border-t border-border pt-4">
          {item.lines.map((line, index) => (
            <li key={`${line.title}-${index}`} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-foreground">
                {line.title}
                {line.quantity > 1 ? ` × ${line.quantity}` : ""}
              </span>
              <span className="font-semibold text-foreground">
                ${(Number(line.amount) * Number(line.quantity)).toFixed(2)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}