import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";

// Emails the "your trial ends in 3 days" notice. It reads only the records
// Base44 Payments wrote — a paid plan purchase plus that plan's trial length —
// so it can only ever mail someone who is genuinely in a trial.
//
// Runs from the "Trial Ending Reminder" workflow as its admin creator, so the
// admin check below is what stops anyone else calling the endpoint.
//
// Idempotent per run by construction: it selects trials whose end date is
// exactly 3 days away, so the daily run mails each trial member once.
const DAY_MS = 24 * 60 * 60 * 1000;

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });

    const db = base44.asServiceRole;
    const now = Date.now();

    const purchases = await db.entities.Base44Purchase.filter({ status: "paid" }, "-created_date", 300).catch(() => []);
    const planPurchases = (purchases || []).filter((p: any) => String(p.productId || "").startsWith("plan:"));
    const planIds = [...new Set(planPurchases.map((p: any) => String(p.productId).split(":")[1]).filter(Boolean))];
    const plans = planIds.length
      ? await db.entities.Plans.filter({ id: { $in: planIds } }).catch(() => [])
      : [];

    const due: any[] = [];
    for (const purchase of planPurchases) {
      const planId = String(purchase.productId).split(":")[1];
      const plan = (plans || []).find((p: any) => p.id === planId);
      const trialDays = Math.max(0, Math.floor(Number(plan?.trial_days) || 0));
      if (!trialDays || !purchase.paidAt) continue;
      const end = new Date(purchase.paidAt);
      end.setDate(end.getDate() + trialDays);
      const daysLeft = Math.round((end.getTime() - now) / DAY_MS);
      if (daysLeft !== 3) continue;
      due.push({ purchase, plan, end });
    }

    const results: any[] = [];
    // Batches of six: the worker holds a limited number of connections.
    for (let i = 0; i < due.length; i += 6) {
      const batch = due.slice(i, i + 6);
      const settled = await Promise.allSettled(
        batch.map(async ({ purchase, plan, end }) => {
          let recipient: string | null = null;
          let firstName = "there";
          if (purchase.appUserId) {
            const owner = await db.entities.User.get(purchase.appUserId).catch(() => null);
            if (owner?.email) {
              recipient = String(owner.email);
              firstName = String(owner.full_name || "").split(" ")[0] || "there";
            }
          }
          if (!recipient && purchase.buyerEmail) recipient = String(purchase.buyerEmail);
          if (!recipient) return { to: null, sent: false, reason: "no recipient" };

          const res = await base44.asServiceRole.integrations.Core.SendEmail({
            to: recipient,
            template_name: "TrialEnding",
            category: "transactional",
            variables: {
              first_name: firstName,
              plan_name: String(plan?.name || purchase.productName || "membership"),
              trial_end_date: end.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
              price: `$${Number(purchase.amount || 0).toFixed(2)}`,
            },
          });
          return { to: recipient, sent: !!(res && res.success !== false), result: res };
        })
      );
      for (const entry of settled) {
        results.push(entry.status === "fulfilled" ? entry.value : { sent: false, error: String(entry.reason) });
      }
    }

    console.log("sendTrialReminders: done", { due: due.length, results });
    return Response.json({ due: due.length, results });
  } catch (error: any) {
    console.error("sendTrialReminders failed", error);
    return Response.json({ error: error?.message || "Could not send trial reminders" }, { status: 500 });
  }
}