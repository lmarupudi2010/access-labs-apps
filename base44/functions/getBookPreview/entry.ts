import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";
import {
  bundleSpreads,
  pictureSpreads,
  storySpreads,
  usablePages,
} from "../../shared/bookPreview.ts";

// "Look inside" preview: three valid, different pages of a published book, as
// illustration + page number only. BookPage is admin-only and the story text is
// never public, so this returns art (and no text) rather than opening the
// reader — the full story still needs an entitlement.
//
//   { title, spreads: [{ pageNumber, illustrationUrl, label? }] }
//
// A printable book whose pages are only in its PDF answers with no spreads and
// needsPdf: true, and the page renders three of the PDF's own pages instead.
const PRINTABLE = /^(coloring book|activity\/workbook)$/i;
const BUNDLE = /^bundle\/collection$/i;

export default async function (req: Request): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    const bookId = typeof body?.bookId === "string" ? body.bookId : "";
    if (!bookId) return Response.json({ error: "bookId is required" }, { status: 400 });

    const base44 = createClientFromRequest(req);

    const book = await base44.asServiceRole.entities.Book
      .get(bookId)
      .catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)));
    if (!book || book.isPublished === false) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const type = String(book.bookType || "").trim();
    const memberIds = Array.isArray(book.member_book_ids)
      ? book.member_book_ids.filter(Boolean).slice(0, 6)
      : [];

    // A Book Collection shows one page from each of three of its own stories. A
    // printable bundle of activity books is still a printable, so it keeps the
    // picture-page rules below.
    if (BUNDLE.test(type)) {
      const members: { book: any; pages: any[] }[] = [];
      for (const id of memberIds) {
        if (members.length >= 3) break;
        const member = await base44.asServiceRole.entities.Book.get(id).catch(() => null);
        if (!member) continue;
        const pages = await base44.asServiceRole.entities.BookPage
          .filter({ bookId: id })
          .catch(() => []);
        if (usablePages(pages, member.slug).length) members.push({ book: member, pages });
      }
      const spreads = bundleSpreads(members);
      // A collection whose members hold no page pictures still shows its own
      // cover rather than an empty box.
      if (spreads.length >= 3) return Response.json({ title: book.title || "", spreads });
      const own = await base44.asServiceRole.entities.BookPage
        .filter({ bookId })
        .catch(() => []);
      return Response.json({
        title: book.title || "",
        spreads: storySpreads(book, own),
      });
    }

    const pages = await base44.asServiceRole.entities.BookPage
      .filter({ bookId })
      .catch(() => []);

    // A Coloring Book or Activity/Workbook is a printable: its samples are three
    // of its own picture pages, never its front matter.
    if (PRINTABLE.test(type)) {
      const spreads = pictureSpreads(book, pages);
      const realPages = spreads.filter((spread) => spread.pageNumber > 0);
      if (!realPages.length) {
        // No page pictures at all: the client renders three pages of the book's
        // Complete PDF instead.
        return Response.json({ title: book.title || "", spreads: [], needsPdf: true });
      }
      return Response.json({ title: book.title || "", spreads });
    }

    const spreads = storySpreads(book, pages);
    return Response.json({ title: book.title || "", spreads });
  } catch (error) {
    console.error("getBookPreview failed", error);
    return internalError(error, "getBookPreview");
  }
}