// The gaps the admin Catalog Health page reports on, and what "missing" means
// for each one. A field counts as filled only when it really carries something:
// text with no tags left in it, at least one entry in a list, a positive number.
// Read-only: this file describes the checks, nothing writes to a book.

const text = (value) => String(value || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").trim();

const filled = (value) => text(value) !== "";

const hasEntries = (value) => Array.isArray(value) && value.some((entry) => filled(entry));

const positive = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
};

export const GAP_FIELDS = [
  { key: "specs", label: "Specs", filled: (b) => filled(b.specs) },
  { key: "thinking_questions", label: "Thinking questions", filled: (b) => hasEntries(b.thinking_questions) },
  { key: "parents_note", label: "Parents' note", filled: (b) => filled(b.parents_note) },
  { key: "lesson_learned", label: "What we learn", filled: (b) => filled(b.lesson_learned) },
  { key: "vocabulary_words", label: "Vocabulary", filled: (b) => hasEntries(b.vocabulary_words) },
  // A title's Read for Me edition IS its read-along — there is no separate file
  // that has to be named "Read-Along". The edition counts when the record
  // carries the Read for Me flag or the address it opens; only a title with
  // neither is reported as missing one.
  { key: "readAlongUrl", label: "Read-along edition", filled: (b) => b.hasReadForMe === true || filled(b.readAlongUrl) },
  { key: "reading_time_minutes", label: "Read-aloud minutes", filled: (b) => positive(b.reading_time_minutes) },
  { key: "word_count", label: "Word count", filled: (b) => positive(b.word_count) },
];

// One record per published book: its identity, which gaps it has, and how many.
export function catalogGapRow(book) {
  const flags = {};
  let missing = 0;
  for (const field of GAP_FIELDS) {
    const isMissing = !field.filled(book);
    flags[field.key] = isMissing;
    if (isMissing) missing += 1;
  }
  return {
    id: book.id,
    title: book.title || "Untitled",
    slug: book.slug || "",
    catalogNumber: book.catalogNumber || "",
    bookType: book.bookType || "",
    flags,
    missing,
  };
}

// How many books miss each gap, in the order the gaps are listed above.
export function gapCounts(rows) {
  return GAP_FIELDS.map((field) => ({
    key: field.key,
    label: field.label,
    count: rows.reduce((n, row) => n + (row.flags[field.key] ? 1 : 0), 0),
  }));
}

// CSV: the book's catalogue number, slug and title, then one 1/0 flag per gap.
export const GAP_CSV_COLUMNS = [
  { key: "catalogNumber", label: "catalogNumber" },
  { key: "slug", label: "slug" },
  { key: "title", label: "title" },
  ...GAP_FIELDS.map((field) => ({
    key: `missing_${field.key}`,
    label: `missing_${field.key}`,
  })),
];

export function gapCsvRow(row) {
  const out = {
    catalogNumber: row.catalogNumber,
    slug: row.slug,
    title: row.title,
  };
  for (const field of GAP_FIELDS) out[`missing_${field.key}`] = row.flags[field.key] ? 1 : 0;
  return out;
}