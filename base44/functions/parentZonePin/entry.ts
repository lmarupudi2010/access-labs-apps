import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { checkCallerRateLimit } from '../../shared/callerRateLimit.ts';

// Parent Zone PIN: created, verified and reset entirely server-side, so the
// gate cannot be walked past from the browser.
//   - The PIN is never stored in clear: SHA-256 over pin + a random per-record
//     salt. The record is not readable from the client (admin-only RLS).
//   - Verification is throttled per identity and locks after repeated misses,
//     so a 4-digit PIN cannot be brute-forced by a script.
//   - "Forgot PIN" no longer clears anything: it emails a 6-digit code to the
//     signed-in parent's OWN address, and that code (or the current PIN) is
//     required to set a new one.

const PIN_RE = /^\d{4}$/;
const CODE_RE = /^\d{6}$/;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 5 * 60 * 1000;
const RESET_TTL_MS = 10 * 60 * 1000;
const MAX_RESET_ATTEMPTS = 5;

async function sha256Hex(value: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomHex(bytes: number) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function newCode() {
  const buf = new Uint8Array(4);
  crypto.getRandomValues(buf);
  const n = (((buf[0] << 24) >>> 0) + (buf[1] << 16) + (buf[2] << 8) + buf[3]) >>> 0;
  return String(n % 1000000).padStart(6, '0');
}

function hashPin(pin: string, salt: string) {
  return sha256Hex(`${pin}:${salt}`);
}

// The emailed code is bound to the owner's id, so a code intercepted for one
// account cannot reset another.
function hashCode(code: string, userId: string) {
  return sha256Hex(`${code}:${userId}`);
}

const isLocked = (record: any) => !!(record?.lockedUntil && Number(record.lockedUntil) > Date.now());

async function pinMatches(record: any, pin: string) {
  if (!record?.pinHash) return false;
  if (record.salt) return (await hashPin(pin, record.salt)) === record.pinHash;
  // Legacy records hashed without a salt still unlock once, then get salted.
  return (await sha256Hex(pin)) === record.pinHash;
}

async function recordFailure(base44: any, record: any) {
  const attempts = Number(record.failedAttempts || 0) + 1;
  const patch: any = { failedAttempts: attempts };
  if (attempts >= MAX_FAILED_ATTEMPTS) {
    patch.lockedUntil = Date.now() + LOCK_MS;
    patch.failedAttempts = 0;
  }
  await base44.asServiceRole.entities.ParentZonePin.update(record.id, patch);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = (await req.json().catch(() => ({}))) || {};
    const action = String(body.action || '');

    // Same per-identity limiter the other sensitive endpoints use — keyed on the
    // authenticated user id, never a client-supplied header.
    if (action === 'verify' && !(await checkCallerRateLimit(base44, user.id, { prefix: 'pin-verify', windowMs: 5 * 60 * 1000, max: 15 }))) {
      return Response.json({ error: 'rate_limited' }, { status: 429 });
    }
    if (action === 'requestReset' && !(await checkCallerRateLimit(base44, user.id, { prefix: 'pin-reset', windowMs: 15 * 60 * 1000, max: 3 }))) {
      return Response.json({ error: 'rate_limited' }, { status: 429 });
    }

    const rows = await base44.asServiceRole.entities.ParentZonePin.filter({ userId: user.id }, null, 1);
    const record = (rows && rows[0]) || null;

    if (action === 'status') {
      return Response.json({ hasPin: !!(record && record.pinHash) });
    }

    if (action === 'set') {
      const pin = String(body.pin || '');
      if (!PIN_RE.test(pin)) return Response.json({ error: 'invalid_pin' }, { status: 400 });

      if (record && record.pinHash) {
        // Replacing an existing PIN requires proof of the current one.
        if (isLocked(record)) return Response.json({ error: 'locked' }, { status: 429 });
        const currentPin = String(body.currentPin || '');
        if (!(await pinMatches(record, currentPin))) {
          await recordFailure(base44, record);
          return Response.json({ error: 'current_pin_required' }, { status: 403 });
        }
      }

      const salt = randomHex(16);
      const patch: any = {
        pinHash: await hashPin(pin, salt),
        salt,
        failedAttempts: 0,
        lockedUntil: 0,
        resetCodeHash: '',
        resetExpiresAt: 0,
        resetAttempts: 0,
      };
      if (record) await base44.asServiceRole.entities.ParentZonePin.update(record.id, patch);
      else await base44.asServiceRole.entities.ParentZonePin.create({ userId: user.id, ...patch });
      return Response.json({ ok: true });
    }

    if (action === 'verify') {
      if (!record || !record.pinHash) return Response.json({ ok: false, hasPin: false });
      if (isLocked(record)) return Response.json({ ok: false, error: 'locked' }, { status: 429 });

      const pin = String(body.pin || '');
      if (!(await pinMatches(record, pin))) {
        await recordFailure(base44, record);
        return Response.json({ ok: false });
      }

      if (!record.salt) {
        const salt = randomHex(16);
        await base44.asServiceRole.entities.ParentZonePin.update(record.id, {
          pinHash: await hashPin(pin, salt),
          salt,
          failedAttempts: 0,
          lockedUntil: 0,
        });
      } else {
        await base44.asServiceRole.entities.ParentZonePin.update(record.id, { failedAttempts: 0, lockedUntil: 0 });
      }
      return Response.json({ ok: true });
    }

    if (action === 'requestReset') {
      // Answers the same way whether or not a PIN exists, and always mails the
      // signed-in parent's own address — an attacker at the screen learns
      // nothing and cannot receive the code.
      if (!record || !record.pinHash) return Response.json({ sent: true, email: user.email });

      const code = newCode();
      await base44.asServiceRole.entities.ParentZonePin.update(record.id, {
        resetCodeHash: await hashCode(code, user.id),
        resetExpiresAt: Date.now() + RESET_TTL_MS,
        resetAttempts: 0,
      });
      await base44.asServiceRole.integrations.Core.SendEmail({
        to: user.email,
        subject: 'Your Parent Zone PIN reset code',
        body:
          `Hello,\n\n` +
          `Use this code to set a new Parent Zone PIN:\n\n${code}\n\n` +
          `The code expires in 10 minutes. If you didn't ask for it, you can ignore this email — ` +
          `your PIN stays as it is.`,
      });
      return Response.json({ sent: true, email: user.email });
    }

    if (action === 'reset') {
      if (!record || !record.pinHash) return Response.json({ error: 'no_pin' }, { status: 400 });
      const code = String(body.code || '');
      const pin = String(body.pin || '');
      if (!CODE_RE.test(code) || !PIN_RE.test(pin)) {
        return Response.json({ error: 'invalid_input' }, { status: 400 });
      }
      if (!record.resetCodeHash || !record.resetExpiresAt || Number(record.resetExpiresAt) < Date.now()) {
        return Response.json({ error: 'code_expired' }, { status: 400 });
      }
      if (Number(record.resetAttempts || 0) >= MAX_RESET_ATTEMPTS) {
        return Response.json({ error: 'too_many_attempts' }, { status: 429 });
      }
      if ((await hashCode(code, user.id)) !== record.resetCodeHash) {
        await base44.asServiceRole.entities.ParentZonePin.update(record.id, {
          resetAttempts: Number(record.resetAttempts || 0) + 1,
        });
        return Response.json({ ok: false, error: 'invalid_code' }, { status: 400 });
      }

      const salt = randomHex(16);
      await base44.asServiceRole.entities.ParentZonePin.update(record.id, {
        pinHash: await hashPin(pin, salt),
        salt,
        failedAttempts: 0,
        lockedUntil: 0,
        resetCodeHash: '',
        resetExpiresAt: 0,
        resetAttempts: 0,
      });
      return Response.json({ ok: true });
    }

    return Response.json({ error: 'unknown_action' }, { status: 400 });
  } catch (error) {
    return internalError(error, "parentZonePin");
  }
}