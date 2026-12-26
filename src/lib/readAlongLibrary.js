// The Read-Along Library lists every published book that really has a Read for
// Me edition. The home page count of Read for Me editions uses this same rule,
// so the number and the shelf cannot disagree.
import { withoutArchivedDuplicates } from "./archivedDuplicates.js";

// Same rule as hasReadAlong: the public flag, or a stored edition address.
export function isReadAlongEdition(book) {
  return book?.hasReadForMe === true || String(book?.readAlongUrl || "").trim() !== "";
}

export function readAlongLibraryBooks(books) {
  return withoutArchivedDuplicates(books).filter(isReadAlongEdition);
}

export function readAlongCountLabel(count) {
  const n = Number(count);
  if (!Number.isFinite(n) || n < 0) return "";
  return n === 1 ? "1 Read for Me edition" : `${n} Read for Me editions`;
}
