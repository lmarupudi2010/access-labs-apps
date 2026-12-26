import { base44 } from "@/api/base44Client";

// A story is not sold when the access check says the reader has no pages.
// Until that field is published, a story with no preview pages and no preview
// PDF is treated the same way, so Buy stays off.
export async function bookSaleBlocked(bookId, accessData) {
  if (!bookId) return false;
  if (accessData && accessData.readerReady === false) return true;
  if (accessData && Object.prototype.hasOwnProperty.call(accessData, "readerReady")) return false;
  try {
    const preview = await base44.functions.invoke("getBookPreview", { bookId });
    const data = preview?.data || {};
    const spreads = Array.isArray(data.spreads) ? data.spreads : [];
    const pdf = String(data.pdfBase64 || data.pdfUrl || "").trim();
    return spreads.length === 0 && !pdf;
  } catch {
    return false;
  }
}
