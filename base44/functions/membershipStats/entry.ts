import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";

// Membership numbers for admins only. Everything is counted from the rows the
// payments webhook actually writes, so the view can never show a member that
// Base44 Payments did not create.
export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });

    const db = base44.asServiceRole;
    const now = Date.now();

    const [subs, purchases, members] = await Promise.all([
      db.entities.UserSubscription.list("-created_date", 500).catch(() => []),
      db.entities.Base44Purchase.filter({ status: "paid" }, "-created_date", 500).catch(() => []),
      db.entities.ClubMember.list("-created_date", 500).catch(() => []),
    ]);

    const planPurchases = (purchases || []).filter((p: any) =>
      String(p.productId || "").startsWith("plan:")
    );

    // Trial length comes from the plan each subscription was bought on.
    const planIds = [...new Set(planPurchases.map((p: any) => String(p.productId).split(":")[1]).filter(Boolean))];
    const plans = planIds.length
      ? await db.entities.Plans.filter({ id: { $in: planIds } }).catch(() => [])
      : [];
    const trialDaysFor = (purchase: any) => {
      const planId = String(purchase.productId).split(":")[1];
      const plan = (plans || []).find((p: any) => p.id === planId);
      return Math.max(0, Math.floor(Number(plan?.trial_days) || 0));
    };

    const trialEndOf = (purchase: any) => {
      const days = trialDaysFor(purchase);
      if (!days || !purchase.paidAt) return null;
      const end = new Date(purchase.paidAt);
      end.setDate(end.getDate() + days);
      return end;
    };

    const activeSubs = (subs || []).filter(
      (s: any) => s.status === "active" && (!s.currentPeriodEnd || new Date(s.currentPeriodEnd).getTime() >= now)
    );
    const trialing = activeSubs.filter((s: any) => {
      const purchase = planPurchases.find((p: any) => p.subscriptionId && p.subscriptionId === s.subscriptionId);
      const end = purchase ? trialEndOf(purchase) : null;
      return !!end && end.getTime() > now;
    });
    const trialsStarted = planPurchases.filter((p: any) => trialDaysFor(p) > 0);
    const cancellations = (subs || []).filter((s: any) => s.status === "expired" || s.status === "cancelled");
    // A trial "converted" when its trial window has passed and the membership is still active.
    const converted = trialsStarted.filter((p: any) => {
      const end = trialEndOf(p);
      if (!end || end.getTime() > now) return false;
      return activeSubs.some(
        (s: any) => (p.subscriptionId && s.subscriptionId === p.subscriptionId) || s.userId === p.appUserId
      );
    });

    const rows = (subs || []).slice(0, 200).map((s: any) => {
      const purchase = planPurchases.find((p: any) => p.subscriptionId && p.subscriptionId === s.subscriptionId);
      const end = purchase ? trialEndOf(purchase) : null;
      const isTrial = !!end && end.getTime() > now;
      return {
        id: s.id,
        email: (members || []).find((m: any) => m.user_email && s.userId && m.userId === s.userId)?.user_email || null,
        plan: s.planName || purchase?.productName || "Membership",
        status: s.status === "active" ? (isTrial ? "trial" : "active") : "ended",
        startedAt: purchase?.paidAt || s.startedDate || s.created_date || null,
        trialEndsAt: isTrial ? end.toISOString() : null,
        amount: purchase ? Number(purchase.amount) || null : null,
      };
    });

    return Response.json({
      kpis: {
        activeMembers: activeSubs.length,
        trialsRunning: trialing.length,
        trialsStarted: trialsStarted.length,
        trialsConverted: converted.length,
        trialToPaidRate: trialsStarted.length
          ? Math.round((converted.length / trialsStarted.length) * 100)
          : null,
        cancellations: cancellations.length,
        paidPlanPurchases: planPurchases.length,
      },
      rows,
    });
  } catch (error: any) {
    console.error("membershipStats failed", error);
    return Response.json({ error: error?.message || "Could not load membership stats" }, { status: 500 });
  }
}