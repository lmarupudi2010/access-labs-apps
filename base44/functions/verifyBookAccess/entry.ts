import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { readBookFiles } from '../../shared/bookFiles.ts';
import { storyReaderReady } from '../../shared/bookReaderReady.ts';
import { isColoringAccessBook } from '../../shared/coloringAccess.js';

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
      // The free-week pass an anonymous scanner holds, checked server-side.
      guestPassToken: body.guestPassToken,
      // Reports the plan's monthly book cap without using up a place.
      readCap: "peek",
    });
    // The edition addresses are hidden from ordinary reads on paid books, so they
    // are read with the service role and returned only to a reader the check above
    // let in. A reader who is not let in learns only that an edition exists.
    const found = result.book ? await readBookFiles(base44, result.book.id).catch(() => null) : null;
    const coloring = isColoringAccessBook(result.book);
    const readAlongUrl = coloring ? "" : result.hasAccess ? found?.files.readForMe || "" : "";
    const readToMyselfUrl = coloring ? "" : result.hasAccess ? found?.files.readToMyself || "" : "";
    const hasReadForMe = coloring ? false : !!found?.files.readForMe;
    const readerReady = coloring ? false : result.book ? await storyReaderReady(base44, result.book) : false;
    return Response.json({
      hasAccess: result.hasAccess,
      readerReady,
      accessType: result.accessType,
      subscriptionSource: result.hasAccess ? result.accessType : null,
      reason: result.reason,
      // Set for a member on a capped plan: this month's count, when it resets,
      // and the upgrade or top-up on offer once the cap is reached.
      readCap: result.readCap || null,
      limitReached: result.reason === "book_limit_reached",
      // Set only while a free-week pass is what opened the book, so the reader
      // can say what happened in plain words.
      guestPass: result.guestPass
        ? {
            code: result.guestPass.code || "",
            expiresAt: result.guestPass.expiresAt || null,
            daysLeft: Math.max(
              1,
              Math.ceil(
                (new Date(result.guestPass.expiresAt).getTime() - Date.now()) / 86400000
              )
            ),
          }
        : null,
      book: result.book
        ? {
            id: result.book.id,
            title: result.book.title,
            // The book's own address, so the reader can find the same work in
            // its other language.
            slug: result.book.slug || "",
            isFree: !!result.book.isFree,
            price: result.book.price,
            subscriptionEligible: result.book.subscriptionEligible !== false,
            readAlongEnabled: coloring ? false : result.book.readAlongEnabled !== false,
            readAlongUrl,
            readToMyselfUrl,
            hasReadForMe,
            coverImageUrl: result.book.coverImageUrl || "",
            author: result.book.author || "",
            // The one-line summary the reader's control panel shows.
            summary:
              (result.book.short_description || "").trim() ||
              (result.book.description || "").trim() ||
              "",
            pageCount: result.book.pageCount || 0,
            category: result.book.category || "",
            // What the page head needs to describe this book exactly as its own
            // page does: its kind, its age band, its blurb and its ISBN. Reading
            // copy only — nothing here takes part in the access decision.
            bookType: result.book.bookType || "",
            ageRange: result.book.ageRange || "",
            age_min: result.book.age_min ?? null,
            age_max: result.book.age_max ?? null,
            isbn: result.book.isbn || "",
            long_description: result.book.long_description || "",
            description: result.book.description || "",
            // The book's own language, so the reader looks for a voice of that
            // language instead of reading it with an English one.
            language: result.book.language || "en",
            hasSpanishEdition: !!result.book.hasSpanishEdition,
            // The series the title belongs to, and its own specs text: the
            // reader reads the Ask Tota editions out of them.
            series: result.book.series || "",
            specs: result.book.specs || "",
          }
        : null,
    });
  } catch (error) {
    return internalError(error, "verifyBookAccess");
  }
}