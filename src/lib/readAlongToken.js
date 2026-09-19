import { base44 } from "@/api/base44Client";

// Fetch a short-lived gated token for a book's external read-along page and
// return the signed URL to open. Throws on failure (e.g. 403 no_entitlement).
export async function fetchReadAlongUrl(bookId) {
  const res = await base44.functions.invoke("generateReadAlongToken", { bookId });
  if (!res || !res.data || !res.data.url) {
    const err = new Error((res && res.data && res.data.error) || "no_read_along_url");
    err.status = res && res.status;
    throw err;
  }
  return res.data.url;
}