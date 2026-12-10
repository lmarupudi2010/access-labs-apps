import React from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Image } from "@/components/ui/image";
import { formatUsdTotal, MAX_QUANTITY } from "@/lib/basket";

// One line in the basket: what it is, one licence's price, how many licences
// and their line total. The stepper is the only thing that changes an amount
// here; the checkout re-reads every price from the records.
export default function BasketLine({ line, onQuantity, onRemove }) {
  const lineTotal = (Number(line.unitPrice) || 0) * (Number(line.quantity) || 1);
  const step = (delta) => onQuantity(line.kind, line.id, line.quantity + delta);

  return (
    <li className="flex gap-4 py-5">
      <div className="w-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
        {line.imageUrl ? (
          <Image
            src={line.imageUrl}
            alt={line.title}
            className="aspect-[3/4] w-full object-cover"
            fittingType="fill"
          />
        ) : (
          <div className="aspect-[3/4] w-full" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {line.href ? (
              <Link to={line.href} className="font-bold text-foreground leading-snug hover:text-primary">
                {line.title || "Your item"}
              </Link>
            ) : (
              <span className="font-bold text-foreground leading-snug">{line.title || "Your item"}</span>
            )}
            <p className="mt-0.5 text-sm text-muted-foreground">
              {line.kind === "book" ? "Digital Read-Along licence" : "Digital download licence"}
              {line.unitPrice > 0 ? ` · ${formatUsdTotal(line.unitPrice)} each` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRemove(line.kind, line.id)}
            aria-label={`Remove ${line.title || "this item"} from your basket`}
            className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-xl border border-border bg-card">
            <button
              type="button"
              onClick={() => step(-1)}
              disabled={line.quantity <= 1}
              aria-label={`One fewer ${line.title || "licence"}`}
              className="w-9 h-9 flex items-center justify-center text-foreground disabled:opacity-30 hover:bg-muted/60 rounded-l-xl transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span aria-live="polite" className="w-9 text-center text-sm font-bold text-foreground">
              {line.quantity}
            </span>
            <button
              type="button"
              onClick={() => step(1)}
              disabled={line.quantity >= MAX_QUANTITY}
              aria-label={`One more ${line.title || "licence"}`}
              className="w-9 h-9 flex items-center justify-center text-foreground disabled:opacity-30 hover:bg-muted/60 rounded-r-xl transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <span className="font-bold text-foreground">{formatUsdTotal(lineTotal)}</span>
        </div>
      </div>
    </li>
  );
}