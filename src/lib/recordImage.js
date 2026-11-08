// Every entity names its picture differently — Book: coverImageUrl,
// DigitalProduct and Printable: imageUrl, Series: cover_image,
// SafetyPrintable: preview_image (Guide and BlogPost have none at all).
// A card that reads one field by name draws a blank tile for every record that
// stores its art somewhere else, which is what produced the text-only series
// cards. Every image render therefore goes through this ordered lookup instead
// of naming a field itself.

const IMAGE_FIELDS = [
  "coverImageUrl",
  "imageUrl",
  "cover_image",
  "preview_image",
  "thumbnail",
  "image",
];

// The first image field that holds a real value, trimmed, or null.
export function resolveImage(record) {
  if (!record || typeof record !== "object") return null;
  for (const field of IMAGE_FIELDS) {
    const value = record[field];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

// Alt text pattern used across the site: "<title> cover" for books, series and
// volumes, "<title> preview" for printables, sheets and products.
export function imageAlt(title, kind = "preview") {
  const name = typeof title === "string" ? title.trim() : "";
  return name ? `${name} ${kind}` : kind;
}