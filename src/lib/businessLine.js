import { hasText } from "@/lib/homeUtils";

// The business details printed on the site: the business name, the town the
// business trades from as saved in Admin > Site, and the one email address. No
// street address and no phone number are ever added here.
export const BUSINESS_EMAIL = "contact@accesslabsapps.com";

// The line every page ends with, e.g.
// "Access Labs Apps · Frisco, Texas 75035 · contact@accesslabsapps.com".
export function businessLine(setting) {
  const s = setting || {};
  const email = hasText(s.contactEmail) ? s.contactEmail : BUSINESS_EMAIL;
  const place = hasText(s.contactLocation) ? ` · ${s.contactLocation}` : "";
  return `Access Labs Apps${place} · ${email}`;
}

// "Access Labs Apps" — the seller a buyer sees named on a checkout or order
// confirmation. A saved city is added only when an admin has supplied one.
export function sellerLine(setting) {
  const s = setting || {};
  return hasText(s.contactLocation)
    ? `Access Labs Apps, ${s.contactLocation}`
    : "Access Labs Apps";
}

// Which of those details are still missing. Shown to admins only, so a visitor
// never reads a placeholder.
export function missingBusinessDetails(setting) {
  const s = setting || {};
  const missing = [];
  if (!hasText(s.contactEmail)) missing.push("email");
  return missing;
}