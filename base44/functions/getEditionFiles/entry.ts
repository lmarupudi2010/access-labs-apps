import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from "../../shared/entitlements.ts";
import { readMyselfS3Url } from "../../shared/readMyselfS3.js";

// The complete PDF and the Read to Myself file. Both stay off the public book
// record. This returns them only after the same access check as the reader.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;
    if (!bookId) return Response.json({ error: "bookId required" }, { status: 400 });

    const access = await checkBookAccess(base44, user, bookId, {
      guestPassToken: body.guestPassToken,
    });
    if (!access.hasAccess || !access.book) {
      return Response.json({ readToMyselfUrl: "", completePdfUrl: "" });
    }

    const row = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
    const source = row || access.book;
    const stored = String(source.readToMyselfUrl || "").trim();
    return Response.json({
      readToMyselfUrl: stored || readMyselfS3Url(source),
      completePdfUrl: String(source.completePdfUrl || "").trim(),
    });
  } catch (error) {
    return internalError(error, "getEditionFiles");
  }
}
