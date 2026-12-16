// On-screen finger coloring for printables (activity packs, coloring sheets).
// Catalogue coloring books keep /coloring/{bookId}-{page}.

export function supportsOnScreenColoring(printable) {
  if (!printable) return false;
  const category = String(printable.category || "").trim().toLowerCase();
  const skill = String(printable.skill || "").trim().toLowerCase();
  if (category === "activity packs" || category === "coloring pages") return true;
  if (skill === "colouring" || skill === "coloring") return true;
  return false;
}

export function printableColoringPath(slug, pageNumber = 1) {
  const key = String(slug || "").trim();
  const page = Number(pageNumber);
  if (!key || !Number.isFinite(page) || page < 1) return "";
  return `/printable-color/${encodeURIComponent(key)}/${page}`;
}