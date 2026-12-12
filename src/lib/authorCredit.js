import { base44 } from "@/api/base44Client";
import { authorCreditName } from "@/lib/authors";
import { loadOnce } from "@/lib/visitCache";
import { recallLastGood, rememberLastGood } from "@/lib/lastGood";

// The author credit the site prints: the authors who actually have published
// books, joined the way a sentence reads. "Rao Marupudi", "A and B",
// "A, B and C" — never a hand-written name, so the credit follows the
// catalogue and cannot name someone with no book on the site.
export function joinAuthorNames(names) {
  const seen = new Set();
  const list = [];
  for (const raw of names || []) {
    const name = authorCreditName(raw);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    list.push(name);
  }
  if (list.length === 0) return "";
  if (list.length === 1) return list[0];
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

// Read once per visit and shared by every credit line on the page. The last good
// list is kept on this device, so a failed lookup still prints the credit.
export function fetchPublishedAuthors() {
  return loadOnce("publishedAuthors", async () => {
    try {
      const response = await base44.functions.invoke("bookAuthors");
      const authors = response?.data?.authors;
      const list = Array.isArray(authors) ? authors.filter(Boolean) : [];
      if (list.length > 0) rememberLastGood("publishedAuthors", list);
      return list;
    } catch (error) {
      const lastGood = recallLastGood("publishedAuthors");
      if (Array.isArray(lastGood) && lastGood.length > 0) return lastGood;
      throw error;
    }
  });
}