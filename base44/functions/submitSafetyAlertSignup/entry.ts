import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { cleanText, isHoneypotFilled, readJsonBody, validateEmail } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";

// Public opt-in for timely safety alerts and seasonal preparedness tips on the
// Safety Corner. Same guards as the newsletter path: email format, explicit
// consent, at least one topic, clamped lengths, a honeypot and per-IP rate
// limiting. The record is written with the service role — the entity itself
// accepts no client writes.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });

    // Bots fill the hidden field. Answer as if it worked, store nothing.
    if (isHoneypotFilled(body)) return Response.json({ ok: true, stored: false });

    const email = validateEmail(body.email);
    if (!email) return Response.json({ error: "invalid_email" }, { status: 400 });
    if (body.consent !== true) return Response.json({ error: "consent_required" }, { status: 400 });

    const wantsAlerts = body.wants_alerts !== false;
    const wantsSeasonalTips = body.wants_seasonal_tips !== false;
    if (!wantsAlerts && !wantsSeasonalTips) {
      return Response.json({ error: "no_topics" }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "safety-alerts",
      windowMs: 60 * 60 * 1000,
      max: 5,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const countryCode = (cleanText(body.country_code, 8) || "OTHER").toUpperCase();
    const fields = {
      email,
      country_code: countryCode,
      country_label: cleanText(body.country_label, 80),
      hemisphere: body.hemisphere === "south" ? "south" : "north",
      region: cleanText(body.region, 80),
      wants_alerts: wantsAlerts,
      wants_seasonal_tips: wantsSeasonalTips,
      consent: true,
    };

    const existing = await base44.asServiceRole.entities.SafetyAlertSignup.filter(
      { email },
      null,
      1
    );
    const alreadySubscribed = !!(existing && existing.length);

    if (alreadySubscribed) {
      await base44.asServiceRole.entities.SafetyAlertSignup.update(existing[0].id, fields);
    } else {
      await base44.asServiceRole.entities.SafetyAlertSignup.create(fields);
    }

    return Response.json({ ok: true, stored: !alreadySubscribed, alreadySubscribed });
  } catch (error) {
    return internalError(error, "submitSafetyAlertSignup");
  }
}