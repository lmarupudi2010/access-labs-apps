import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { cleanText, isHoneypotFilled, readJsonBody, validateEmail } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { BAND_LABELS, INITIAL_STAGE, isAgeBand, resolveStarter, tagsFor } from "../../shared/ageStarters.ts";
import { upsertHubSpotContact } from "../../shared/hubspot.ts";

// Public newsletter signup. The only public write path for subscribers:
// email format, explicit consent, length limits, a honeypot, and per-IP rate
// limiting are all enforced here, and the record is created with the service
// role (the entity itself no longer accepts client writes).
//
// Asks for an email address and an optional age band — never anything about a
// child. The record starts as `pending` (double opt-in) and a confirmation link
// is emailed; the four-step welcome series is driven by the tags written here.
// The free starter is returned immediately so the visitor can use it either way.
const SOURCES = ["home", "shop", "blog", "book-end", "checkout", "read-along", "printable", "footer"];
const FALLBACK_APP_URL = "https://safe-haven-labs.base44.app";

function appOrigin(req: Request): string {
  const header = req.headers.get("x-base44-app-url");
  const base = header || process.env.WIX_CHECKOUT_APP_URL || FALLBACK_APP_URL;
  return String(base).replace(/\/+$/, "");
}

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

    const band = isAgeBand(body.age_band) ? body.age_band : "";
    const source = SOURCES.includes(cleanText(body.source, 24)) ? cleanText(body.source, 24) : "footer";
    const tags = tagsFor(band, source);

    // De-duplicated on the address: `email` is stored lowercase, so one record
    // per address. A returning visitor's tags, band and stage move; nothing is
    // created twice.
    const existingRows = await base44.asServiceRole.entities.NewsletterSubscriber.filter({ email }, null, 1);
    const existing = existingRows && existingRows[0];
    const alreadySubscribed = !!existing;
    const alreadyConfirmed = !!existing && existing.status === "confirmed";
    const token = (existing && existing.confirm_token) || crypto.randomUUID().replace(/-/g, "");
    // Re-subscribing after an unsubscribe starts a fresh confirmation.
    const status = alreadyConfirmed ? "confirmed" : "pending";
    const now = new Date().toISOString();

    if (!existing) {
      await base44.asServiceRole.entities.NewsletterSubscriber.create({
        email,
        age_band: band || undefined,
        source,
        tags,
        status,
        double_opt_in: status,
        sequence_stage: INITIAL_STAGE,
        consent_at: now,
        confirm_token: token,
        consent: true,
      });
    } else {
      const merged = Array.from(new Set([...(existing.tags || []), ...tags]));
      await base44.asServiceRole.entities.NewsletterSubscriber.update(existing.id, {
        age_band: band || existing.age_band || undefined,
        source,
        tags: merged,
        consent: true,
        consent_at: existing.consent_at || now,
        status,
        double_opt_in: status,
        // The stage already reached is never rewound by a second signup.
        sequence_stage: existing.sequence_stage || INITIAL_STAGE,
        confirm_token: token,
      });
    }

    // The same address goes into the connected HubSpot account, so updates can be
    // sent from the CRM. A CRM problem is logged and never blocks the signup.
    const hubspotSynced = await upsertHubSpotContact(base44, { email });

    // Confirmation email. A refused send (unverified domain, unsubscribed,
    // bounced) is logged, never retried in a loop, and the freebie still shows.
    let confirmationSent = false;
    if (!alreadyConfirmed) {
      try {
        const confirmUrl = `${appOrigin(req)}/confirm-subscription?token=${encodeURIComponent(token)}`;
        const sent = await base44.asServiceRole.integrations.Core.SendEmail({
          to: email,
          template_name: "NewsletterConfirm",
          category: "transactional",
          variables: {
            confirm_url: confirmUrl,
            band_label: band ? BAND_LABELS[band] : "your child",
          },
        });
        confirmationSent = !(sent && sent.success === false);
        if (sent && sent.success === false) {
          console.log("submitNewsletter: confirmation email not sent", sent.reason || "unknown");
        }
      } catch (error: any) {
        console.log("submitNewsletter: confirmation email failed", error?.message || String(error));
      }
    }

    const starter = band ? await resolveStarter(base44, band) : null;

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
      alreadyConfirmed,
      confirmationSent,
      hubspotSynced,
      band,
      starter,
      weeklyPrintable: item
        ? { id: item.id, title: item.title, path: `/Catalog/Printables/${item.id}` }
        : null,
    });
  } catch (error) {
    return internalError(error, "submitNewsletter");
  }
}