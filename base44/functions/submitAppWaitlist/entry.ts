import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText, isHoneypotFilled, readJsonBody, validateEmail } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { internalError } from "../../shared/internalError.ts";

// Waitlist signup for an app (the form on /Apps/<id>). The only public write
// path for AppWaitlist: the address is re-validated server-side, the app name
// comes from the App record itself rather than the browser, a honeypot drops
// bots, and each IP is capped. The entity stays admin-only.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });

    if (isHoneypotFilled(body)) return Response.json({ ok: true, stored: false });

    const email = validateEmail(body.email);
    if (!email) return Response.json({ error: "invalid_email" }, { status: 400 });

    const appId = cleanText(body.appId, 60);
    if (!appId) return Response.json({ error: "invalid_request" }, { status: 400 });

    // The form asks for one of the site's age bands and nothing more. An exact age
    // is still accepted, and converted to its band, so an older form or a stored
    // exact age can never put a precise birth year in the record.
    const AGE_BANDS = ["3-5", "6-8", "9-12"];
    const bandRaw = cleanText(body.ageBand, 10);
    const legacyAge = Number(body.childAge);
    let ageBand: string | null = AGE_BANDS.includes(bandRaw) ? bandRaw : null;
    if (!ageBand && Number.isFinite(legacyAge) && legacyAge > 0) {
      const age = Math.round(legacyAge);
      if (age <= 5) ageBand = "3-5";
      else if (age <= 8) ageBand = "6-8";
      else if (age <= 12) ageBand = "9-12";
    }
    const source = cleanText(body.source, 40) || "app_page";

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "app_waitlist",
      windowMs: 60 * 60 * 1000,
      max: 10,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const app = await base44.asServiceRole.entities.App
      .get(appId)
      .catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)));
    if (!app) return Response.json({ error: "not_found" }, { status: 404 });

    const existing = await base44.asServiceRole.entities.AppWaitlist.filter(
      { email, appId },
      null,
      1
    );
    const alreadyRegistered = !!(existing && existing.length);
    if (!alreadyRegistered) {
      await base44.asServiceRole.entities.AppWaitlist.create({
        email,
        appId,
        appName: cleanText(app.name, 120),
        age_band: ageBand || undefined,
        source,
      });
    }

    return Response.json({ ok: true, stored: !alreadyRegistered, alreadyRegistered });
  } catch (error) {
    console.error("submitAppWaitlist failed", error);
    return internalError(error, "submitAppWaitlist");
  }
}