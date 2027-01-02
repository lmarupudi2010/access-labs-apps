// A typed catalogue number or an exact title should lead the results. "014"
// otherwise matches every book whose text merely contains those digits.
export function rankBookMatches(books, term) {
  const query = String(term || "").trim().toLowerCase();
  const digits = query.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  const score = (book) => {
    let value = 0;
    const title = String(book?.title || "").trim().toLowerCase();
    if (title === query) value += 100;
    else if (title.startsWith(query)) value += 40;
    const numbers = [book?.catalogNumber, book?.catalog_number].flatMap((raw) => {
      const text = String(raw || "").toLowerCase();
      const found = text.match(/(\d+)/);
      return found ? [found[1], String(Number(found[1]))] : [];
    });
    if (query && numbers.includes(query)) value += 90;
    else if (digits && numbers.includes(digits)) value += 80;
    return value;
  };
  return [...(books || [])].sort((a, b) => score(b) - score(a));
}
