// Works the catalogue holds in both English and Telugu. The reader offers the
// other language as a switch, so a family can move between the two texts on the
// same page instead of hunting for a second address.
//
// A Telugu edition that carries its own title ("agni-gajula-alalu" is the Telugu
// "Tide, Fire and Glass") is named here, so both versions are recognised.
const PAIRS = [
  { en: "tide-fire-and-glass", te: "agni-gajula-alalu" },
  { en: "train-your-brain", te: "train-your-brain-telugu" },
  { en: "life-of-positive-thinking-and-growth", te: "life-of-positive-thinking-and-growth-telugu" },
  { en: "complete-guide-for-health-and-fitness", te: "complete-health-and-fitness-guide-telugu" },
];

// The other edition of this book: its slug, its language and the label the
// switch shows. Null for a book that exists in one language only.
export function siblingEdition(book) {
  const slug = String(book?.slug || "").trim();
  if (!slug) return null;
  const pair = PAIRS.find((p) => p.en === slug || p.te === slug);
  if (!pair) return null;
  const isTelugu = pair.te === slug;
  return {
    slug: isTelugu ? pair.en : pair.te,
    language: isTelugu ? "en" : "te",
    label: isTelugu ? "English" : "తెలుగు",
  };
}