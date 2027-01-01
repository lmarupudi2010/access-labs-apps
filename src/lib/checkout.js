import { base44 } from "@/api/base44Client";
import { digitalPrice } from "@/lib/bookPricing";
import { bookIsSellable } from "@/lib/bookSale";
import { isColoringAccessBook } from "../../base44/shared/coloringAccess.js";
import { withBuyerIntent } from "@/lib/checkoutIntent";
import { bookSaleBlocked } from "@/lib/bookSaleReady";

// The in-app checkout, shared by the /Checkout route and its return legs.
//
// The browser only ever names WHAT is being bought — a record id or a plan term. The price
// is resolved server-side by the create-checkout function from the same records the site
// displays, so a tampered link can neither change the amount nor sell an unpublished item.

export const PLAN_TERMS = ["monthly", "yearly", "six_month"];

const TERM_FIELDS = {
  monthly: "monthly_usd",
  yearly: "yearly_usd",
  six_month: "six_month_usd",
};

// The purchase key the server stores on Base44Purchase.productId — one form per kind of
// purchase, so the checkout page can find its own purchase again on the way back.
export function checkoutRequest(params) {
  // `product` and `productId` are the same thing: both name the DigitalProduct.
  const productId = params.get("product") || params.get("productId");
  if (productId) return { payload: { productId }, key: productId, kind: "product", id: productId };

  // `book` and `bookId` are the same thing: both name the Book record, never a price.
  const bookId = params.get("book") || params.get("bookId");
  if (bookId) return { payload: { bookId }, key: `book:${bookId}`, kind: "book", id: bookId };

  const topupPlanId = params.get("topup");
  if (topupPlanId) {
    return {
      payload: { topupPlanId },
      key: `topup:${topupPlanId}`,
      kind: "topup",
      id: topupPlanId,
    };
  }

  const planId = params.get("plan");
  if (planId) {
    const term = PLAN_TERMS.includes(params.get("term")) ? params.get("term") : "monthly";
    const currency = params.get("currency") === "INR" ? "INR" : "USD";
    return {
      payload: { planId, term, currency },
      key: currency === "INR" ? `plan:${planId}:${term}:inr` : `plan:${planId}:${term}`,
      kind: "plan",
      id: planId,
      term,
      currency,
    };
  }

  return null;
}

export function purchaseDestination(key) {
  const value = String(key || "");
  if (value.startsWith("book:")) return { kind: "book", bookId: value.slice(5) };
  if (value.startsWith("topup:")) return { kind: "topup", planId: value.split(":")[1] || "" };
  if (value.startsWith("plan:")) {
    const [, planId, term] = value.split(":");
    return { kind: "plan", planId, term: term || "monthly" };
  }
  return value ? { kind: "product", productId: value } : { kind: "unknown" };
}

// The return legs carry the purchase key instead of the original query, so the page can still
// name what was bought (for the summary and the retry link).
export function requestFromKey(key) {
  const dest = purchaseDestination(key);
  if (dest.kind === "book") return { kind: "book", id: dest.bookId, key };
  if (dest.kind === "topup") return { kind: "topup", id: dest.planId, key };
  if (dest.kind === "plan") return { kind: "plan", id: dest.planId, term: dest.term, key };
  if (dest.kind === "product") return { kind: "product", id: dest.productId, key };
  return null;
}

// What the buyer is about to pay for, for context on the page. Display only: the amount
// charged is the server's, and always in the payment account's currency.
export async function loadCheckoutItem(request) {
  if (!request) return null;
  try {
    if (request.kind === "product") {
      const product = await base44.entities.DigitalProduct.get(request.id);
      const amount = Number(product.price_usd);
      return { title: product.title, subtitle: "Digital download", amount: amount > 0 ? `$${amount.toFixed(2)}` : "" };
    }
    if (request.kind === "book") {
      const book = await base44.entities.Book.get(request.id);
      const coloring = isColoringAccessBook(book);
      const subtitle = coloring ? "Coloring PDF" : "Digital Read-Along Only";
      if (!bookIsSellable(book)) {
        return {
          title: book?.title || "Book",
          subtitle,
          amount: "",
          blocked: "This book is not ready to open yet, so it cannot be bought.",
        };
      }
      // The same digital price the book's card shows, so the summary and the
      // card agree; the server charges from that field too.
      const amount = digitalPrice(book).usd;
      if (!coloring) {
        try {
          const access = await base44.functions.invoke("verifyBookAccess", { bookId: request.id });
          if (await bookSaleBlocked(request.id, access?.data)) {
            return {
              title: book.title,
              subtitle,
              amount: "",
              blocked: "This book is not ready to open yet, so it cannot be bought.",
            };
          }
        } catch {
          // The server still refuses the sale if the reader has no pages.
        }
      }
      return { title: book.title, subtitle, amount: amount > 0 ? `$${amount.toFixed(2)}` : "" };
    }
    const plan = await base44.entities.Plans.get(request.id);
    if (request.kind === "topup") {
      const amount = Number(plan.month_topup_usd);
      return {
        title: `${plan.name} top-up`,
        subtitle: "One-time · unlimited books until the end of this month",
        amount: amount > 0 ? `$${amount.toFixed(2)}` : "",
      };
    }
    const currency = request.currency === "INR" ? "INR" : "USD";
    const inrField = request.term === "yearly" ? "yearly_inr" : request.term === "monthly" ? "monthly_inr" : "";
    const usdAmount = Number(plan[TERM_FIELDS[request.term] || TERM_FIELDS.monthly]);
    const inrAmount = inrField ? Number(plan[inrField]) : NaN;
    if (currency === "INR") {
      if (!(Number.isFinite(inrAmount) && inrAmount > 0)) {
        return {
          title: plan.name,
          subtitle: `Membership · ${request.term.replace("_", "-")}`,
          amount: "",
          blocked: "This plan has no rupee price yet, so this checkout cannot start.",
        };
      }
      return {
        title: plan.name,
        subtitle: `Membership · ${request.term.replace("_", "-")}`,
        amount: `₹${Math.round(inrAmount).toLocaleString("en-IN")}`,
      };
    }
    return {
      title: plan.name,
      subtitle: `Membership · ${request.term.replace("_", "-")}`,
      amount: usdAmount > 0 ? `$${usdAmount.toFixed(2)}` : "",
    };
  } catch {
    return null;
  }
}

// Starts the Base44 Payments checkout session and returns the page to send the buyer to.
//
// The session itself is created by our own create-checkout function — this app's payment
// account is Base44 Payments, whose checkout is a hosted secure page. The SDK's browser
// payments client can only MOUNT an embedded Stripe/PayPal session and cannot create one,
// so the buyer is handed to the session's redirect URL; create-checkout has already stored
// the pending purchase the payments webhook fulfils. Call it only from the buyer's click.
export async function startCheckout(payload) {
  const res = await base44.functions.invoke("create-checkout", withBuyerIntent(payload));
  return (res && res.data && res.data.redirectUrl) || null;
}

export function checkoutErrorMessage(error) {
  const message = error && error.response && error.response.data && error.response.data.error;
  return typeof message === "string" && message.trim()
    ? message
    : "We couldn't start checkout. Please try again.";
}