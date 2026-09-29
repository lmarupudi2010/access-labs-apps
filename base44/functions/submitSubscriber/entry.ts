// Public endpoint for the newsletter signup and the email-gated weekly free
// printable. Only the subscriber's own email, optional first name / role /
// child age band and consent are stored — never any child data. Every field is
// validated and length-capped here, the honeypot is checked, and the caller is
// rate limited per IP before anything is written.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.52";
import {
  allowRequest,
  cleanLine,
  honeypotTripped,
  normaliseEmail,
} from "../../shared/publicFormGuard.ts";
import { createGrant, emailHash } from "../../shared/printableGrants.ts";

const ROLES = ["parent", "teacher", "other"];
const AGE_BANDS = ["3-4", "5-6", "7-8", "9-10"];

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({} as any));

    if (!(await allowRequest(base44, req, { prefix: "subscribe", windowMs: 10 * 60 * 1000, max: 6 }))) {
      return Response.json({ error: "Too many requests. Please try again in a few minutes." }, { status: 429 });
    }
    // Bot: answer politely, store nothing, hand out no link.
    if (honeypotTripped(payload)) return Response.json({ ok: true, stored: false });

    const email = normaliseEmail(payload.email);
    if (!email) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
    if (payload.consent !== true) {
      return Response.json(
        { error: "Please tick the box so we know you would like the free printable." },
        { status: 400 }
      );
    }

    const role = cleanLine(payload.role, 20);
    const ageRange = cleanLine(payload.childAgeRange, 12);
    const record: Record<string, unknown> = { email, consent: true };
    const firstName = cleanLine(payload.firstName, 60);
    if (firstName) record.first_name = firstName;
    if (ROLES.includes(role)) record.role = role;
    if (AGE_BANDS.includes(ageRange)) record.child_age_range = ageRange;

    const existing = await base44.asServiceRole.entities.NewsletterSubscriber.filter({ email }, null, 1);
    const alreadySubscribed = !!(existing && existing[0]);
    if (!alreadySubscribed) {
      await base44.asServiceRole.entities.NewsletterSubscriber.create(record);
    }

    // The email-gated weekly printable: hand back its PDF link immediately,
    // backed by a server-side grant so the link cannot simply be guessed.
    let weekly: any = null;
    if (payload.claimWeekly === true) {
      const rows = await base44.asServiceRole.entities.Printable.filter(
        { is_weekly_free: true, isPublished: true },
        "-updated_date",
        1
      );
      const printable = rows && rows[0];
      if (printable) {
        const uploaded = cleanLine(printable.pdf_file, 500);
        let fileUrl = uploaded;
        if (!uploaded) {
          // Relative link: resolved against the site the visitor is already on,
          // so it works on the base44 domain and on any custom domain.
          const hash = await emailHash(email);
          await createGrant(base44, printable.id, hash);
          fileUrl = `/functions/generatePrintablePdf?id=${encodeURIComponent(printable.id)}&k=${encodeURIComponent(
            hash
          )}`;
        }
        weekly = {
          id: printable.id,
          title: cleanLine(printable.title, 160),
          description: cleanLine(printable.description, 400),
          fileUrl,
        };
      }
    }

    return Response.json({ ok: true, stored: !alreadySubscribed, alreadySubscribed, weekly });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}