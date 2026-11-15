// One free starter per age band for the welcome series, plus the tags the
// signup function writes so the four-step sequence (day 0, 2, 5, 9) can be sent.
// The same slugs live in src/lib/ageStarters.js — keep the two in step.
//
// Every band gets an item that is already free on the site; nothing here sets or
// changes a price. Ages 9–12 has no free read-along (the catalogue's only free
// titles stop at age 8), so that band gets a free printable pack plus the free
// first-pages preview of a 9–12 title, and is never described as a free
// read-along.

export const AGE_BANDS = ["3-5", "6-8", "9-12"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export const BAND_LABELS: Record<string, string> = {
  "3-5": "Ages 3\u20135",
  "6-8": "Ages 6\u20138",
  "9-12": "Ages 9\u201312",
};

export type Starter = {
  readAlongSlug: string | null;
  printableSlug: string;
  previewSlug: string | null;
  label: string;
};

export const STARTERS: Record<string, Starter> = {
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

// Offered on top for every band — never the headline offer.
export const EXTRA_FREEBIE_SLUG = "my-safe-adults-worksheet";

// The tags written on signup: the band, the pack itself, and which placement
// brought the address in (src_home, src_book_end, src_blog, src_checkout, src_shop).
export const BAND_TAGS: Record<string, string> = {
  "3-5": "band_3_5",
  "6-8": "band_6_8",
  "9-12": "band_9_12",
};

// The welcome sequence, mapped to content only. Nothing in the app sends these
// emails; the subscriber's sequence_stage tells an external tool where to start.
export const WELCOME_STAGES = [
  {
    id: "day_0",
    day: 0,
    content:
      "The band's free starter: its free read-along and free printable pack (ages 9–12: the free printable pack plus the free first-pages preview). Every band also gets the My Safe Adults worksheet.",
  },
  {
    id: "day_2",
    day: 2,
    content:
      "How the read-alongs work: word highlighting as each word is spoken, the five narration voices, and the three reading speeds.",
  },
  {
    id: "day_5",
    day: 5,
    content:
      "Best books for the band: three titles chosen from the catalogue at that band's reading level.",
  },
  {
    id: "day_9",
    day: 9,
    content:
      "The bundle or membership offer, with prices read live from the Plans and product records when the email is built.",
  },
];

export const INITIAL_STAGE = "day_0";

export function isAgeBand(value: unknown): value is AgeBand {
  return typeof value === "string" && (AGE_BANDS as readonly string[]).includes(value);
}

export function tagsFor(band: string, source: string): string[] {
  const sourceTag = `src_${String(source || "home")
    .trim()
    .replace(/-/g, "_")}`;
  return [band && BAND_TAGS[band] ? BAND_TAGS[band] : "band_none", "lead_starter_pack", sourceTag];
}

// Resolves the band's free items from real records, so the confirmation screen
// only ever links to something that actually exists.
export async function resolveStarter(base44: any, band: string) {
  const starter = band ? STARTERS[band] : null;
  if (!starter) return null;

  const out: any = {
    band,
    bandLabel: BAND_LABELS[band] || "",
    label: starter.label,
    readAlong: null,
    printable: null,
    preview: null,
  };

  if (starter.readAlongSlug) {
    const books = await base44.asServiceRole.entities.Book.filter(
      { slug: starter.readAlongSlug, isPublished: true },
      null,
      1
    ).catch(() => []);
    const book = books && books[0];
    if (book) out.readAlong = { title: book.title, path: `/read-along/${book.id}` };
  }

  const printables = await base44.asServiceRole.entities.Printable.filter(
    { slug: starter.printableSlug, isPublished: true },
    null,
    1
  ).catch(() => []);
  const printable = printables && printables[0];
  if (printable) {
    out.printable = {
      title: printable.title,
      url: printable.downloadUrl || null,
      path: `/Catalog/Printables/${printable.id}`,
    };
  }

  if (starter.previewSlug) {
    const books = await base44.asServiceRole.entities.Book.filter(
      { slug: starter.previewSlug, isPublished: true },
      null,
      1
    ).catch(() => []);
    const book = books && books[0];
    if (book) out.preview = { title: book.title, path: `/books/${book.slug || book.id}` };
  }

  return out;
}