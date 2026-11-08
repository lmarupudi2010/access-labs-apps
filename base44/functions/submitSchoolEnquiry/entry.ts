import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText, isHoneypotFilled, readJsonBody, validateEmail } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { internalError } from "../../shared/internalError.ts";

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

    return Response.json({ ok: true });
  } catch (error) {
    console.error("submitSchoolEnquiry failed", error);
    return internalError(error, "submitSchoolEnquiry");
  }
}