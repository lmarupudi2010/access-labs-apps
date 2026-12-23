import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { internalError } from "../../shared/internalError.ts";
import { checkCallerRateLimit } from "../../shared/callerRateLimit.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";

// The Learn to Read pass. A reader types an access code once and the phonics
// strand opens for seven days. The code lives in the admin-only AccessCode
// table, so it is validated here with the service role and the browser only ever
// receives a random pass key — never the code list, never the other codes.
const DAY_MS = 24 * 60 * 60 * 1000;
const PASS_DAYS = 7;

function normalizeCode(raw: unknown): string {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "");
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "check");
    const db = base44.asServiceRole;

    // The strand asks once per visit whether the pass it holds is still inside
    // its seven days.
    if (action === "check") {
      const token = String(body.token || "").trim();
      const promoToken = String(body.promoToken || "").trim();
      if (!token && !promoToken) return Response.json({ active: false });

      if (token) {
        const found = await db.entities.PhonicsPass.filter({ passToken: token }, null, 1);
        const pass = (found || [])[0] || null;
        if (pass) {
          const end = new Date(pass.expiresAt || 0).getTime();
          const active = Number.isFinite(end) && end > Date.now();
          if (active) {
            return Response.json({
              active,
              expiresAt: pass.expiresAt || null,
              daysLeft: Math.max(1, Math.ceil((end - Date.now()) / DAY_MS)),
            });
          }
        }
      }

      // A visitor who redeemed the free-week code holds a read-along pass, not a
      // phonics one. That pass already opens the whole library for seven days with
      // no account, so it opens Learn to Read for the same seven days — a code
      // scoped to one book does not, because it never opened the library.
      if (promoToken) {
        const rows = await db.entities.BookGuestPass.filter({ passToken: promoToken }, null, 1);
        const guestPass = (rows || [])[0] || null;
        const end = new Date((guestPass && guestPass.expiresAt) || 0).getTime();
        if (guestPass && !guestPass.bookId && Number.isFinite(end) && end > Date.now()) {
          return Response.json({
            active: true,
            source: "free_week",
            expiresAt: guestPass.expiresAt || null,
            daysLeft: Math.max(1, Math.ceil((end - Date.now()) / DAY_MS)),
          });
        }
      }

      return Response.json({ active: false });
    }

    if (action !== "redeem") {
      return Response.json({ ok: false, reason: "bad_action", message: "That request wasn't understood." }, { status: 400 });
    }

    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    const code = normalizeCode(body.code);
    if (!code) {
      return Response.json(
        { ok: false, reason: "code_required", message: "Enter the code you were given." },
        { status: 400 }
      );
    }

    const allowed = user
      ? await checkCallerRateLimit(base44, user.id, {
          prefix: "phonics_pass",
          windowMs: 10 * 60 * 1000,
          max: 12,
        })
      : await checkIpRateLimit(base44, req, {
          prefix: "phonics_pass_guest",
          windowMs: 10 * 60 * 1000,
          max: 20,
        });
    if (!allowed) {
      return Response.json(
        {
          ok: false,
          reason: "too_many_attempts",
          message: "Too many attempts. Please wait a few minutes and try again.",
        },
        { status: 429 }
      );
    }

    const foundCodes = await db.entities.AccessCode.filter({ code }, null, 20);
    const record = (foundCodes || []).find((c) => normalizeCode(c.code) === code) || null;

    if (!record) {
      return Response.json(
        { ok: false, reason: "invalid_code", message: "That code isn't valid. Check it and try again." },
        { status: 404 }
      );
    }
    if (record.is_active === false) {
      return Response.json(
        { ok: false, reason: "code_inactive", message: "That code is no longer active." },
        { status: 403 }
      );
    }
    if (record.expires_at) {
      const end = new Date(`${String(record.expires_at).slice(0, 10)}T23:59:59Z`).getTime();
      if (Number.isFinite(end) && end < Date.now()) {
        return Response.json(
          { ok: false, reason: "code_expired", message: "That code has expired." },
          { status: 403 }
        );
      }
    }
    const maxUses = Number(record.max_uses || 0);
    if (maxUses > 0 && Number(record.times_used || 0) >= maxUses) {
      return Response.json(
        {
          ok: false,
          reason: "code_exhausted",
          message: "That code has already been used the maximum number of times.",
        },
        { status: 403 }
      );
    }

    const codeDays = Number(record.duration_days || 0);
    const days = codeDays > 0 ? codeDays : PASS_DAYS;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + days * DAY_MS).toISOString();
    const passToken = crypto.randomUUID();

    await db.entities.PhonicsPass.create({
      passToken,
      codeId: record.id,
      codeLabel: record.label || "",
      userId: user ? user.id : "",
      startedAt: now.toISOString(),
      expiresAt,
    });

    await db.entities.AccessCode.update(record.id, {
      times_used: Number(record.times_used || 0) + 1,
      last_redeemed_at: now.toISOString(),
    });

    return Response.json({ ok: true, token: passToken, expiresAt, days, daysLeft: days });
  } catch (error) {
    return internalError(error, "phonicsPass");
  }
}