// A catalog title that was stored as a file name, such as
// "556b_the Indoor Field Day Surprise", is shown as a readable title.
// The stored record is left unchanged.

export function displayTitle(title) {
  const raw = String(title || "").trim();
  if (!raw) return "";
  const fileLike = /^\d+[a-z]?[_-]/.test(raw) || (raw.includes("_") && !raw.includes(" "));
  if (!fileLike) return raw;
  const stripped = raw
    .replace(/^\d+[a-z]?[_-]+/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!stripped) return raw;
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}
