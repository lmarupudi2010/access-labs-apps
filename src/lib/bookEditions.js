import { workSlug } from "@/lib/readSlug";

// Editions of one story are recognised by their address: "train-your-brain" and
// "train-your-brain-telugu" share a work, so both are offered side by side.
//
// A translation that carries its own title, and therefore its own address
// ("agni-gajula-alalu" is the Telugu "Tide, Fire and Glass"), names the work it
// belongs to here, so the Editions switcher still offers both versions however
// each one is addressed.
const EDITION_WORKS = {
  "agni-gajula-alalu": "tide-fire-and-glass",
};

// The work a book belongs to: its own address without the language word, or the
// English work named above for an edition addressed under its own title.
export function editionWorkKey(book) {
  const own = workSlug(book);
  return EDITION_WORKS[own] || own;
}