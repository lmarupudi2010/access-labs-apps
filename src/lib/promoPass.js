import { base44 } from "@/api/base44Client";

// The site's free-week promo, redeemed once per browser.
//
// A scan or a tap redeems the code with redeemAccessCode. For a visitor with no
// account the server answers with a random pass key instead of an entitlement:
// that key is kept here and sent with every later read, where the server checks
// it against the code's own trial length. Nothing else about the code is stored.
export const FALLBACK_PROMO_CODE = "READFREE7";

const PASS_KEY = "al.freeWeekPass";
const AUTO_KEY = "al.freeWeekApplied";

function readJson(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// The pass this browser holds, or null.
export function readPromoPass() {
  const pass = readJson(PASS_KEY);
  if (!pass || !pass.token) return null;
  return pass;
}

// The key every access check carries. Empty string when there is no pass.
export function promoPassToken() {
  const pass = readPromoPass();
  return pass ? pass.token : "";
}

// True while this browser's free week is still running. The offer strip and the
// home page both ask this, so neither invites a visitor to redeem a code they
// have already used.
export function promoPassActive() {
  const pass = readPromoPass();
  if (!pass) return false;
  if (!pass.expiresAt) return true;
  const ends = new Date(pass.expiresAt).getTime();
  return Number.isFinite(ends) ? ends > Date.now() : true;
}

// Keep the pass the server just issued. Returns it, or null when the response
// carried none (a signed-in reader is granted entitlements instead).
export function savePromoPass(data, fallbackCode) {
  const token = String((data && data.guest_pass) || "").trim();
  if (!token) return null;
  const pass = {
    token,
    code: String((data && data.code) || fallbackCode || "").trim(),
    expiresAt: (data && data.expires_at) || null,
  };
  try {
    window.localStorage.setItem(PASS_KEY, JSON.stringify(pass));
  } catch {
    /* private mode: the pass lasts for this visit only */
  }
  return pass;
}

// Whether this browser has already tried the automatic redeem, so a scan never
// re-sends the code on every visit.
export function promoAutoApplied() {
  try {
    return window.localStorage.getItem(AUTO_KEY) === "1";
  } catch {
    return false;
  }
}

export function markPromoAutoApplied() {
  try {
    window.localStorage.setItem(AUTO_KEY, "1");
  } catch {
    /* nothing to remember without storage */
  }
}

// The site's own promo code, with the printed code as the fallback.
export function promoCodeFrom(setting) {
  return String((setting && setting.bannerCode) || "").trim() || FALLBACK_PROMO_CODE;
}

// Redeem the promo for this browser. Never throws: the caller shows the locked
// state (free-week button plus the code box) when it comes back not ok.
export async function applyPromoCode(code) {
  const res = await base44.functions.invoke("redeemAccessCode", { code });
  const data = (res && res.data) || {};
  // One attempt per browser: the flag is set as soon as the server answers,
  // whether or not it said yes, so a scan never re-sends the code.
  markPromoAutoApplied();
  if (!data.ok) {
    return { ok: false, reason: data.reason || "failed", message: data.message || "" };
  }
  const pass = savePromoPass(data, code);
  return { ok: true, pass, signedIn: !pass };
}