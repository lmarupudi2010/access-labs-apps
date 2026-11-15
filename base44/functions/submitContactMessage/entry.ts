import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { LIMITS, cleanText, isHoneypotFilled, readJsonBody, validateEmail } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";

// Public contact form. Validated server-side (email format, required fields,
// length caps, honeypot) and rate limited per IP before the message is stored
// with the service role. The entity's own create rule is admin-only, so this
// function is the only way a message can enter the inbox.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });
    if (isHoneypotFilled(body)) return Response.json({ ok: true, stored: false });

    const name = cleanText(body.name, LIMITS.name);
    const email = validateEmail(body.email);
    const subject = cleanText(body.subject, LIMITS.subject);
    const message = cleanText(body.message, LIMITS.message);

    if (!name) return Response.json({ error: "invalid_name" }, { status: 400 });
    if (!email) return Response.json({ error: "invalid_email" }, { status: 400 });
    if (message.length < LIMITS.messageMin) return Response.json({ error: "invalid_message" }, { status: 400 });

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "contact",
      windowMs: 60 * 60 * 1000,
      max: 5,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    await base44.asServiceRole.entities.ContactMessage.create({
      name,
      email,
      subject: subject || "Website enquiry",
      message,
      isRead: false,
    });

    // Also deliver the message to the business address saved in Admin > Site, so
    // a reply can be written from that mailbox. The recipient comes from the
    // stored setting, never from the caller. A mail failure never fails the
    // submission: the message is already stored in the admin inbox.
    try {
      const settings = await base44.asServiceRole.entities.SiteSetting.list("-created_date", 1);
      const to = validateEmail(settings?.[0]?.contactEmail);
      if (to) {
        const sent = await base44.asServiceRole.integrations.Core.SendEmail({
          to,
          subject: `Website message: ${subject || "Website enquiry"}`,
          text: [
            `From: ${name} <${email}>`,
            `Subject: ${subject || "Website enquiry"}`,
            "",
            message,
            "",
            "Reply to this message by writing to the sender's address above.",
          ].join("\n"),
          category: "transactional",
        });
        if (sent && sent.success === false) {
          console.error("submitContactMessage: notification email refused", sent.reason || sent);
        }
      } else {
        console.warn("submitContactMessage: no contact email saved in Site settings");
      }
    } catch (mailError) {
      console.error("submitContactMessage: notification email failed", mailError);
    }

    return Response.json({ ok: true, stored: true });
  } catch (error) {
    return internalError(error, "submitContactMessage");
  }
}