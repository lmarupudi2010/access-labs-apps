import React from "react";
import { Link } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import { useBasket } from "@/components/basket/BasketProvider";
import { useToast } from "@/components/ui/use-toast";

// "Add to basket", beside a Buy control on a book page or a product card. The
// basket keeps the item's id, its title and the price shown beside it; the
// checkout resolves the real amount on the server.
export default function AddToBasketButton({ item, className = "", label = "Add to basket" }) {
  const { add, has } = useBasket();
  const { toast } = useToast();
  const inBasket = has(item.kind, item.id);

  const base =
    "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold border transition-colors";

  if (inBasket) {
    return (
      <Link
        to="/basket"
        className={`${base} border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 ${className}`}
      >
        <Check className="w-4 h-4" /> In basket
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        add(item);
        toast({
          title: "Added to basket",
          description: item.title ? `${item.title} is waiting in your basket.` : undefined,
        });
      }}
      className={`${base} border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted/60 ${className}`}
    >
      <Plus className="w-4 h-4" /> {label}
    </button>
  );
}