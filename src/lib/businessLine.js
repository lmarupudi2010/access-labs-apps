import { hasText } from "@/lib/homeUtils";

// The business details printed on the site. No city or postal address has been
// supplied, so none is invented here: the line carries the name and the one
// email address, and is labelled as a contact line rather than an address. An
// admin who saves a city in Admin > Site adds it to the line.
export const BUSINESS_EMAIL = "contact@accesslabsapps.com";

// The line every page ends with. It is a contact line, not a postal address.
export function businessLine(setting) {
  const s = setting || {};
  const email = hasText(s.contactEmail) ? s.contactEmail : BUSINESS_EMAIL;
  const place = hasText(s.contactLocation) ? `${s.contactLocation} · ` : "";
  return `${place}Contact: ${email}`;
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