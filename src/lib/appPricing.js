// App subscription pricing. Each App record carries its own rupee price (`price`)
// and US dollar price (`price_usd`), plus the period it is billed for. A visitor
// sees exactly one of them: whole rupees (never paise) in India, dollars
// everywhere else. USD is the default.

import { appSlug } from "@/lib/addressSlugs";

function cadence(billingPeriod) {
  if (billingPeriod === "month") return "/month";
  if (billingPeriod === "year") return "/year";
  return "";
}

export function appPriceLabel(app, currency = "USD") {
  if (!app) return "";
  const suffix = cadence(app.billingPeriod);

  if (currency === "INR") {
    const rupees = Number(app.price);
    if (!Number.isFinite(rupees)) return "";
    if (rupees === 0) return "Free";
    return `₹${Math.round(rupees).toLocaleString("en-IN")}${suffix}`;
  }

  const usd = Number(app.price_usd);
  if (!Number.isFinite(usd)) return "";
  if (usd === 0) return "Free";
  if (usd < 0) return "";
  return `$${usd.toFixed(2)}${suffix}`;
}

// The anchor the waitlist form sits at on an app's own page.
export const WAITLIST_HASH = "#waitlist";

// An app is open only when the record says so: nothing is inferred from a price.
export function appIsOpen(app) {
  return app?.status === "open";
}

// What the app's price line says. An app that has not opened yet leads with that
// fact and quotes the price it will charge when it does, so a visitor is never
// left thinking they can pay today.
export function appStatusLabel(app, currency = "USD") {
  const price = appPriceLabel(app, currency);
  if (appIsOpen(app)) return price;
  // An app that has not opened yet says only that it is coming: no launch date
  // and no "when it opens" promise. The button beside it is Join the waitlist.
  if (!price || price === "Free") return "Coming soon";
  return `Coming soon · ${price}`;
}

// The app's one button. "Get Started" is offered only when there is somewhere
// real to go — an opened app with an outside sign-up link on the record.
// Everything else invites the visitor to the waitlist on the app's own page.
export function appCta(app) {
  const external = /^https?:\/\//i.test(String(app?.ctaUrl || "").trim());
  if (appIsOpen(app) && external) {
    return { label: "Get Started", href: String(app.ctaUrl).trim(), external: true };
  }
  // The app's named address wherever it has one, so the waitlist link lands on
  // the same page as the card's title: /apps/nutri-plan-360, not a record id.
  const slug = appSlug(app);
  const to = slug ? `/apps/${slug}${WAITLIST_HASH}` : `/Apps/${app?.id || ""}${WAITLIST_HASH}`;
  return { label: "Join the waitlist", to, external: false };
}