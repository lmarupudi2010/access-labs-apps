import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { isCurrentPlan, loadCurrentPlanNames } from "../../shared/currentPlans.js";
import { claimAwaitingPurchases } from "../../shared/purchaseFulfillment.js";

// The single "is member" check for the whole app. Everything below is decided
// from the records Base44 Payments writes — UserSubscription (granted by the
// payments webhook on an approved order, including a trial) and the plan record
// that was actually bought. Nothing here trusts the browser, and no user-editable
// profile field can make someone a member.
//
// status: guest | none | trialing | active | ended
export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ signedIn: false, isMember: false, status: "guest" });
    }

    const db = base44.asServiceRole;
    const now = Date.now();
    const email = String(user.email || "").toLowerCase();

    // A payment made before this account existed is held until its email signs in; granting it
    // here means the membership shows up the first time the buyer is seen.
    await claimAwaitingPurchases(db, user).catch((err: any) => console.error("verifyMembership: claim failed", err));

    const [subs, currentPlans] = await Promise.all([
      db.entities.UserSubscription.filter({ userId: user.id }).catch(() => []),
      loadCurrentPlanNames(db),
    ]);
    // A row on a retired plan reads as ended: it no longer makes anyone a member.
    const active = (subs || []).find(
      (s: any) =>
        s.status === "active" &&
        (!s.currentPeriodEnd || new Date(s.currentPeriodEnd).getTime() >= now) &&
        isCurrentPlan(s.planName, currentPlans)
    );

    // The paid purchase row that carries the plan, plan term and the moment the
    // subscription started — the only place the trial length can be read back from.
    const [byUser, byEmail] = await Promise.all([
      db.entities.Base44Purchase.filter({ appUserId: user.id, status: "paid" }).catch(() => []),
      email
        ? db.entities.Base44Purchase.filter({ buyerEmail: user.email, status: "paid" }).catch(() => [])
        : Promise.resolve([]),
    ]);
    const mine = [...(byUser || []), ...(byEmail || [])].filter(
      (p: any, i: number, all: any[]) => all.findIndex((x) => x.id === p.id) === i
    );
    const planPurchases = mine
      .filter((p: any) => String(p.productId || "").startsWith("plan:"))
      .sort((a: any, b: any) => String(b.paidAt || "").localeCompare(String(a.paidAt || "")));
    const latest = planPurchases[0] || null;

    let planName = latest?.productName || active?.planName || null;
    let term: string | null = null;
    let trialDays = 0;
    let trialEndsAt: string | null = null;
    let priceAmount: number | null = null;
    let currency = "USD";

    if (latest) {
      const parts = String(latest.productId).split(":");
      term = parts[2] || null;
      const planId = parts[1];
      const plan = planId
        ? await db.entities.Plans.get(planId).catch((e: any) => (e.status === 404 ? null : Promise.reject(e)))
        : null;
      trialDays = Math.max(0, Math.floor(Number(plan?.trial_days) || 0));
      priceAmount = Number(latest.amount) || null;
      currency = String(latest.currency || "USD").toUpperCase();
      if (trialDays > 0 && latest.paidAt) {
        const end = new Date(latest.paidAt);
        end.setDate(end.getDate() + trialDays);
        trialEndsAt = end.toISOString();
      }
    }

    const trialing = !!trialEndsAt && new Date(trialEndsAt).getTime() > now;
    const status = active ? (trialing ? "trialing" : "active") : subs && subs.length > 0 ? "ended" : "none";

    // What this app itself recorded for this member — date, amount and plan. These
    // are the app's own receipts, not the payment provider's tax invoices.
    const invoices = mine
      .filter((p: any) => p.status === "paid")
      .sort((a: any, b: any) => String(b.paidAt || b.created_date).localeCompare(String(a.paidAt || a.created_date)))
      .slice(0, 24)
      .map((p: any) => ({
        id: p.id,
        date: p.paidAt || p.created_date || null,
        label: p.productName || p.productId,
        amount: Number(p.amount) || 0,
        currency: String(p.currency || "USD").toUpperCase(),
      }));

    return Response.json({
      signedIn: true,
      isMember: !!active,
      status,
      planName,
      term,
      trialDays,
      trialEndsAt,
      startedAt: latest?.paidAt || active?.startedDate || null,
      priceAmount,
      currency,
      invoices,
      subscriptionId: active?.subscriptionId || null,
      autoRenews: active ? !active.cancelRequestedAt : false,
      accessEndsAt: active?.currentPeriodEnd || null,
    });
  } catch (error: any) {
    console.error("verifyMembership failed", error);
    return Response.json({ error: error?.message || "Could not check membership" }, { status: 500 });
  }
}