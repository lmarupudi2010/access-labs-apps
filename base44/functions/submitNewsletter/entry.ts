import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { cleanText, isHoneypotFilled, readJsonBody, validateEmail } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";

// Public newsletter signup. The only public write path for subscribers:
// email format, explicit consent, length limits, a honeypot, and per-IP rate
// limiting are all enforced here, and the record is created with the service
// role (the entity itself no longer accepts client writes).
// Returns the week's free printable so the link can be shown immediately.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });

    // Bots fill the hidden field. Answer as if it worked, store nothing.
    if (isHoneypotFilled(body)) return Response.json({ ok: true, stored: false });

    const email = validateEmail(body.email);
    if (!email) return Response.json({ error: "invalid_email" }, { status: 400 });
    if (body.consent !== true) return Response.json({ error: "consent_required" }, { status: 400 });

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "newsletter",
      windowMs: 60 * 60 * 1000,
      max: 8,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const existing = await base44.asServiceRole.entities.NewsletterSubscriber.filter({ email }, null, 1);
    const alreadySubscribed = !!(existing && existing.length);

    if (!alreadySubscribed) {
      const role = ["parent", "teacher", "other"].includes(body.role) ? body.role : undefined;
      await base44.asServiceRole.entities.NewsletterSubscriber.create({
        email,
        first_name: cleanText(body.first_name, 60),
        role,
        consent: true,
      });
    }

    const weekly = await base44.asServiceRole.entities.Printable.filter(
      { is_weekly_free: true, isPublished: true },
      null,
      1
    );
    const item = weekly && weekly[0];
    return Response.json({
      ok: true,
      stored: !alreadySubscribed,
      alreadySubscribed,
      weeklyPrintable: item
        ? { id: item.id, title: item.title, url: item.pdf_file || item.downloadUrl || null }
        : null,
    });
  } catch (error) {
    return internalError(error, "submitNewsletter");
  }
}