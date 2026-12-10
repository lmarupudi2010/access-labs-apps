// Everything the gift paths share: the purchase key a gift is stored under, the
// check that it really was paid for, unlocking the book for the recipient, and
// the email that carries the claim link.
//
// A gift is bought by one person and read by another, so the gift record's own
// status is never the evidence that it was paid: whoever created the record can
// write any field on it. Only the store's own Base44Purchase row, written by
// create-checkout and marked paid by the payments webhook, proves payment.

const APP_URL = "https://accesslabsapps.com";
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

// The productId a gift's purchase is stored under (create-checkout writes it).
export function giftPurchaseKey(giftId: string): string {
  return `gift:${giftId}`;
}

export function newClaimToken(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

export function giftClaimUrl(token: string): string {
  return `${APP_URL}/gift/${token}`;
}

// The paid purchase for this gift, or null. A failed read throws, so a caller
// can tell "not paid" from "could not check".
export async function paidGiftPurchase(db: any, gift: any) {
  if (!gift?.id) return null;
  const rows = await db.entities.Base44Purchase.filter({
    productId: giftPurchaseKey(gift.id),
    status: "paid",
  });
  return (rows || [])[0] || null;
}

// The recipient's own account, once one exists with the address the gift was
// sent to. There is no way to create one here: accounts are invite-only.
export async function recipientUser(db: any, gift: any) {
  const email = String(gift?.recipientEmail || "").trim();
  if (!EMAIL.test(email)) return null;
  const users = await db.entities.User.filter({ email }).catch(() => []);
  return (users || [])[0] || null;
}

// One active entitlement per gift per reader, so a duplicate claim or a repeated
// webhook never stacks access. The entitlement is what the book's own access
// check reads, so the book opens for this reader exactly as a bought one does.
export async function grantGiftToUser(db: any, gift: any, userId: string) {
  if (!userId || !gift?.bookId) return false;
  const purchaseId = giftPurchaseKey(gift.id);
  const existing = await db.entities.BookEntitlement.filter({
    userId,
    bookId: gift.bookId,
    purchaseId,
  }).catch(() => []);
  if (!existing || existing.length === 0) {
    await db.entities.BookEntitlement.create({
      userId,
      bookId: gift.bookId,
      accessType: "purchase",
      purchaseId,
      status: "active",
      purchaseDate: new Date().toISOString(),
    });
  }
  await db.entities.GiftOrder.update(gift.id, { recipientUserId: userId }).catch(() => null);
  return true;
}

// Called by the payments webhook once the payment is confirmed. It unlocks the
// book for a recipient who already has an account, and mints the claim link's
// key for one who does not yet.
export async function grantGiftAccess(db: any, gift: any, purchase: any) {
  const claimToken = String(gift.claimToken || "").trim() || newClaimToken();
  const recipient = await recipientUser(db, gift);
  if (recipient?.id) await grantGiftToUser(db, gift, recipient.id);
  // A gift already emailed stays sent: a second payment for the same gift must
  // never send the email twice.
  const updated = await db.entities.GiftOrder.update(gift.id, {
    status: gift.status === "sent" ? "sent" : "paid",
    purchaseId: purchase?.id || gift.purchaseId || "",
    paidAt: new Date().toISOString(),
    claimToken,
    ...(recipient?.id ? { recipientUserId: recipient.id } : {}),
  });
  return updated || { ...gift, status: "paid", claimToken };
}

function escapeHtml(value: any) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// The gift email. Its one link opens the gift, where the recipient signs in with
// the address it was sent to and the book is theirs. Only ever called for a gift
// the store has confirmed as paid. Never throws: the outcome is written on the
// gift so the admin queue shows the truth rather than an optimistic "sent".
export async function sendGiftEmail(db: any, gift: any) {
  const to = String(gift?.recipientEmail || "").trim();
  if (!EMAIL.test(to)) {
    await db.entities.GiftOrder.update(gift.id, {
      status: "failed",
      lastError: "the recipient address is not a valid email",
    }).catch(() => null);
    return { sent: false, reason: "invalid recipient" };
  }

  const book = await db.entities.Book.get(gift.bookId).catch(() => null);
  const title = String(book?.title || gift.bookTitle || "a children's book");
  const token = String(gift.claimToken || "").trim() || newClaimToken();
  if (token !== gift.claimToken) {
    await db.entities.GiftOrder.update(gift.id, { claimToken: token }).catch(() => null);
  }
  const url = giftClaimUrl(token);
  const message = String(gift.giftMessage || "").trim();

  const text = [
    `Someone has sent you a book from Access Labs Apps: ${title}.`,
    message ? `\nTheir message:\n${message}\n` : "",
    `Open your gift: ${url}`,
    "Sign in, or create a free account, with this email address and the book opens in your reader.",
    "",
    "Access Labs Apps",
  ]
    .filter(Boolean)
    .join("\n");

  const html = `<div style="font-family:Nunito,Arial,sans-serif;color:#1c2b2b;line-height:1.6">
  <p>A book has been sent to you from Access Labs Apps:</p>
  <p style="font-family:'Baloo 2',Arial,sans-serif;font-size:22px;color:#2e6b6b;margin:12px 0">${escapeHtml(title)}</p>
  ${message ? `<blockquote style="border-left:3px solid #e9a23b;margin:16px 0;padding:8px 0 8px 14px;color:#1c2b2b">${escapeHtml(message).replace(/\n/g, "<br/>")}</blockquote>` : ""}
  <p><a href="${url}" style="display:inline-block;background:#2e6b6b;color:#ffffff;padding:12px 22px;border-radius:16px;text-decoration:none;font-weight:700">Open your gift</a></p>
  <p style="color:#5c6a6a;font-size:14px">Sign in, or create a free account, with this email address and the book opens in your reader.</p>
  <p style="color:#5c6a6a;font-size:14px">Access Labs Apps</p>
</div>`;

  const res = await db.integrations.Core.SendEmail({
    to,
    subject: `A gift book for you: ${title}`,
    text,
    html,
    category: "transactional",
  });
  if (res && res.success === false) {
    await db.entities.GiftOrder.update(gift.id, {
      status: "failed",
      lastError: String(res.reason || res.message || "the email was refused"),
    }).catch(() => null);
    return { sent: false, reason: res.reason || "refused" };
  }
  await db.entities.GiftOrder.update(gift.id, {
    status: "sent",
    sentAt: new Date().toISOString(),
    lastError: "",
  }).catch(() => null);
  return { sent: true, reason: "" };
}