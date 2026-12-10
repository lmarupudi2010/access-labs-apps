// The one place a gifted membership is actually granted.
//
// It is called only after Base44 Payments has confirmed the money — from the
// payments webhook, and again from the admin queue if the recipient had no
// account at that moment. Nothing here reads a price or a term from a request:
// both were resolved and stored on the GiftMembership row when the checkout
// started, so a gift can never be granted for a term that was not paid for.

export const TERM_MONTHS: Record<string, number> = { monthly: 1, six_month: 6, yearly: 12 };

export const TERM_LABEL: Record<string, string> = {
  monthly: "one month",
  six_month: "six months",
  yearly: "one year",
};

// The day a term runs to, counted from the moment it starts.
export function giftPeriodEnd(term: string, from: Date = new Date()): string {
  const months = TERM_MONTHS[term] || 1;
  const end = new Date(from.getTime());
  const day = end.getDate();
  // Step through whole months with the day pinned to the 1st, then put the day
  // back — clamped to the shorter month, so a gift bought on the 31st runs to
  // the last day of the month it lands in instead of spilling into the next.
  end.setDate(1);
  end.setMonth(end.getMonth() + months);
  const lastDay = new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
  end.setDate(Math.min(day, lastDay));
  return end.toISOString();
}

function appUrl(): string {
  return Deno.env.get("WIX_CHECKOUT_APP_URL") || "https://accesslabsapps.com";
}

// A short transactional note telling the recipient where their membership is.
// Best effort: a refused email never fails the grant, because the access itself
// is already on the account.
async function tellRecipient(db: any, gift: any, email: string, periodEnd: string) {
  try {
    const plan = String(gift.planName || "a membership");
    const term = TERM_LABEL[String(gift.term)] || "the term you were given";
    const message = String(gift.giftMessage || "").trim();
    const until = periodEnd.slice(0, 10);
    await db.integrations.Core.SendEmail({
      to: email,
      subject: `A membership gift for you: ${plan}`,
      text: [
        `Someone has gifted you ${plan} on Access Labs Apps for ${term}, until ${until}.`,
        message ? `\nTheir message:\n${message}\n` : "",
        `Sign in with this email address and the membership is already on your account: ${appUrl()}/login`,
        "",
        "Access Labs Apps",
      ]
        .filter(Boolean)
        .join("\n"),
      html: `<div style="font-family:Nunito,Arial,sans-serif;color:#1c2b2b;line-height:1.6">
  <p>Someone has gifted you a membership on Access Labs Apps:</p>
  <p style="font-family:'Baloo 2',Arial,sans-serif;font-size:22px;color:#2e6b6b;margin:12px 0">${plan}</p>
  <p>It runs for ${term}, until ${until}.</p>
  ${message ? `<blockquote style="border-left:3px solid #e9a23b;margin:16px 0;padding:8px 0 8px 14px">${message.replace(/[<>&]/g, "")}</blockquote>` : ""}
  <p><a href="${appUrl()}/login" style="display:inline-block;background:#2e6b6b;color:#ffffff;padding:12px 22px;border-radius:16px;text-decoration:none;font-weight:700">Sign in and read</a></p>
  <p style="color:#5c6a6a;font-size:14px">Sign in with this same email address and the membership is already yours.</p>
</div>`,
      category: "transactional",
    });
  } catch (err) {
    console.error("giftMembership: recipient email not sent", err);
  }
}

// Grant the gift to the account that uses the recipient's address. Idempotent:
// a gift already granted, or a duplicate webhook delivery, changes nothing.
export async function grantGiftMembership(
  db: any,
  giftId: string
): Promise<{ granted: boolean; reason?: string }> {
  const gift = await db.entities.GiftMembership.get(giftId).catch(() => null);
  if (!gift) return { granted: false, reason: "gift not found" };
  if (gift.status === "granted") return { granted: true };
  // Only a confirmed payment may grant anything.
  if (gift.status !== "paid") return { granted: false, reason: "payment not confirmed" };

  const email = String(gift.recipientEmail || "").trim();
  if (!email) {
    await db.entities.GiftMembership.update(gift.id, {
      status: "failed",
      lastError: "the gift has no recipient address",
    });
    return { granted: false, reason: "no recipient address" };
  }

  const users = await db.entities.User.filter({ email }).catch(() => []);
  const recipient = (users ?? [])[0] || null;
  if (!recipient) {
    // A paid gift is never lost: it waits, and the admin queue can grant it the
    // moment that address has an account.
    await db.entities.GiftMembership.update(gift.id, {
      status: "paid",
      lastError: "No account uses this email yet — the membership is waiting for them to sign up.",
    });
    return { granted: false, reason: "no account for the recipient" };
  }

  const now = new Date();
  const months = TERM_MONTHS[String(gift.term)] || 1;

  // An open membership is extended rather than replaced, so a gift adds time on
  // top of what the recipient already has.
  const subs = await db.entities.UserSubscription.filter({ userId: recipient.id }).catch(() => []);
  const open = (subs ?? []).find(
    (s: any) =>
      s.status === "active" &&
      (!s.currentPeriodEnd || new Date(s.currentPeriodEnd).getTime() >= now.getTime())
  );
  let periodEnd: string;
  if (open) {
    const base = open.currentPeriodEnd ? new Date(open.currentPeriodEnd) : now;
    const from = base.getTime() > now.getTime() ? base : now;
    periodEnd = giftPeriodEnd(String(gift.term), from);
    await db.entities.UserSubscription.update(open.id, { currentPeriodEnd: periodEnd });
  } else {
    periodEnd = giftPeriodEnd(String(gift.term), now);
    await db.entities.UserSubscription.create({
      userId: recipient.id,
      planName: String(gift.planName || "Membership"),
      status: "active",
      startedDate: now.toISOString(),
      currentPeriodEnd: periodEnd,
      subscriptionId: null,
    });
  }

  // The club row the read-along unlocks from, kept alongside the subscription so
  // the gifted member is recognised by exactly the same check as a paying one.
  try {
    const accountEmail = String(recipient.email || email);
    const members = await db.entities.ClubMember.filter({ user_email: accountEmail });
    const existing = (members ?? [])[0];
    const payload = {
      user_email: accountEmail,
      license_key:
        existing?.license_key ||
        `ALC-${crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}`,
      plan: String(gift.planName || "Membership"),
      status: "active",
      last_checked: now.toISOString(),
    };
    if (existing) {
      await db.entities.ClubMember.update(existing.id, payload);
    } else {
      await db.entities.ClubMember.create(payload);
    }
  } catch (err) {
    console.error("giftMembership: club row not written", err);
  }

  await db.entities.GiftMembership.update(gift.id, {
    status: "granted",
    recipientUserId: recipient.id,
    grantedAt: now.toISOString(),
    periodEnd,
    lastError: "",
  });

  console.log("giftMembership: granted", { giftId: gift.id, recipient: recipient.id, months });
  await tellRecipient(db, gift, String(recipient.email || email), periodEnd);
  return { granted: true };
}