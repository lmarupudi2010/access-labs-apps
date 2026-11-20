// One catalogue numbering rule for the whole site.
//
// Every catalog item carries a permanent number: a category prefix and a
// four-digit sequence (ST-0142). Each strand has its own running sequence and
// numbers are assigned once — renaming, repricing or recategorising a record
// never changes one, and nothing here renumbers a record that already has a
// number.
//
// The strands, in their fixed order:
//   ST  Stories        Book: Picture Book, Chapter Book, Book Collection, Anthology
//   CL  Coloring       Book: Coloring Book
//   NF  Non-Fiction    Book: Non-Fiction
//   FI  Fiction        Book: Fiction
//   DP  Digital Prints every DigitalProduct, whatever its own category
//
// Inside a strand, numbers follow sortOrder, with the title A to Z as the
// tiebreak. A record whose slug ends in "-archived-duplicate" gets no number,
// and neither does a Book category that belongs to no strand (Guide).

export const ARCHIVED_DUPLICATE_SUFFIX = "-archived-duplicate";

export type CatalogStrand =
  | "Stories"
  | "Coloring"
  | "Non-Fiction"
  | "Fiction"
  | "Digital Prints";

export const CATALOG_STRANDS: { category: CatalogStrand; prefix: string }[] = [
  { category: "Stories", prefix: "ST" },
  { category: "Coloring", prefix: "CL" },
  { category: "Non-Fiction", prefix: "NF" },
  { category: "Fiction", prefix: "FI" },
  { category: "Digital Prints", prefix: "DP" },
];

const BOOK_CATEGORY_STRAND: Record<string, CatalogStrand> = {
  "Picture Book": "Stories",
  "Chapter Book": "Stories",
  "Book Collection": "Stories",
  Anthology: "Stories",
  "Coloring Book": "Coloring",
  "Non-Fiction": "Non-Fiction",
  Fiction: "Fiction",
};

export function isArchivedDuplicateRecord(record: any): boolean {
  return String(record?.slug || "")
    .trim()
    .toLowerCase()
    .endsWith(ARCHIVED_DUPLICATE_SUFFIX);
}

// The strand a record is numbered in, or null when its category belongs to none.
export function strandFor(entityName: string, record: any): CatalogStrand | null {
  if (entityName === "DigitalProduct") return "Digital Prints";
  if (entityName === "Book") {
    return BOOK_CATEGORY_STRAND[String(record?.category || "").trim()] || null;
  }
  return null;
}

export function prefixFor(strand: CatalogStrand): string {
  return CATALOG_STRANDS.find((entry) => entry.category === strand)?.prefix || "";
}

export function strandForPrefix(prefix: string): CatalogStrand | null {
  return CATALOG_STRANDS.find((entry) => entry.prefix === prefix)?.category || null;
}

export function formatCatalogNumber(strand: CatalogStrand, sequence: number): string {
  return `${prefixFor(strand)}-${String(sequence).padStart(4, "0")}`;
}

export function sequenceOf(catalogNumber: string): number {
  const digits = String(catalogNumber || "").trim().split("-")[1] || "";
  const value = Number(digits);
  return Number.isFinite(value) ? value : 0;
}

export function prefixOf(catalogNumber: string): string {
  return String(catalogNumber || "").trim().split("-")[0] || "";
}

// sortOrder first (either field name the two entities use), then the title A to Z.
function orderValue(record: any): number {
  const raw = record?.sortOrder ?? record?.sort_order ?? 0;
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

export function compareForNumbering(a: any, b: any): number {
  const diff = orderValue(a) - orderValue(b);
  if (diff !== 0) return diff;
  return String(a?.title || "").localeCompare(String(b?.title || ""), "en", { sensitivity: "base" });
}

export type CatalogUpdate = { id: string; catalog_number: string; catalog_category: CatalogStrand };

export type CatalogPlan = {
  updates: CatalogUpdate[];
  counts: { category: CatalogStrand; prefix: string; numbered: number; assigned: number }[];
  skippedArchived: number;
  unclassified: number;
};

// Work out every number still missing on this set of records. A record that
// already has a number keeps it; only empty ones are filled, and they take the
// next free number of their strand.
export function planAssignments(entityName: string, records: any[]): CatalogPlan {
  const highest: Record<string, number> = {};
  const numberedByPrefix: Record<string, number> = {};
  const updates: CatalogUpdate[] = [];
  const pending: { record: any; strand: CatalogStrand }[] = [];
  let skippedArchived = 0;
  let unclassified = 0;

  for (const record of Array.isArray(records) ? records : []) {
    if (!record?.id) continue;
    const number = String(record.catalog_number || "").trim();
    if (number) {
      const prefix = prefixOf(number);
      highest[prefix] = Math.max(highest[prefix] || 0, sequenceOf(number));
      numberedByPrefix[prefix] = (numberedByPrefix[prefix] || 0) + 1;
      // A number without its strand label is completed here, never replaced.
      const strand = strandForPrefix(prefix);
      if (strand && !String(record.catalog_category || "").trim()) {
        updates.push({ id: record.id, catalog_number: number, catalog_category: strand });
      }
      continue;
    }
    if (isArchivedDuplicateRecord(record)) {
      skippedArchived += 1;
      continue;
    }
    const strand = strandFor(entityName, record);
    if (!strand) {
      unclassified += 1;
      continue;
    }
    pending.push({ record, strand });
  }

  const counts = CATALOG_STRANDS.map(({ category, prefix }) => ({
    category,
    prefix,
    numbered: numberedByPrefix[prefix] || 0,
    assigned: 0,
  }));

  for (const { category, prefix } of CATALOG_STRANDS) {
    const group = pending.filter((entry) => entry.strand === category).map((entry) => entry.record);
    group.sort(compareForNumbering);
    let sequence = highest[prefix] || 0;
    for (const record of group) {
      sequence += 1;
      updates.push({
        id: record.id,
        catalog_number: formatCatalogNumber(category, sequence),
        catalog_category: category,
      });
      const row = counts.find((entry) => entry.category === category);
      if (row) {
        row.assigned += 1;
        row.numbered += 1;
      }
    }
  }

  return { updates, counts, skippedArchived, unclassified };
}