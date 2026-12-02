import { useQuery } from "@tanstack/react-query";
import { loadColoringProducts, matchColoringProduct } from "@/lib/coloringBooks";
import { isPrintableType } from "@/lib/bookType";
import { findBookPrintable } from "@/lib/bookPrintable";

// The linked published Printable is authoritative. Only look for an older
// DigitalProduct when the book has no linked PDF, and share the resolved source.
export default function useColoringBookPdf(book) {
  const printableType = isPrintableType(book);
  const { data, isPending, error } = useQuery({
    queryKey: ["book-printable-pdf", book?.id, book?.slug, book?.title],
    enabled: printableType && !!book?.id,
    staleTime: 30000,
    queryFn: async () => {
      const printable = await findBookPrintable(book);
      if (printable) return { printable, pdfUrl: printable.downloadUrl.trim() };
      const product = matchColoringProduct(book, await loadColoringProducts());
      return { printable: null, pdfUrl: String(product?.downloadUrl || "").trim() || null };
    },
  });
  return {
    isColoring: printableType,
    pdfUrl: printableType ? data?.pdfUrl || null : null,
    printable: printableType ? data?.printable || null : null,
    loading: printableType && isPending,
    error: printableType ? error : null,
  };
}