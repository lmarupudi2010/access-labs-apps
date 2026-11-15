import { hasText } from "@/lib/homeUtils";

// The business details printed on the site. The name, city and email are
// confirmed facts about the business, so they are the fallbacks here: a site
// setting that has not been saved can never make a page lose the location or
// show a placeholder instead of it.
export const BUSINESS_LOCATION = "Frisco, Texas 75035";
export const BUSINESS_EMAIL = "contact@accesslabsapps.com";

// The line every page ends with: name, city, one email address. An admin who
// saves a different city or email in Admin > Site overrides these.
export function businessLine(setting) {
  const s = setting || {};
  return [
    "Access Labs Apps",
    hasText(s.contactLocation) ? s.contactLocation : BUSINESS_LOCATION,
    hasText(s.contactEmail) ? s.contactEmail : BUSINESS_EMAIL,
  ].join(" · ");
}

// "Access Labs Apps, Frisco, Texas 75035" — the seller a buyer sees named on a
// checkout or order confirmation.
export function sellerLine(setting) {
  const s = setting || {};
  return `Access Labs Apps, ${hasText(s.contactLocation) ? s.contactLocation : BUSINESS_LOCATION}`;
}

// Which of those details are still missing. Shown to admins only, so a visitor
// never reads a placeholder. The city is confirmed, so it is never listed.
export function missingBusinessDetails(setting) {
  const s = setting || {};
  const missing = [];
  if (!hasText(s.contactEmail)) missing.push("email");
  return missing;
}