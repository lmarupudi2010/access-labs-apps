import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { internalError } from "../../shared/internalError.ts";
import { checkCallerRateLimit } from "../../shared/callerRateLimit.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { claimCodeUse } from "../../shared/codeClaim.js";

// Redeems an access code (or password) for the signed-in reader and writes them a
// time-limited BookEntitlement for every book the code covers. The code itself is
// admin-only data, read here with the service role; nothing about the code — not its
// value, not its limits — is returned to the browser beyond what was granted.
const DAY_MS = 24 * 60 * 60 * 1000;

function normalizeCode(raw: unknown): string {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "");
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const code = normalizeCode(body.code);

    if (!code) {
      return Response.json(
        { ok: false, reason: "code_required", message: "Enter the code you were given." },
        { status: 400 }
      );
    }
    const tooMany = () =>
      Response.json(
        {
          ok: false,
          reason: "too_many_attempts",
          message: "Too many attempts. Please wait a few minutes and try again.",
        },
        { status: 429 }
      );

    // A brand-new visitor may check a code before making an account. A valid
    // code is confirmed here (nothing is granted yet), they sign up, and the
    // same code is applied automatically when they come back signed in.
    if (!user) {
      const guestAllowed = await checkIpRateLimit(base44, req, {
        prefix: "redeem_access_code_guest",
        windowMs: 10 * 60 * 1000,
        max: 20,
      });
      if (!guestAllowed) return tooMany();

      const db = base44.asServiceRole;
      const found = await db.entities.AccessCode.filter({ code }, null, 20);
      const record = (found || []).find((c) => normalizeCode(c.code) === code) || null;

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
      const guestMaxUses = Number(record.max_uses || 0);
      if (guestMaxUses > 0 && Number(record.times_used || 0) >= guestMaxUses) {
        return Response.json(
          {
            ok: false,
            reason: "code_exhausted",
            message: "That code has already been used the maximum number of times.",
          },
          { status: 403 }
        );
      }

      const guestDays = Number(record.duration_days || 0);

      // A trial code (one with a duration) also opens the books for this browser
      // with no account: a random pass key, valid for the code's own trial
      // length and checked on the server for every read. It is never an
      // entitlement record, never permanent, and never reaches downloads.
      if (guestDays > 0) {
        const claim = await claimCodeUse(db, record);
        if (!claim.ok) {
          return Response.json(
            {
              ok: false,
              reason: "code_exhausted",
              message: "That code has already been used the maximum number of times.",
            },
            { status: 403 }
          );
        }
        const now = new Date();
        const expiresAt = new Date(now.getTime() + guestDays * DAY_MS).toISOString();
        const passToken = crypto.randomUUID();
        await db.entities.BookGuestPass.create({
          passToken,
          codeId: record.id,
          code,
          startedAt: now.toISOString(),
          expiresAt,
          ...(record.grants === "one_book" && record.bookId
            ? { bookId: String(record.bookId) }
            : {}),
        });
        return Response.json({
          ok: true,
          guest_pass: passToken,
          code,
          expires_at: expiresAt,
          duration_days: guestDays,
          books: record.grants === "one_book" ? 1 : null,
        });
      }

      return Response.json({
        ok: false,
        reason: "auth_required",
        code_valid: true,
        duration_days: guestDays > 0 ? guestDays : null,
        message:
          guestDays > 0
            ? `That code gives you ${guestDays} days of free reading. Create a free account and it will be applied for you.`
            : "That code is valid. Create a free account and it will be applied for you.",
      });
    }

    const allowed = await checkCallerRateLimit(base44, user.id, {
      prefix: "redeem_access_code",
      windowMs: 10 * 60 * 1000,
      max: 12,
    });
    if (!allowed) return tooMany();

    const db = base44.asServiceRole;
    const found = await db.entities.AccessCode.filter({ code }, null, 20);
    const record = (found || []).find((c) => normalizeCode(c.code) === code) || null;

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
        { ok: false, reason: "code_exhausted", message: "That code has already been used the maximum number of times." },
        { status: 403 }
      );
    }

    // Which books this code unlocks.
    let bookIds: string[] = [];
    if (record.grants === "one_book") {
      if (record.bookId) bookIds = [String(record.bookId)];
    } else {
      const published = await db.entities.Book.filter({ isPublished: true }, null, 500);
      bookIds = (published || [])
        .filter((b) => !b.isFree && b.readAlongEnabled !== false)
        .map((b) => b.id);
    }
    if (bookIds.length === 0) {
      return Response.json(
        { ok: false, reason: "no_books", message: "That code isn't linked to any book yet." },
        { status: 409 }
      );
    }

    const claim = await claimCodeUse(db, record);
    if (!claim.ok) {
      return Response.json(
        {
          ok: false,
          reason: "code_exhausted",
          message: "That code has already been used the maximum number of times.",
        },
        { status: 403 }
      );
    }

    const days = Number(record.duration_days || 0);
    const now = new Date();
    const expiresAt = days > 0 ? new Date(now.getTime() + days * DAY_MS).toISOString() : null;

    // Skip books the reader can already open, so a second redemption never stacks.
    const existing = await db.entities.BookEntitlement.filter({ userId: user.id }, null, 500);
    const alreadyHave = new Set(
      (existing || [])
        .filter(
          (e) =>
            e.status === "active" &&
            (!e.accessExpiration || new Date(e.accessExpiration).getTime() > now.getTime())
        )
        .map((e) => e.bookId)
    );

    const rows = bookIds
      .filter((bookId) => !alreadyHave.has(bookId))
      .map((bookId) => ({
        userId: user.id,
        bookId,
        accessType: "purchase",
        purchaseId: `code:${record.id}`,
        status: "active",
        purchaseDate: now.toISOString(),
        ...(expiresAt ? { accessExpiration: expiresAt } : {}),
      }));

    if (rows.length > 0) {
      await db.entities.BookEntitlement.bulkCreate(rows);
    }

    return Response.json({
      ok: true,
      granted: rows.length,
      already_had: bookIds.length - rows.length,
      books: bookIds.length,
      expires_at: expiresAt,
      duration_days: days > 0 ? days : null,
    });
  } catch (error) {
    return internalError(error, "redeemAccessCode");
  }
}