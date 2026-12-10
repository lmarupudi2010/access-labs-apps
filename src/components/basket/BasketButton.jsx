import React from "react";
import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import { useBasket } from "@/components/basket/BasketProvider";

// The header's basket door: the cart icon now opens the basket itself, with the
// number of licences waiting in it. Reachable by keyboard and with a focus ring
// like every other control.
export default function BasketButton() {
  const { count } = useBasket();

  return (
    <Link
      to="/basket"
      aria-label={count > 0 ? `Basket, ${count} item${count === 1 ? "" : "s"}` : "Basket"}
      title="Basket"
      className="relative w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-foreground hover:bg-muted/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <ShoppingCart className="w-5 h-5" />
      {count > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-coral text-coral-foreground text-[11px] font-bold flex items-center justify-center">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}