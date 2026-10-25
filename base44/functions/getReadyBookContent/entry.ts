import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { fetchReaderContent } from '../../shared/readerContent.ts';
import { READY_STATUS } from '../../shared/productionStages.ts';

// Ready-to-Publish preview reader. Verifies the book has a "Ready to Publish"
// Release stage in the production tracker, then applies the entitlement gate
// (free books open; paid books require a subscription/purchase). The normal
// isPublished requirement is bypassed for this preview since the book is not
// yet public. Returns protected page content only when access is confirmed.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({})) || {};
    const bookId = body.bookId;
    if (!bookId) return Response.json({ error: 'bookId required' }, { status: 400 });

    // Confirm the book is Ready to Publish.
    const stages = await base44.asServiceRole.entities.ProductionStage.filter(
      { bookId, stage: 'Release' },
      null,
      50
    );
    const isReady = (stages || []).some((s) => s.status === READY_STATUS);
    if (!isReady) {
      return Response.json({ hasAccess: false, reason: 'not_ready', book: null }, { status: 404 });
    }

    // Entitlement gate (bypass isPublished for the preview).
    const access = await checkBookAccess(base44, user, bookId, { allowUnpublishedPreview: true });
    if (!access.hasAccess) {
      // Withhold the record for a book that is not yet public — a denied
      // response must not disclose pre-release title/cover/price metadata.
      const b = access.book && access.book.isPublished ? access.book : null;
      return Response.json(
        {
          hasAccess: false,
          reason: access.reason,
          book: b
            ? { id: b.id, title: b.title, coverImageUrl: b.coverImageUrl, isFree: !!b.isFree, price: b.price }
            : null,
        },
        { status: 403 }
      );
    }

    const content = await fetchReaderContent(base44, access.book);
    return Response.json({ hasAccess: true, accessType: access.accessType, ...content });
  } catch (error) {
    return internalError(error, "getReadyBookContent");
  }
}