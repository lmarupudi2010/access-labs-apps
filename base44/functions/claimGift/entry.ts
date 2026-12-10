import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { internalError } from "../../shared/internalError.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { grantGiftToUser, paidGiftPurchase } from "../../shared/giftOrder.ts";

// The link in a gift email lands here with the gift's random key. The key is the
// only thing the browser holds; the gift itself is checked on the server every
// time, against the store's own paid purchase for it.
//
// The book is the recipient's, so it is only unlocked for the account that holds
// the address the gift was sent to. A visitor with no account is told to sign in
// or create one; nothing is granted to whoever happens to hold the link.

function maskEmail(value: any) {
  const email = String(value || "").trim();
  const at = email.indexOf("@");
  if (at < 1) return "";
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  return `${local.slice(0, 1)}${"*".repeat(Math.max(2, Math.min(6, local.length - 1)))}@${domain}`;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const token = String(body.token || "").trim();
    if (!token || token.length > 128) {
      return Response.json({ ok: false, reason: "not_found" }, { status: 404 });
    }

    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "gift-claim",
      windowMs: 60 * 60 * 1000,
      max: 40,
    });
    if (!allowed) {
      return Response.json(
        { ok: false, reason: "too_many", message: "Too many attempts from here — please try again later." },
        { status: 429 }
      );
    }

    const db = base44.asServiceRole;
    const rows = await db.entities.GiftOrder.filter({ claimToken: token }).catch(() => []);
    const gift = (rows || [])[0] || null;
    if (!gift) return Response.json({ ok: false, reason: "not_found" }, { status: 404 });

    const book = await db.entities.Book.get(gift.bookId).catch(() => null);
    const summary = book
      ? {
          id: book.id,
          title: book.title,
          slug: book.slug || "",
          coverImageUrl: book.coverImageUrl || "",
        }
      : null;

    // Never unlock a gift that was not paid for, whatever its record says.
    const purchase = await paidGiftPurchase(db, gift);
    if (!purchase) {
      return Response.json({ ok: false, reason: "unpaid", book: summary }, { status: 402 });
    }

    const user = await base44.auth.me().catch(() => null);
    if (!user) {
      return Response.json({
        ok: true,
        signInRequired: true,
        recipient: maskEmail(gift.recipientEmail),
        book: summary,
      });
    }

    const matches =
      String(user.email || "").trim().toLowerCase() ===
      String(gift.recipientEmail || "").trim().toLowerCase();
    if (!matches) {
      return Response.json({
        ok: true,
        wrongAccount: true,
        recipient: maskEmail(gift.recipientEmail),
        book: summary,
      });
    }

    await grantGiftToUser(db, gift, user.id);
    await db.entities.GiftOrder.update(gift.id, { claimedAt: new Date().toISOString() }).catch(() => null);
    console.log("claimGift: gift claimed", { giftId: gift.id, userId: user.id });
    return Response.json({ ok: true, claimed: true, book: summary });
  } catch (error) {
    return internalError(error, "claimGift");
  }
}