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