import React, { useCallback } from "react";
import { base44 } from "@/api/base44Client";
import TotaEditionReader from "@/components/reader/TotaEditionReader";

// Opens a book's own Read for Me edition in the reader. The edition file sits on
// storage a browser may not read directly, so it is served by getBookEdition —
// and only to a reader whose access to this book the server has confirmed.
export default function EditionReader({ book, userId, onExit }) {
  const bookId = book?.id;
  // Steady across renders: the edition reader reloads when its loader changes.
  const loadEdition = useCallback(
    async (edition) => {
      const response = await base44.functions.invoke("getBookEdition", { bookId, edition });
      const html = response?.data?.html;
      if (!html) throw new Error("This edition could not be opened.");
      return html;
    },
    [bookId]
  );

  return (
    <TotaEditionReader
      book={book}
      userId={userId}
      onExit={onExit}
      loadEdition={loadEdition}
    />
  );
}