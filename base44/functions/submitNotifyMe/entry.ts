import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText, isHoneypotFilled, readJsonBody, validateEmail } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { internalError } from "../../shared/internalError.ts";

// "Notify me" behind an unlaunched product or app. The only public write path
// for Subscriber: the address and the title are validated and length-clamped
// here, a honeypot drops bots, and each IP is capped — the entity itself no
// longer accepts client writes, so a script cannot fill the admin list.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });

    // Bots fill the hidden field. Answer as if it worked, store nothing.
    if (isHoneypotFilled(body)) return Response.json({ ok: true, stored: false });

    const email = validateEmail(body.email);
    if (!email) return Response.json({ error: "invalid_email" }, { status: 400 });

    const productTitle = cleanText(body.productTitle, 120);
    if (!productTitle) return Response.json({ error: "invalid_request" }, { status: 400 });

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "notify_me",
      windowMs: 60 * 60 * 1000,
      max: 10,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const existing = await base44.asServiceRole.entities.Subscriber.filter(
      { email, product_title: productTitle },
      null,
      1
    );
    const alreadyRegistered = !!(existing && existing.length);
    if (!alreadyRegistered) {
      await base44.asServiceRole.entities.Subscriber.create({
        email,
        product_title: productTitle,
      });
    }

    return Response.json({ ok: true, stored: !alreadyRegistered, alreadyRegistered });
  } catch (error) {
    return internalError(error, "submitNotifyMe");
  }
}