import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { cleanText, readJsonBody, validateEmail } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";

// Counts a printable download and hands back the file link.
// A sheet flagged is_weekly_free or email_gated is only handed over to an
// address that is a stored, consented newsletter subscriber who has not
// unsubscribed; every other sheet downloads without asking for an email. The
// counter is incremented with the service role so no client can write the
// entity.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    const printableId = cleanText(body?.printableId, 64);
    if (!printableId) return Response.json({ error: "invalid_request" }, { status: 400 });

    const base44 = createClientFromRequest(req);
    const printable = await base44.entities.Printable.get(printableId).catch(() => null);
    if (!printable || !printable.isPublished) return Response.json({ error: "not_found" }, { status: 404 });

    const url = printable.downloadUrl || null;
    if (!url) return Response.json({ error: "no_file" }, { status: 404 });

    // The email gate: the file stays free, the address is the key. The address
    // must belong to a subscriber record that consented and has not since
    // unsubscribed — a fresh signup from the gate qualifies immediately.
    if (printable.is_weekly_free || printable.email_gated) {
      const email = validateEmail(body?.email);
      if (!email) return Response.json({ error: "email_required" }, { status: 403 });
      const subscribers = await base44.asServiceRole.entities.NewsletterSubscriber.filter(
        { email, consent: true },
        null,
        1
      );
      const subscriber = subscribers && subscribers[0];
      if (!subscriber || subscriber.status === "unsubscribed") {
        return Response.json({ error: "email_required" }, { status: 403 });
      }
    } else {
      const allowed = await checkIpRateLimit(base44, req, {
        prefix: "printable",
        windowMs: 60 * 60 * 1000,
        max: 120,
      });
      if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });
    }

    // The same visitor counts once per printable per day: the file still opens
    // every time, but a script can no longer inflate the published count.
    const counted = await checkIpRateLimit(base44, req, {
      prefix: `printable_count_${printableId}`,
      windowMs: 24 * 60 * 60 * 1000,
      max: 1,
    });
    if (!counted) {
      return Response.json({ ok: true, url, download_count: Number(printable.download_count || 0) });
    }

    const downloadCount = Number(printable.download_count || 0) + 1;
    await base44.asServiceRole.entities.Printable.update(printableId, { download_count: downloadCount });

    return Response.json({ ok: true, url, download_count: downloadCount });
  } catch (error) {
    return internalError(error, "recordPrintableDownload");
  }
}