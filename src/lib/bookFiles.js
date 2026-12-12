import { base44 } from "@/api/base44Client";

// A book's full files from the server: which ones it has (`available`), and the
// addresses (`files`) only when this reader may open them, a free book or one
// their purchase or membership covers. Null when the server cannot be reached.
export async function fetchBookFiles(bookId) {
  if (!bookId) return null;
  const res = await base44.functions.invoke("getBookFiles", { bookId }).catch(() => null);
  return res?.data || null;
}
