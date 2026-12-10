import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { grantGiftMembership } from "../../shared/giftMembership.ts";
import { internalError } from "../../shared/internalError.ts";

// Grants a paid membership gift that is still waiting on its recipient.
//
// The payments webhook grants a gift the moment the money is confirmed. A gift
// whose recipient had no account at that moment is kept as "paid", and this is
// the one way an admin can finish it once that address has signed up. Admin only:
// it writes a membership, so it must never be callable by the browser generally.
export default async function (req: Request) {
  try {
    if (req.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
    }
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const giftId = String(body.giftId || "").trim();
    if (!giftId) return Response.json({ error: "giftId is required" }, { status: 400 });

    const result = await grantGiftMembership(base44.asServiceRole, giftId);
    return Response.json(result);
  } catch (error) {
    console.error("grantGiftMembership failed", error);
    return internalError(error, "grantGiftMembership");
  }
}