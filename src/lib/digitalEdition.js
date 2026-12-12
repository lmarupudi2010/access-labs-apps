// The site's own digital edition of a book. The Read for Me reader comes first
// when the record carries a read-along edition, then its Read to Myself edition,
// and the site reader otherwise. Never a retail or search address.
export function digitalEditionPath(book) {
  if (!book?.id) return "";
  // On a paid book the edition addresses are not in the public record, so the
  // hasReadForMe flag stands in for readAlongUrl, and a Read to Myself edition
  // opens in the site's reader, which checks access before loading the file.
  if (book.hasReadForMe === true || String(book.readAlongUrl || "").trim()) return `/read-along/${book.id}`;
  const readToMyself = String(book.readToMyselfUrl || book.read_to_myself_url || "").trim();
  if (readToMyself && book.isFree === true) return readToMyself;
  return `/read-along/${book.id}?edition=myself`;
}