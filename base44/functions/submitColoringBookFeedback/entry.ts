import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText, isHoneypotFilled, readJsonBody } from "../../shared/formValidation.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { internalError } from "../../shared/internalError.ts";

// The public feedback form under a coloring book. Parents may not hold an
// account, so this is the one open write path for ColoringBookFeedback: the
// book is looked up server-side and must actually be a coloring book, the
// rating and text are bounded here, a honeypot drops bots and each IP is
// capped. The entity itself takes no client writes.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    if (!body) return Response.json({ error: "invalid_request" }, { status: 400 });

    // Bots fill the hidden field. Answer as if it worked, store nothing.
    if (isHoneypotFilled(body)) return Response.json({ ok: true, stored: false });

    const bookId = cleanText(body.bookId, 64);
    const rating = Number(body.rating);
    const comment = cleanText(body.comment, 600);
    const parentName = cleanText(body.parentName, 60);

    if (!bookId) return Response.json({ error: "invalid_request" }, { status: 400 });
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return Response.json({ error: "rating_required" }, { status: 400 });
    }
    if (comment.length < 5) {
      return Response.json({ error: "comment_required" }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);

    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "coloring_feedback",
      windowMs: 60 * 60 * 1000,
      max: 12,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const book = await base44.asServiceRole.entities.Book.get(bookId).catch((e: any) =>
      e?.status === 404 ? null : Promise.reject(e)
    );
    if (!book) return Response.json({ error: "not_found" }, { status: 404 });
    if (String(book.category || "").trim().toLowerCase() !== "coloring book") {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const feedback = await base44.asServiceRole.entities.ColoringBookFeedback.create({
      bookId,
      bookTitle: String(book.title || ""),
      rating: Math.round(rating),
      comment,
      parentName,
      status: "pending",
    });

    console.log(
      "submitColoringBookFeedback: saved=" + feedback?.id + " book=" + bookId + " rating=" + Math.round(rating)
    );

    return Response.json({ ok: true, id: feedback?.id || null });
  } catch (error) {
    return internalError(error, "submitColoringBookFeedback");
  }
}