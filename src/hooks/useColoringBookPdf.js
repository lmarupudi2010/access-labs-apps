import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { loadColoringProducts, matchColoringProduct } from "@/lib/coloringBooks";
import { isPrintableType } from "@/lib/bookType";
import { findBookPrintable } from "@/lib/bookPrintable";
import { downloadableIds, fileForViewing } from "@/lib/protectedDownloads";

// The linked published Printable is authoritative. Only look for an older
// DigitalProduct when the book has no linked PDF, then the book's own complete
// PDF, and share the resolved source.
// source names the record, so a download control can ask the server for the
// full file. The PDF itself (fetched only when withFile is true, because a
// sample is cut on the server) is the whole file for a visitor allowed to
// download it, otherwise its sample pages (isSample).
export default function useColoringBookPdf(book, { withFile = true } = {}) {
  const printableType = isPrintableType(book);
  const sourceQuery = useQuery({
    queryKey: ["book-printable-source", book?.id, book?.slug, book?.title],
    enabled: printableType && !!book?.id,
    staleTime: 30000,
    queryFn: async () => {
      const printable = await findBookPrintable(book);
      if (printable) return { printable, source: { kind: "printable", id: printable.id } };
      const product = matchColoringProduct(book, await loadColoringProducts());
      if (product) return { printable: null, source: { kind: "digital", id: product.id } };
      const books = await downloadableIds("book");
      return { printable: null, source: books.has(String(book.id)) ? { kind: "book", id: book.id } : null };
    },
  });
  const source = sourceQuery.data?.source || null;
  const fileQuery = useQuery({
    queryKey: ["book-printable-pdf", source?.kind, source?.id],
    enabled: printableType && withFile && !!source,
    staleTime: 5 * 60 * 1000,
    // The file's address is new each time. Asking again when a tablet's Wi-Fi
    // comes back would reload a picture a child is coloring.
    refetchOnReconnect: false,
    queryFn: () => fileForViewing(source.kind, source.id),
  });
  const waitingForFile = withFile && !!source && fileQuery.isPending;
  return {
    isColoring: printableType,
    pdfUrl: printableType ? fileQuery.data?.url || null : null,
    isSample: printableType ? Boolean(fileQuery.data?.isSample) : false,
    source: printableType ? source : null,
    printable: printableType ? sourceQuery.data?.printable || null : null,
    loading: printableType && (sourceQuery.isPending || waitingForFile),
    error: printableType ? sourceQuery.error || fileQuery.error : null,
    // A new address for the same file, for when the old one ran out.
    refresh: async () => (await fileQuery.refetch()).data?.url || "",
  };
}
