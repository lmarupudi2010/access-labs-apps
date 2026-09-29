// Counts a printable download. Downloading asks for no email — the counter is
// the only thing recorded. Printable rows are admin-write only, so the
// increment happens here with the service role; the caller is rate limited per
// IP and can only ever bump a published printable's count.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.52";
import { allowRequest, cleanLine } from "../../shared/publicFormGuard.ts";

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({} as any));

    if (!(await allowRequest(base44, req, { prefix: "printable_dl", windowMs: 10 * 60 * 1000, max: 40 }))) {
      return Response.json({ error: "Too many requests." }, { status: 429 });
    }

    const printableId = cleanLine(payload.printableId, 64);
    if (!printableId) return Response.json({ error: "Missing printable." }, { status: 400 });

    const printable = await base44.asServiceRole.entities.Printable.get(printableId).catch(() => null);
    if (!printable || !printable.isPublished) {
      return Response.json({ error: "Printable not found." }, { status: 404 });
    }

    const current = Number(printable.download_count || 0);
    await base44.asServiceRole.entities.Printable.update(printableId, {
      download_count: Number.isFinite(current) ? current + 1 : 1,
    });

    return Response.json({ ok: true, downloadCount: current + 1 });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}