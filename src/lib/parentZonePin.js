import { base44 } from "@/api/base44Client";

// Parent Zone PIN gate. Everything sensitive runs server-side in the
// `parentZonePin` function: the PIN is salted + hashed there, verification is
// throttled and locks after repeated misses, and a forgotten PIN can only be
// replaced with a 6-digit code emailed to the signed-in parent's own address.
// The PIN record is not readable or writable from the browser.

async function call(action, payload = {}) {
  try {
    const res = await base44.functions.invoke("parentZonePin", { action, ...payload });
    return res?.data || {};
  } catch (e) {
    // Non-2xx responses (locked, rate limited, wrong code) carry the reason.
    const data = (e && e.response && e.response.data) || {};
    if (data && data.error) return data;
    throw e;
  }
}

// True when a PIN has already been set by this user.
export async function hasPin() {
  try {
    return !!(await call("status")).hasPin;
  } catch {
    return false;
  }
}

// Set the PIN on first use. Passing currentPin replaces an existing PIN.
export async function setPin(pin, currentPin) {
  const data = await call("set", { pin, currentPin });
  if (!data.ok) {
    throw Object.assign(new Error(data.error || "pin_error"), { code: data.error });
  }
  return true;
}

// Verify a PIN against the server-side hash. Returns true on match.
export async function verifyPin(pin) {
  const data = await call("verify", { pin });
  if (data.error) {
    throw Object.assign(new Error(data.error), { code: data.error });
  }
  return !!data.ok;
}

// Email a one-time reset code to the signed-in parent's own address.
// Returns the address it was sent to.
export async function requestPinReset() {
  const data = await call("requestReset", {});
  if (data.error) {
    throw Object.assign(new Error(data.error), { code: data.error });
  }
  return data.email || null;
}

// Set a new PIN using the emailed code.
export async function resetPinWithCode(code, pin) {
  const data = await call("reset", { code, pin });
  if (!data.ok) {
    throw Object.assign(new Error(data.error || "reset_failed"), { code: data.error });
  }
  return true;
}