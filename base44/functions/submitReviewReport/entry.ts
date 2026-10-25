import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText, isHoneypotFilled, readJsonBody } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { internalError } from "../../shared/internalError.ts";

const TARGET_TYPES = ["Book", "DigitalProduct", "App", "Printable", "SafetyPrintable"];

// "Report" under a review. The only public write path for ReviewReport: the
// referenced review id and target are required and clamped here, the reporter's
// own email is read from the session rather than trusted from the browser, a
// honeypot drops bots, and each IP is capped — the entity itself no longer
// accepts client writes.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });

    // Bots fill the hidden field. Answer as if it worked, store nothing.
    if (isHoneypotFilled(body)) return Response.json({ ok: true, stored: false });

    const reviewId = cleanText(body.reviewId, 64);
    const targetType = cleanText(body.targetType, 40);
    if (!reviewId || !TARGET_TYPES.includes(targetType)) {
      return Response.json({ error: "invalid_request" }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "review_report",
      windowMs: 60 * 60 * 1000,
      max: 10,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    // The reporter's address is taken from the session, never from the body, so
    // the stored row cannot be made to carry someone else's email.
    const user = await base44.auth.me().catch(() => null);

    const report = await base44.asServiceRole.entities.ReviewReport.create({
      review_id: reviewId,
      target_type: targetType,
      target_id: cleanText(body.targetId, 64),
      reviewer_name: cleanText(body.reviewerName, 80),
      reason: cleanText(body.reason, 4000),
      reported_by_email: user?.email || "",
    });

    return Response.json({ ok: true, id: report?.id || null });
  } catch (error) {
    return internalError(error, "submitReviewReport");
  }
}