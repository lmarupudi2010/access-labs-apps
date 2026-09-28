import { base44 } from "@/api/base44Client";

// Parent Zone PIN: a lightweight gate stored hashed per user. The raw PIN is
// never persisted — only its SHA-256 hash. First use sets the PIN; subsequent
// uses verify against the stored hash. "Forgot PIN" clears the record so the
// parent can set a new one.

// Hash a 4-digit PIN with SHA-256 (Web Crypto). Returns a hex string.
export async function hashPin(pin) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(pin || "")));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Load the current user's PIN record (or null if none set yet).
export async function getPinRecord() {
  try {
    const me = await base44.auth.me();
    if (!me?.id) return null;
    const list = await base44.entities.ParentZonePin.filter({ userId: me.id });
    return list && list[0] ? list[0] : null;
  } catch {
    return null;
  }
}

// True when a PIN has already been set by this user.
export async function hasPin() {
  const rec = await getPinRecord();
  return !!(rec && rec.pinHash);
}

// Set (or replace) the PIN. Used on first use and after a reset.
export async function setPin(pin) {
  const me = await base44.auth.me();
  if (!me?.id) throw new Error("auth_required");
  const pinHash = await hashPin(pin);
  const existing = await getPinRecord();
  if (existing) {
    return await base44.entities.ParentZonePin.update(existing.id, { pinHash });
  }
  return await base44.entities.ParentZonePin.create({ userId: me.id, pinHash });
}

// Verify a PIN against the stored hash. Returns true on match.
export async function verifyPin(pin) {
  const rec = await getPinRecord();
  if (!rec || !rec.pinHash) return false;
  const hash = await hashPin(pin);
  return hash === rec.pinHash;
}

// Clear the stored PIN so the parent can set a new one ("Forgot PIN").
export async function resetPin() {
  const rec = await getPinRecord();
  if (!rec) return;
  try {
    await base44.entities.ParentZonePin.delete(rec.id);
  } catch {
    /* ignore */
  }
}