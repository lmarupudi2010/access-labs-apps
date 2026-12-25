import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText, readJsonBody } from "../../shared/formValidation.ts";
import { internalError } from "../../shared/internalError.ts";

const PRINTABLE_TYPES = ["Printable", "SafetyPrintable"];

// The public side of the notes a printable collects. PrintableFeedback is
// admin-only to read, so this is the one door that shows a parent's note on the
// sheet's own page: only rows an admin has approved, only the four fields a
// visitor may see, and never a pending one. No account and no email is ever
// stored on a note, so nothing personal leaves here.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });

    const printableType = cleanText(body.printableType, 40) || "Printable";
    const printableId = cleanText(body.printableId, 64);
    if (!PRINTABLE_TYPES.includes(printableType) || !printableId) {
      return Response.json({ error: "invalid_request" }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const page = await base44.asServiceRole.entities.PrintableFeedback.filter(
      { printableType, printableId, status: "approved" },
      { sort: "-created_date", limit: 50 }
    );
    const rows = page?.items || [];

    const items = rows.map((row: any) => ({
      id: row.id,
      rating: Math.round(Number(row.rating) || 0),
      comment: String(row.howUsed || ""),
      name: String(row.name || ""),
      created_date: row.created_date || null,
    }));
    const total = items.reduce((sum, item) => sum + item.rating, 0);

    return Response.json({
      items,
      count: items.length,
      average: items.length ? Math.round((total / items.length) * 10) / 10 : 0,
    });
  } catch (error) {
    return internalError(error, "getPrintableFeedback");
  }
}