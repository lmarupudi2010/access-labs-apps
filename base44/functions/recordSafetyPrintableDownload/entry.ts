import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

const VARIANTS = ["a4_colour", "a4_bw", "letter_colour", "letter_bw"];

// Counts a real download and hands back the file's URL. Public and free — the
// service role is used only to read one record and write its download counters
// for signed-out visitors, and nothing else from the record is returned.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    const printableId = String(body?.printableId || "").trim();
    const variant = String(body?.variant || "").trim();
    if (!printableId || !VARIANTS.includes(variant)) {
      return Response.json({ error: "invalid_request" }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const record = await base44.asServiceRole.entities.SafetyPrintable.get(printableId).catch(() => null);
    if (!record || record.status !== "published") {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const url = record[`pdf_${variant}`];
    if (!url) return Response.json({ error: "unavailable" }, { status: 404 });

    const counts: Record<string, number> = { ...(record.variant_downloads || {}) };
    counts[variant] = Number(counts[variant] || 0) + 1;
    const total = Number(record.download_count || 0) + 1;

    await base44.asServiceRole.entities.SafetyPrintable.update(record.id, {
      download_count: total,
      variant_downloads: counts,
    });

    return Response.json({ url, download_count: total, variant_downloads: counts });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}