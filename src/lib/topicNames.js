// Topic chips come from free-text themes. The same subject is often stored as
// "Kindness", "kindness", or "A Story About Kindness", so the filter list
// collapses those to one name.

export function topicKey(value) {
  return String(value || "")
    .trim()
    .replace(/^a story about\s+/i, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function topicLabel(value) {
  const key = topicKey(value);
  if (!key) return "";
  return key.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function uniqueTopics(values) {
  const seen = new Map();
  for (const value of values || []) {
    const key = topicKey(value);
    if (!key || seen.has(key)) continue;
    seen.set(key, topicLabel(value));
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}
