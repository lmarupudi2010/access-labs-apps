import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { loadColoringProducts, matchColoringProduct } from "@/lib/coloringBooks";
import { isPrintableType } from "@/lib/bookType";
import { findBookPdfPrintable } from "@/lib/bookPrintable";
import { publicFileUrl } from "@/lib/coverUrl";

// The linked published Printable is authoritative. Only look for an older
// DigitalProduct when the book has no linked PDF, and share the resolved source.
// On a paid book the complete PDF is not in the public record: the server hands
// it out only to a reader whose purchase or membership covers the book, and
// `locked` says the book has a PDF this reader cannot open yet.
export default function useColoringBookPdf(book) {
  const printableType = isPrintableType(book);
  const { data, isPending, error } = useQuery({
    queryKey: ["book-printable-pdf", book?.id, book?.slug, book?.title],
    enabled: printableType && !!book?.id,
    staleTime: 30000,
    queryFn: async () => {
      const printable = await findBookPdfPrintable(book);
      if (printable) return { printable, pdfUrl: publicFileUrl(printable.downloadUrl.trim()), locked: false };
      const product = matchColoringProduct(book, await loadColoringProducts());
      const productUrl = String(product?.downloadUrl || "").trim();
      if (productUrl) return { printable: null, pdfUrl: publicFileUrl(productUrl), locked: false };
      const res = await base44.functions.invoke("getBookFiles", { bookId: book.id }).catch(() => null);
      const files = res?.data || {};
      const completePdf = String(files?.files?.completePdf || "").trim();
      if (completePdf) return { printable: null, pdfUrl: completePdf, locked: false };
      return { printable: null, pdfUrl: null, locked: !!files?.available?.completePdf };
    },
  });
  return {
    isColoring: printableType,
    pdfUrl: printableType ? data?.pdfUrl || null : null,
    printable: printableType ? data?.printable || null : null,
    locked: printableType ? !!data?.locked : false,
    loading: printableType && isPending,
    error: printableType ? error : null,
  };
}
