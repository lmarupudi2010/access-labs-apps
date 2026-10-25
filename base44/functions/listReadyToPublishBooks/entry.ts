import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { READY_STATUS } from '../../shared/productionStages.ts';

// Public list of books whose Release stage is "Ready to Publish" in the
// production tracker. Returns public metadata only (no story content).
// ProductionStage is admin-only, so the query runs as the service role.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const stages = await base44.asServiceRole.entities.ProductionStage.filter(
      { stage: 'Release', status: READY_STATUS },
      null,
      200
    );
    const bookIds = [...new Set((stages || []).map((s) => s.bookId).filter(Boolean))];
    if (bookIds.length === 0) return Response.json({ books: [] });
    const all = await base44.asServiceRole.entities.Book.list(null, 500);
    const ready = (all || []).filter((b) => bookIds.includes(b.id));
    return Response.json({
      books: ready.map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        coverImageUrl: b.coverImageUrl,
        ageRange: b.ageRange,
        category: b.category,
        description: b.description,
        isFree: !!b.isFree,
        price: b.price,
        pageCount: b.pageCount,
      })),
    });
  } catch (error) {
    return internalError(error, "listReadyToPublishBooks");
  }
}