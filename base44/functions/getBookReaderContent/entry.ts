import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { fetchReaderContent } from '../../shared/readerContent.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;
    if (!bookId) return Response.json({ error: 'bookId required' }, { status: 400 });
    const access = await checkBookAccess(base44, user, bookId, {
      guestPassToken: body.guestPassToken,
    });
    if (!access.hasAccess) {
      return Response.json({ hasAccess: false, reason: access.reason }, { status: 403 });
    }
    const content = await fetchReaderContent(base44, access.book);
    return Response.json({
      hasAccess: true,
      accessType: access.accessType,
      ...content,
    });
  } catch (error) {
    return internalError(error, "getBookReaderContent");
  }
}