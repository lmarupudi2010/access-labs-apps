import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { cleanText, readJsonBody } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { resolveStarter } from "../../shared/ageStarters.ts";

// The second half of double opt-in: the visitor clicks the link in the
// confirmation email, the page at /confirm-subscription posts the token here,
// and only then is the subscriber marked confirmed — so the welcome series is
// only ever sent to an address its owner actually controls.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    const token = cleanText(body && body.token, 80);
    if (!token) return Response.json({ error: "missing_token" }, { status: 400 });

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "newsletter-confirm",
      windowMs: 60 * 60 * 1000,
      max: 30,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const rows = await base44.asServiceRole.entities.NewsletterSubscriber.filter(
      { confirm_token: token },
      null,
      1
    );
    const row = rows && rows[0];
    if (!row) return Response.json({ ok: false, error: "invalid_token" }, { status: 404 });

    const alreadyConfirmed = row.status === "confirmed";
    if (!alreadyConfirmed) {
      const tags = Array.from(new Set([...(row.tags || []), "welcome-sequence"]));
      await base44.asServiceRole.entities.NewsletterSubscriber.update(row.id, {
        status: "confirmed",
        double_opt_in: "confirmed",
        confirmed_at: new Date().toISOString(),
        tags,
        consent: true,
      });
    }

    const starter = row.age_band ? await resolveStarter(base44, row.age_band) : null;

    return Response.json({
      ok: true,
      alreadyConfirmed,
      band: row.age_band || "",
      starter,
    });
  } catch (error) {
    return internalError(error, "confirmNewsletter");
  }
}