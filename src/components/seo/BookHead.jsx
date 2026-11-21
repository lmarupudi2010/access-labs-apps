import { useEffect } from "react";
import { applyBookHead } from "@/lib/bookSeo";

// The book page's head manager. Whenever a book opens — or the visitor moves to
// another book, so the slug changes — it writes that book's title, description,
// canonical, share card and schema into <head>, replacing the previous book's
// values rather than adding a second set beside them.
export default function BookHead({ book, path, faq }) {
  // Re-run on a different book, not on every render of the same one.
  const key = book ? `${book.id || ""}|${book.slug || ""}|${path || ""}` : "";

  useEffect(() => {
    if (!book) return undefined;
    return applyBookHead(book, { path, faq });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return null;
}