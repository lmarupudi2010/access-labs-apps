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

// The same rule, but keeping the script's own letters. A code printed for a
// Telugu, Hindi or Tamil edition can carry that edition's own title, which the
// frozen rule above strips to nothing; this form is only ever used to match a
// scanned address to a book, never to build one.
export function unicodeSlug(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

// A language word at the end of an address names the edition, not the story:
// "life-of-positive-thinking-and-growth-telugu" is the Telugu edition of
// "life-of-positive-thinking-and-growth". Both directions are matched on this.
const EDITION_LANGUAGES = {
  english: "en",
  telugu: "te",
  hindi: "hi",
  tamil: "ta",
  spanish: "es",
};

// "te" for an address that ends in a language word, otherwise "".
export function editionLanguage(value) {
  const words = String(value || "").toLowerCase().split(/[^a-z]+/).filter(Boolean);
  // "…-telugu-edition" and "…-telugu-version" name the same edition.
  while (words.length && ["edition", "version", "book"].includes(words[words.length - 1])) {
    words.pop();
  }
  return EDITION_LANGUAGES[words[words.length - 1] || ""] || "";
}

// The address without its trailing language word.
export function stripEditionSuffix(value) {
  return String(value || "").replace(
    /-(english|telugu|hindi|tamil|spanish)(-edition|-version)?$/i,
    ""
  );
}

// The story's own address, whichever edition is being read, so two editions of
// one work are recognised as the same story.
export function workSlug(book) {
  // A book record, or an address that was already scanned.
  const raw = typeof book === "string" ? book : book?.slug || book?.title || "";
  return stripEditionSuffix(unicodeSlug(raw));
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