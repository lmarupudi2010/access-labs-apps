// Small spelling mistakes should still find a title. "dinosar" is one letter
// away from "dinosaur", so the search treats that as a match and can suggest
// the close titles when nothing exact is found.

export function editDistance(left, right) {
  const a = String(left || "");
  const b = String(right || "");
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let corner = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const next = a[i - 1] === b[j - 1] ? corner : Math.min(corner, prev[j], prev[j - 1]) + 1;
      corner = prev[j];
      prev[j] = next;
    }
  }
  return prev[b.length];
}

function allowedDistance(word) {
  if (word.length <= 3) return 0;
  if (word.length <= 6) return 1;
  return 2;
}

export function wordMatches(haystack, word) {
  const text = String(haystack || "").toLowerCase();
  const needle = String(word || "").toLowerCase();
  if (!needle) return true;
  if (text.includes(needle)) return true;
  const tokens = text.split(/[^a-z0-9\u00c0-\u024f\u0900-\u097f\u0c00-\u0c7f\u0b80-\u0bff]+/).filter(Boolean);
  const limit = allowedDistance(needle);
  if (!limit) return false;
  return tokens.some((token) => Math.abs(token.length - needle.length) <= limit && editDistance(token, needle) <= limit);
}

export function closeTitles(items, term, limit = 5) {
  const needle = String(term || "")
    .trim()
    .toLowerCase();
  if (!needle) return [];
  return (items || [])
    .map((item) => {
      const title = String(item?.title || item?.name || "").trim();
      const distance = editDistance(title.toLowerCase(), needle);
      const tokenHit = title
        .toLowerCase()
        .split(/\s+/)
        .some((token) => editDistance(token, needle) <= allowedDistance(needle) + 1);
      return { item, title, distance, tokenHit };
    })
    .filter((row) => row.title && (row.tokenHit || row.distance <= Math.max(2, Math.floor(needle.length / 3))))
    .sort((a, b) => a.distance - b.distance || a.title.localeCompare(b.title))
    .slice(0, limit)
    .map((row) => row.item);
}
