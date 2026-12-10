import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Lock, ShoppingBag, Trash2 } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useBasket } from "@/components/basket/BasketProvider";
import BasketLine from "@/components/basket/BasketLine";
import { encodeBasket, formatUsdTotal } from "@/lib/basket";

// The basket itself, behind the header's cart icon. A visitor fills it from a
// book page or the shop, changes how many licences of each title they want, and
// pays for everything in one Base44 Payments checkout.
export default function Basket() {
  const { setting, loading } = useSiteSetting();
  const { lines, count, total, setQuantity, remove, clear } = useBasket();
  const navigate = useNavigate();

  if (loading) return <PageLoader />;

  const checkout = () => {
    if (!lines.length) return;
    navigate(`/Checkout?basket=${encodeURIComponent(encodeBasket(lines))}`);
  };

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-5xl py-10 md:py-14">
        <Link
          to="/shop"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="w-4 h-4" /> Continue shopping
        </Link>

        <h1 className="mt-4 font-display text-3xl md:text-4xl font-extrabold text-foreground">
          Your basket
        </h1>
        <p className="mt-2 text-muted-foreground">
          {count > 0
            ? `${count} licence${count === 1 ? "" : "s"} ready — one secure checkout for everything.`
            : "Nothing in it yet."}
        </p>

        {lines.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-border bg-card p-10 text-center soft-shadow">
            <ShoppingBag className="w-10 h-10 mx-auto text-muted-foreground/60" strokeWidth={1.5} />
            <p className="mt-4 font-bold text-foreground">Your basket is empty</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add a story's read-along or a printable pack and it will wait here for you.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/books"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              >
                Browse the books
              </Link>
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-border bg-card font-semibold text-foreground hover:border-primary/40 transition-colors"
              >
                Visit the shop
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
            <div className="rounded-3xl border border-border bg-card px-5 sm:px-6 soft-shadow">
              <ul className="divide-y divide-border">
                {lines.map((line) => (
                  <BasketLine
                    key={`${line.kind}:${line.id}`}
                    line={line}
                    onQuantity={setQuantity}
                    onRemove={remove}
                  />
                ))}
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-border py-4">
                <button
                  type="button"
                  onClick={clear}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-destructive transition-colors"
                >
                  <Trash2 className="w-4 h-4" /> Empty basket
                </button>
                <Link to="/shop" className="text-sm font-semibold text-primary hover:underline">
                  Keep shopping
                </Link>
              </div>
            </div>

            <aside className="rounded-3xl border border-border bg-card p-5 sm:p-6 soft-shadow lg:sticky lg:top-24">
              <h2 className="font-display text-xl font-extrabold text-foreground">Order total</h2>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">
                    Subtotal · {count} licence{count === 1 ? "" : "s"}
                  </dt>
                  <dd className="font-semibold text-foreground">{formatUsdTotal(total)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Delivery</dt>
                  <dd className="font-semibold text-foreground">Instant, on this site</dd>
                </div>
              </dl>
              <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-border pt-4">
                <span className="font-bold text-foreground">Total</span>
                <span className="font-display text-2xl font-extrabold text-foreground">
                  {formatUsdTotal(total)}
                </span>
              </div>

              <button
                type="button"
                onClick={checkout}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              >
                <Lock className="w-4 h-4" /> Checkout {count} item{count === 1 ? "" : "s"}
              </button>

              <p className="mt-3 text-xs text-muted-foreground">
                Payment is handled by Base44 Payments on its own secure page, charged in US dollars.
                One licence is one download for one family or teacher.
              </p>
            </aside>
          </div>
        )}
      </div>
    </PageShell>
  );
}