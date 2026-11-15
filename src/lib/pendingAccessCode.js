import { base44 } from "@/api/base44Client";

// A code typed on a locked book before the visitor has an account. It is kept
// only until they come back signed in, so nobody has to enter it twice.
const KEY = "ala_pending_access_code";

export function savePendingAccessCode(code) {
  try {
    localStorage.setItem(KEY, String(code || "").trim());
  } catch {
    // Private-mode storage failures are fine: they just retype the code.
  }
}

export function takePendingAccessCode() {
  try {
    const code = localStorage.getItem(KEY) || "";
    localStorage.removeItem(KEY);
    return code.trim();
  } catch {
    return "";
  }
}

// Applies a stored code once the visitor is signed in. Returns true when a code
// was actually redeemed, so the caller can re-check the book's access.
export async function redeemPendingAccessCode() {
  const code = takePendingAccessCode();
  if (!code) return false;
  try {
    await base44.functions.invoke("redeemAccessCode", { code });
    return true;
  } catch {
    // A code that no longer works simply leaves the book locked.
    return false;
  }
}