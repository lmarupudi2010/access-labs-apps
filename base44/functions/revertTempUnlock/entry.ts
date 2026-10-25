import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { internalError } from "../../shared/internalError.ts";
import { isPlatformAuthorized } from "../../shared/functionAuth.ts";

// Reverts a temporary book unlock by deleting all BookEntitlement records
// tagged with the given purchaseId. Called by a one-time scheduled workflow
// or manually by an admin. Authorization: an authenticated admin identity is
// required (shared/functionAuth.ts) — request headers cannot authorize this.
// - { tag: "temp_unlock_20260927" } → deletes all entitlements with that purchaseId.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const authorized = await isPlatformAuthorized(req, base44);
    if (!authorized) return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const tag = body.tag;
    if (!tag) return Response.json({ error: 'tag required' }, { status: 400 });

    const existing = await base44.asServiceRole.entities.BookEntitlement.filter({ purchaseId: tag });
    const ids = (existing || []).map((e) => e.id);
    if (ids.length === 0) return Response.json({ ok: true, deleted: 0 });

    await base44.asServiceRole.entities.BookEntitlement.deleteMany({ purchaseId: tag });
    return Response.json({ ok: true, deleted: ids.length });
  } catch (error) {
    return internalError(error, "revertTempUnlock");
  }
}