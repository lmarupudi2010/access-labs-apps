import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText, isHoneypotFilled, readJsonBody, validateEmail } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { internalError } from "../../shared/internalError.ts";
import { upsertHubSpotContact } from "../../shared/hubspot.ts";

// Quote requests from /ForSchools and /schools. Contact name, school, email are
// required; teacher count, country, district, purchase-order details and notes
// are optional and length-clamped. The entity takes no client writes, each IP is
// capped and a honeypot drops bots.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });

    if (isHoneypotFilled(body)) return Response.json({ ok: true });

    const email = validateEmail(body.email);
    if (!email) return Response.json({ error: "invalid_email" }, { status: 400 });

    const name = cleanText(body.name, 80);
    const school = cleanText(body.school, 120);
    if (!name || !school) return Response.json({ error: "invalid_request" }, { status: 400 });

    const classSize = cleanText(body.classSize, 40);
    const message = cleanText(body.message, 4000);
    const source = cleanText(body.source, 40) || "for_schools";
    const district = cleanText(body.district, 120);
    const teacherCount = cleanText(body.teacherCount, 40);
    const country = cleanText(body.country, 60);
    const poReference = cleanText(body.poReference, 60);
    const poInvoiceRequired = body.poInvoiceRequired === true || body.poInvoiceRequired === "yes";

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "school_enquiry",
      windowMs: 60 * 60 * 1000,
      max: 10,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    await base44.asServiceRole.entities.SchoolEnquiry.create({
      name,
      school,
      email,
      class_size: classSize,
      message,
      source,
      district,
      teacher_count: teacherCount,
      country,
      po_invoice_required: poInvoiceRequired,
      po_reference: poReference,
    });

    // Add the teacher or school to the CRM as a contact, with the name, school
    // and country they gave. Best effort: the request is already stored, so a
    // CRM problem never fails the form.
    const [firstName, ...otherNames] = name.split(/\s+/);
    const synced = await upsertHubSpotContact(base44, {
      email,
      properties: {
        firstname: firstName,
        lastname: otherNames.join(" "),
        company: school,
        country,
        lifecyclestage: "lead",
      },
    });
    if (!synced) console.warn("submitSchoolEnquiry: HubSpot contact not synced", email);

    // Also deliver the request to the business address saved in Admin > Site, so
    // a quote can be answered from that mailbox. The recipient comes from the
    // stored setting, never from the caller. A mail failure never fails the
    // submission: the request is already stored in the admin list.
    try {
      const settings = await base44.asServiceRole.entities.SiteSetting.list("-created_date", 1);
      const to = validateEmail(settings?.[0]?.contactEmail);
      if (to) {
        const sent = await base44.asServiceRole.integrations.Core.SendEmail({
          to,
          subject: `School quote request: ${school}`,
          text: [
            `School: ${school}`,
            `District: ${district || "not given"}`,
            `Teachers: ${teacherCount || "not given"}`,
            `Country: ${country || "not given"}`,
            `Purchase order: ${
              poReference || (poInvoiceRequired ? "invoice required, no reference yet" : "not required")
            }`,
            classSize ? `Children covered: ${classSize}` : "",
            "",
            `From: ${name} <${email}>`,
            "",
            message || "No extra notes.",
            "",
            "Reply straight to the sender's address above.",
          ]
            .filter((line) => line !== "")
            .join("\n"),
          category: "transactional",
        });
        if (sent && sent.success === false) {
          console.error("submitSchoolEnquiry: notification email refused", sent.reason || sent);
        }
      } else {
        console.warn("submitSchoolEnquiry: no contact email saved in Site settings");
      }
    } catch (mailError) {
      console.error("submitSchoolEnquiry: notification email failed", mailError);
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("submitSchoolEnquiry failed", error);
    return internalError(error, "submitSchoolEnquiry");
  }
}