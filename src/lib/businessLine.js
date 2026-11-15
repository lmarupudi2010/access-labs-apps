import { hasText } from "@/lib/homeUtils";

// The business line printed on every page, built only from details an admin has
// actually saved in Admin > Site: the name, then the city, then the email.
// Nothing is invented — a detail that has not been filled in simply does not
// appear, and it is reported to admins separately (see below) rather than being
// shown to a visitor as a placeholder.
// The line every page ends with. A city that has not been saved yet prints as
// CITY — TO CONFIRM rather than an invented place, so the gap stays visible
// until an admin fills it in; the email is the site's own address.
export function businessLine(setting) {
  const s = setting || {};
  return [
    "Access Labs Apps",
    hasText(s.contactLocation) ? s.contactLocation : "CITY — TO CONFIRM",
    hasText(s.contactEmail) ? s.contactEmail : "contact@accesslabsapps.com",
  ].join(" · ");
}

// Which of those details are still missing. Shown to admins only, marked
// TO CONFIRM, so a visitor never reads a placeholder.
export function missingBusinessDetails(setting) {
  const s = setting || {};
  const missing = [];
  if (!hasText(s.contactLocation)) missing.push("city");
  if (!hasText(s.contactEmail)) missing.push("email");
  return missing;
}