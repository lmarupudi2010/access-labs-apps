import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText, isHoneypotFilled, readJsonBody, validateEmail } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { internalError } from "../../shared/internalError.ts";

// Waitlist signup for a plan that is not open yet. The only public write path
// for WaitlistSignup: the address is re-validated on the server, the tier and
// source are length-clamped, a honeypot drops bots, and each IP is capped — the
// entity itself no longer accepts client writes.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });

    // Bots fill the hidden field. Answer as if it worked, store nothing.
    if (isHoneypotFilled(body)) return Response.json({ ok: true, stored: false });

    const email = validateEmail(body.email);
    if (!email) return Response.json({ error: "invalid_email" }, { status: 400 });

    // The tier key comes from the plan record, so it is clamped rather than
    // restricted to a fixed list; the source is a plain label for the admin view.
    const planTier = cleanText(body.planTier, 40);
    if (!planTier) return Response.json({ error: "invalid_request" }, { status: 400 });
    const source = cleanText(body.source, 40) || "shop_pricing";

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "waitlist",
      windowMs: 60 * 60 * 1000,
      max: 10,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const existing = await base44.asServiceRole.entities.WaitlistSignup.filter(
      { email, plan_tier: planTier },
      null,
      1
    );
    const alreadyRegistered = !!(existing && existing.length);
    if (!alreadyRegistered) {
      await base44.asServiceRole.entities.WaitlistSignup.create({
        email,
        plan_tier: planTier,
        source,
      });
    }

    return Response.json({ ok: true, stored: !alreadyRegistered, alreadyRegistered });
  } catch (error) {
    return internalError(error, "submitWaitlistSignup");
  }
}