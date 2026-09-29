// Permanent short read-along links for the printed QR campaign: /read/{slug}.
//
// The rule below is frozen — 96 QR codes are already printed with these URLs:
// lowercase → remove apostrophes → collapse every run of non-alphanumeric
// characters to a single hyphen → trim leading/trailing hyphens.
//   "Maya's Magic Manners"                  -> mayas-magic-manners
//   "20 Wonderfully Funny Stories for Kids"  -> 20-wonderfully-funny-stories-for-kids
//   "The Forest's Secret Orchestra"          -> the-forests-secret-orchestra
export function readSlug(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Public origin the printed QR codes point at.
export const READ_SHORT_ORIGIN = "https://accesslabsapps.com";

// Short shareable link for a book (preferred over the /books/{slug} or
// /read-along/{id} URLs in share surfaces).
export function readShortUrl(bookOrSlug) {
  const raw = typeof bookOrSlug === "string" ? bookOrSlug : bookOrSlug?.slug || bookOrSlug?.title;
  const slug = readSlug(raw);
  return slug ? `${READ_SHORT_ORIGIN}/read/${slug}` : "";
}