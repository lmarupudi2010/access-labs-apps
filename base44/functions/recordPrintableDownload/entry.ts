import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { cleanText, readJsonBody } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { resolveDownload } from "../../shared/protectedDownload.ts";
import { logPrintableDownload } from "../../shared/downloadSheet.ts";

// Counts a printable download and hands back the file link, but only to a
// caller the shared download rule allows (base44/shared/downloadAccess.js): a
// free read-along book's printable, Family Plus, the book's own entitlement for
// a complete-book file, or an admin. Anyone else gets 403 with the preview
// pictures, and a free try-it file on the Free Samples shelf also carries its
// first page or two for a visitor with no account. The counter is incremented
// with the service role so no client can write the entity.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    const printableId = cleanText(body?.printableId, 64);
    if (!printableId) return Response.json({ error: "invalid_request" }, { status: 400 });

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "printable",
      windowMs: 60 * 60 * 1000,
      max: 120,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const user = await base44.auth.me().catch(() => null);
    const result = await resolveDownload(base44, user, "printable", printableId);
    if (result.status === 404) return Response.json({ error: result.body.reason }, { status: 404 });
    if (!result.body.allowed) {
      return Response.json({ error: "sample_only", ...result.body }, { status: 403 });
    }
    const url = result.body.url;

    const printable = await base44.asServiceRole.entities.Printable.get(printableId).catch(() => null);
    const current = Number(printable?.download_count || 0);

    // The same visitor counts once per printable per day: the file still opens
    // every time, but a script can no longer inflate the published count.
    const counted = await checkIpRateLimit(base44, req, {
      prefix: `printable_count_${printableId}`,
      windowMs: 24 * 60 * 60 * 1000,
      max: 1,
    });
    if (!counted) {
      return Response.json({ ok: true, url, download_count: current });
    }

    const downloadCount = current + 1;
    await base44.asServiceRole.entities.Printable.update(printableId, { download_count: downloadCount });

    // Keep the owner's own record of what is being downloaded, in their Google
    // Sheet. Best-effort: the file link is returned either way.
    await logPrintableDownload(base44, {
      kind: "Printable",
      id: printableId,
      title: printable?.title || "",
      category: printable?.category || "",
      language: printable?.language || "",
      signedIn: Boolean(user),
    });

    return Response.json({ ok: true, url, download_count: downloadCount });
  } catch (error) {
    return internalError(error, "recordPrintableDownload");
  }
}