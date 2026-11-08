import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;
    if (!bookId) return Response.json({ error: 'bookId required' }, { status: 400 });
    const result = await checkBookAccess(base44, user, bookId, {
      // Set by the admin "View as visitor" toggle: it only ever hides the caller's own
      // admin unlock, never grants access.
      previewVisitor: body.previewVisitor === true,
    });
    return Response.json({
      hasAccess: result.hasAccess,
      accessType: result.accessType,
      subscriptionSource: result.hasAccess ? result.accessType : null,
      reason: result.reason,
      book: result.book
        ? {
            id: result.book.id,
            title: result.book.title,
            isFree: !!result.book.isFree,
            price: result.book.price,
            subscriptionEligible: result.book.subscriptionEligible !== false,
            readAlongEnabled: result.book.readAlongEnabled !== false,
            readAlongUrl: result.book.readAlongUrl || "",
            coverImageUrl: result.book.coverImageUrl || "",
            author: result.book.author || "",
            category: result.book.category || "",
            hasSpanishEdition: !!result.book.hasSpanishEdition,
          }
        : null,
    });
  } catch (error) {
    return internalError(error, "verifyBookAccess");
  }
}