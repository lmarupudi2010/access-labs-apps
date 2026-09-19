import { base44 } from "@/api/base44Client";

// Fetch a short-lived gated token for a book's external read-along page and
// return the signed URL to open. Throws on failure (e.g. 403 no_entitlement).
export async function fetchReadAlongUrl(bookId) {
  try {
    const res = await base44.functions.invoke("generateReadAlongToken", { bookId });
    if (!res || !res.data || !res.data.url) {
      const err = new Error((res && res.data && res.data.error) || "no_read_along_url");
      err.status = (res && res.status) || 0;
      throw err;
    }
    return res.data.url;
  } catch (e) {
    // invoke throws on non-2xx (Axios); surface the function's error reason.
    const data = e && e.response && e.response.data;
    const status = (e && e.response && e.response.status) || e.status || 0;
    const err = new Error((data && data.error) || (e && e.message) || "no_read_along_url");
    err.status = status;
    throw err;
  }
}