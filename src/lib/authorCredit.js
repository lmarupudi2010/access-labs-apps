import { base44 } from "@/api/base44Client";
import { loadOnce } from "@/lib/visitCache";

// The author credit the site prints: the authors who actually have published
// books, joined the way a sentence reads. "Rao Marupudi", "A and B",
// "A, B and C" — never a hand-written name, so the credit follows the
// catalogue and cannot name someone with no book on the site.
export function joinAuthorNames(names) {
  const list = (names || []).map((name) => String(name || "").trim()).filter(Boolean);
  if (list.length === 0) return "";
  if (list.length === 1) return list[0];
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

// Read once per visit and shared by every credit line on the page.
export function fetchPublishedAuthors() {
  return loadOnce("publishedAuthors", async () => {
    const response = await base44.functions.invoke("bookAuthors");
    const authors = response?.data?.authors;
    return Array.isArray(authors) ? authors.filter(Boolean) : [];
  });
}