export function hasText(value) {
  return !!(value && String(value).trim());
}

export function splitBar(str, delim = "·") {
  if (!hasText(str)) return [];
  return String(str)
    .split(delim)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Each line: "Title: description"
export function parseFeatures(str) {
  if (!hasText(str)) return [];
  return String(str)
    .split("\n")
    .map((line) => {
      const idx = line.indexOf(":");
      if (idx === -1) return { title: line.trim(), desc: "" };
      return { title: line.slice(0, idx).trim(), desc: line.slice(idx + 1).trim() };
    })
    .filter((f) => f.title);
}