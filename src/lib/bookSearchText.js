// Extra words a book search should match beyond the title: the catalogue
// number (ST-0142, and the digits a parent types) and the category names.

export function catalogNumberForms(value) {
  const raw = String(value || "").trim();
  if (!raw) return [];
  const lower = raw.toLowerCase();
  const forms = [lower, lower.replace(/[-_\s]+/g, ""), lower.replace(/[-_]/g, " ")];
  const digits = lower.match(/(\d+)/);
  if (digits) {
    forms.push(digits[1]);
    const unpadded = String(Number(digits[1]));
    if (unpadded !== "NaN") forms.push(unpadded);
  }
  return forms;
}

// Catalogue number, catalogue category, book type and the visitor-facing
// category label. The caller adds the title, theme and the rest.
export function catalogSearchBits(book) {
  return [
    ...catalogNumberForms(book?.catalogNumber),
    ...catalogNumberForms(book?.catalog_number),
    book?.catalogCategory,
    book?.catalog_category,
    book?.bookType,
  ].filter((value) => String(value || "").trim() !== "");
}
