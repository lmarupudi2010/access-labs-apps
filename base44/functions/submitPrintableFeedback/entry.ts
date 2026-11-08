import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText, isHoneypotFilled, readJsonBody } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { internalError } from "../../shared/internalError.ts";

const PRINTABLE_TYPES = ["Printable", "SafetyPrintable"];

// The public feedback form under a printable. Teachers may not hold an account,
// so this is the one open write path for PrintableFeedback: the sheet is looked
// up server-side (an unknown id is rejected), the rating and both text fields
// are bounded here, a honeypot drops bots and each IP is capped. The entity
// itself takes no client writes.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });

    // Bots fill the hidden field. Answer as if it worked, store nothing.
    if (isHoneypotFilled(body)) return Response.json({ ok: true, stored: false });

    const printableType = cleanText(body.printableType, 40);
    const printableId = cleanText(body.printableId, 64);
    const rating = Number(body.rating);
    const howUsed = cleanText(body.howUsed, 1500);
    const name = cleanText(body.name, 60);

    if (!PRINTABLE_TYPES.includes(printableType) || !printableId) {
      return Response.json({ error: "invalid_request" }, { status: 400 });
    }
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return Response.json({ error: "rating_required" }, { status: 400 });
    }
    if (howUsed.length < 10) {
      return Response.json({ error: "how_used_required" }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);

    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "printable_feedback",
      windowMs: 60 * 60 * 1000,
      max: 12,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const sheet =
      printableType === "SafetyPrintable"
        ? await base44.asServiceRole.entities.SafetyPrintable.get(printableId).catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)))
        : await base44.asServiceRole.entities.Printable.get(printableId).catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)));

    if (!sheet) return Response.json({ error: "not_found" }, { status: 404 });

    const feedback = await base44.asServiceRole.entities.PrintableFeedback.create({
      printableType,
      printableId,
      printableTitle: String(sheet.title || ""),
      rating: Math.round(rating),
      howUsed,
      name,
      status: "pending",
    });

    console.log(
      "submitPrintableFeedback: saved=" + feedback?.id + " type=" + printableType + " printable=" + printableId + " rating=" + Math.round(rating)
    );

    return Response.json({ ok: true, id: feedback?.id || null });
  } catch (error) {
    return internalError(error, "submitPrintableFeedback");
  }
}