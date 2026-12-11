import { createClientFromRequest } from 'npm:@base44/sdk';
import { internalError } from "../../shared/internalError.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { cleanText, readJsonBody } from "../../shared/formValidation.ts";
import { isStoryFile } from "../../shared/downloadAccess.js";
import { resolveDownload } from "../../shared/protectedDownload.ts";

// Hands a storybook PDF to a reader who is allowed to have it, through the
// shared download rule: a free read-along book stays open, and every other
// complete-book file needs a signed-in reader whose purchase, membership or
// other entitlement covers that book (or Family Plus). A free-week pass opens
// the reader only; it does not unlock this download.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    const printableId = cleanText(body?.printableId, 64);
    if (!printableId) return Response.json({ error: "invalid_request" }, { status: 400 });

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "story_printable",
      windowMs: 60 * 60 * 1000,
      max: 120,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const printable = await base44.asServiceRole.entities.Printable.get(printableId).catch(() => null);
    if (!printable || !printable.isPublished || !isStoryFile(printable)) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const user = await base44.auth.me().catch(() => null);
    const result = await resolveDownload(base44, user, "printable", printableId);
    if (result.status === 404) return Response.json({ error: result.body.reason }, { status: 404 });
    if (!result.body.allowed) {
      const status = result.body.reason === "auth_required" ? 401 : 403;
      return Response.json({ error: result.body.reason, ...result.body }, { status });
    }
    return Response.json({ url: result.body.url });
  } catch (error) {
    return internalError(error, "getStoryPrintableDownload");
  }
}
