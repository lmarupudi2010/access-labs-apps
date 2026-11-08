// One free starter per age band for the welcome series, plus the tags the
// signup function writes so the four-step sequence (day 0, 2, 5, 9) can be sent.
// The same slugs live in src/lib/ageStarters.js — keep the two in step.

export const AGE_BANDS = ["3-5", "6-8", "9-12"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export const BAND_LABELS: Record<string, string> = {
  "3-5": "Ages 3\u20135",
  "6-8": "Ages 6\u20138",
  "9-12": "Ages 9\u201312",
};

export const STARTERS: Record<string, { readAlongSlug: string | null; printableSlug: string }> = {
  "3-5": { readAlongSlug: "the-friendship-tree", printableSlug: "amazing-me-free-printables-v02" },
  "6-8": { readAlongSlug: "the-clever-little-ant", printableSlug: "amazing-me-free-printables-v05" },
  "9-12": { readAlongSlug: null, printableSlug: "amazing-me-free-printables-v07" },
};

export function isAgeBand(value: unknown): value is AgeBand {
  return typeof value === "string" && (AGE_BANDS as readonly string[]).includes(value);
}

// welcome-sequence is the switch for the whole series; band:* picks the day 5
// book list; starter:* records which freebie was promised first.
export function tagsFor(band: string, source: string): string[] {
  const tags = ["welcome-sequence"];
  tags.push(band ? `band:${band}` : "band:none");
  if (source) tags.push(`source:${source}`);
  const starter = band ? STARTERS[band] : null;
  if (starter) tags.push(`starter:${starter.readAlongSlug || starter.printableSlug}`);
  return tags;
}

// Resolves the band's free read-along and printable from real records, so the
// confirmation screen links to items that actually exist.
export async function resolveStarter(base44: any, band: string) {
  const starter = band ? STARTERS[band] : null;
  if (!starter) return null;

  const out: any = { band, bandLabel: BAND_LABELS[band] || "", readAlong: null, printable: null };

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
  if (printable) out.printable = { title: printable.title, url: printable.downloadUrl || null };

  return out;
}