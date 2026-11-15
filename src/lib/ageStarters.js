// The welcome series' starter packs are driven by these two shared modules.
// Server side: base44/shared/ageStarters.ts. Client side: src/lib/ageStarters.js.
// Keep the slugs in both files in step.
//
// Band ids and labels come from the one site-wide list, so a starter band can
// never be written differently from the band a parent picked elsewhere. Only the
// bands that actually have a starter are offered.

import { AGE_BAND_IDS, AGE_BAND_LABELS } from "@/lib/ageBands";

// The free starter each band gets, chosen from items that are already free on the
// site. Ages 9–12 has no free read-along: its second item is the free first-pages
// preview of a 9–12 title, never a free read-along.
export const STARTER_SLUGS = {
  "3-5": {
    readAlongSlug: "mayas-magic-manners",
    printableSlug: "amazing-me-free-printables-v03",
    previewSlug: null,
    label: "One free read-along plus one free printable pack",
  },
  "6-8": {
    readAlongSlug: "the-clever-little-ant",
    printableSlug: "amazing-me-free-printables-v06",
    previewSlug: null,
    label: "One free read-along plus one free printable pack",
  },
  "9-12": {
    readAlongSlug: null,
    printableSlug: "amazing-me-free-printables-v10",
    previewSlug: "twelve-ready-for-anything-volume",
    label: "One free printable pack plus a free preview chapter",
  },
};

// Always offered on top of the band's starter, never as the headline offer.
export const EXTRA_FREEBIE_SLUG = "my-safe-adults-worksheet";

export const AGE_BANDS = AGE_BAND_IDS.filter((band) => STARTER_SLUGS[band]);

export const BAND_LABELS = AGE_BAND_LABELS;

export function bandLabel(band) {
  return AGE_BAND_LABELS[band] || "";
}