import { base44 } from "@/api/base44Client";
import { promoPassToken, readPromoPass } from "@/lib/promoPass";

// The Learn to Read pass, as this browser sees it. The pass itself lives on the
// server; only its random key and end date are kept here, so a seven-day pass
// cannot be stretched by editing the browser's storage.
const KEY = "phonics_pass";

export function getStoredPass() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const pass = JSON.parse(raw);
    return pass && pass.token ? pass : null;
  } catch {
    return null;
  }
}

export function clearPass() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
}

function storePass(pass) {
  try {
    localStorage.setItem(KEY, JSON.stringify(pass));
  } catch {
    /* storage blocked — the pass still works for this visit */
  }
}

export async function checkPhonicsPass() {
  const pass = getStoredPass();
  // A visitor who redeemed the free-week code (READFREE7) holds a read-along pass
  // instead of a phonics one; the server opens Learn to Read for that pass's own
  // seven days, so no second code is ever needed.
  const promoToken = promoPassToken();
  if (!pass && !promoToken) return { active: false };

  try {
    const res = await base44.functions.invoke("phonicsPass", {
      action: "check",
      token: pass ? pass.token : "",
      promoToken,
    });
    const data = res?.data || {};
    if (!data.active) {
      if (pass) clearPass();
      return { active: false };
    }
    return { active: true, expiresAt: data.expiresAt, daysLeft: data.daysLeft || 0 };
  } catch {
    // Offline: honour a pass we already hold until its own end date.
    const held = pass || readPromoPass();
    const end = new Date((held && held.expiresAt) || 0).getTime();
    return end > Date.now()
      ? { active: true, expiresAt: held.expiresAt, daysLeft: 0 }
      : { active: false };
  }
}

export async function redeemPhonicsCode(code) {
  try {
    const res = await base44.functions.invoke("phonicsPass", { action: "redeem", code });
    const data = res?.data || {};
    if (!data.ok) {
      return { ok: false, message: data.message || "That code didn't work. Please try again." };
    }
    storePass({ token: data.token, expiresAt: data.expiresAt });
    return { ok: true, expiresAt: data.expiresAt, daysLeft: data.daysLeft || 0 };
  } catch (err) {
    return {
      ok: false,
      message:
        (err && err.response && err.response.data && err.response.data.message) ||
        "That code didn't work. Please try again.",
    };
  }
}