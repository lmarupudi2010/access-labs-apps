import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { cleanText, readJsonBody } from "../../shared/formValidation.ts";
import { availableIds, isDownloadKind, resolveDownload } from "../../shared/protectedDownload.ts";

// The shared download button asks here first. A caller the rule allows (a free
// read-along book's file, a purchase, a plan that includes the item, or an
// admin) gets the file's link. Anyone else gets the preview pictures and, when
// they ask for one, a sample PDF of the first pages. A free try-it file on the
// Free Samples shelf answers a visitor with no account with its first page or
// two, so that page's promise holds. The stored address of a file never leaves
// this function otherwise.
//
//   { kind: "printable" | "digital" | "book", id, sample?: boolean }
//   { action: "available", kind }  -> { ids } of published records with a file
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    const kind = body?.kind;
    if (!isDownloadKind(kind)) return Response.json({ error: "invalid_request" }, { status: 400 });
    const base44 = createClientFromRequest(req);

    if (body?.action === "available") {
      const listOk = await checkIpRateLimit(base44, req, {
        prefix: "download_available",
        windowMs: 60 * 60 * 1000,
        max: 240,
      });
      if (!listOk) return Response.json({ error: "rate_limited" }, { status: 429 });
      return Response.json({ ids: await availableIds(base44, kind) });
    }

    const id = cleanText(body?.id, 64);
    if (!id) return Response.json({ error: "invalid_request" }, { status: 400 });
    const sample = body?.sample === true;
    // A sample reads the whole file on the server, so it is limited harder.
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: sample ? "download_sample" : "download_check",
      windowMs: 60 * 60 * 1000,
      max: sample ? 60 : 240,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const user = await base44.auth.me().catch(() => null);
    const result = await resolveDownload(base44, user, kind, id, { sample });
    return Response.json(result.body, { status: result.status });
  } catch (error) {
    return internalError(error, "getProtectedDownload");
  }
}