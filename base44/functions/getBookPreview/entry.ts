import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from "../../shared/internalError.ts";
import { signPrivateFileRef } from "../../shared/r2Storage.ts";
import { checkBookAccess } from "../../shared/entitlements.ts";
import { coloringPageNumbers, samplePdfFromUrl } from "../../shared/protectedDownload.ts";
import { coloringPdfPageNumbers } from "../../shared/coloringPdfPages.ts";
import {
  bundleSpreads,
  pictureSpreads,
  sampleGallerySpreads,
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
// A printable book whose pages live only in its PDF answers with needsPdf: true
// and the book's Complete PDF, and the page draws three of its own pages.
const PRINTABLE = /^(coloring book|activity\/workbook)$/i;
const BUNDLE = /^bundle\/collection$/i;

// A file in the app's own store is written as
// https://base44.app/api/apps/<app>/files/mp/public/<app>/<file>. That path
// answers 403 to a plain fetch, so a PDF reader cannot open it; the media host
// serves the same file to any browser.
const APP_FILE_PATH = /^\/api\/apps\/[^/]+\/files\/mp\/public\/([^/]+)\/(.+)$/;
function publicFileUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "base44.app") return url;
    const match = parsed.pathname.match(APP_FILE_PATH);
    return match ? `https://media.base44.com/files/public/${match[1]}/${match[2]}` : url;
  } catch {
    return url;
  }
}

// The book's Complete PDF, as a link the browser can open: the book's own file
// (signed, because it is stored privately), else the linked printable's PDF,
// else the colouring product that carries the same title.
//
// Every file below is the whole book, so its address is only ever returned to a
// caller the server has confirmed may read the book. A caller who may not is
// given the first pages built from it instead (see fromPdf), never this address.
async function completePdfUrl(base44: any, book: any, entitled: boolean): Promise<string | null> {
  if (!entitled) return null;
  const ref = String(book?.sourcePdfUrl || "").trim();
  if (ref) {
    const signed = await signPrivateFileRef(base44, ref, 300).catch(() => null);
    if (signed) return signed;
  }
  // The private copy made by copyPaidFilesToPrivate, when there is one: a
  // short-lived signed link instead of the public address.
  const privatePdf = String(book?.privateFiles?.completePdf || "").trim();
  if (privatePdf) {
    const signed = await signPrivateFileRef(base44, privatePdf, 900).catch(() => null);
    if (signed) return signed;
  }
  // The book's own Complete PDF comes before any other file stored beside the
  // title: the pages of a guide or a classroom edition are not the book's own
  // pages, and a story must never show another document as its look inside.
  const ownPdf = String(book?.completePdfUrl || "").trim();
  if (ownPdf) return publicFileUrl(ownPdf);

  // A file stored beside the title: its private copy first, then its address.
  const printable = await base44.asServiceRole.entities.Printable
    .filter({ related_book: book.id }, { sort: "sortOrder", limit: 20 })
    .catch(() => null);
  const storedFiles = printable?.items || [];
  const privatePrintableRef = storedFiles
    .map((row: any) => String(row?.privateFileRef || "").trim())
    .find(Boolean);
  if (privatePrintableRef) {
    const signed = await signPrivateFileRef(base44, privatePrintableRef, 900).catch(() => null);
    if (signed) return signed;
  }
  const printableUrl =
    storedFiles.map((row: any) => String(row?.downloadUrl || "").trim()).find(Boolean) || "";
  if (printableUrl) return publicFileUrl(printableUrl);
  const products = await base44.asServiceRole.entities.DigitalProduct
    .filter({ title: book.title }, { limit: 3 })
    .catch(() => null);
  const productUrl = (products?.items || [])
    .map((product: any) => String(product.downloadUrl || "").trim())
    .find(Boolean);
  return productUrl ? publicFileUrl(productUrl) : null;
}

export default async function (req: Request): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    const bookId = typeof body?.bookId === "string" ? body.bookId : "";
    if (!bookId) return Response.json({ error: "bookId is required" }, { status: 400 });

    const base44 = createClientFromRequest(req);
    // The preview itself is public; the caller's identity only decides whether a
    // private file may be linked (see completePdfUrl).
    const user = await base44.auth.me().catch(() => null);

    const book = await base44.asServiceRole.entities.Book
      .get(bookId)
      .catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)));
    if (!book || book.isPublished === false) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const title = book.title || "";
    const type = String(book.bookType || "").trim();

    // A page picture that does not exist: the book's own Complete PDF answers
    // instead, so the strip still shows three real pages of the book.
    //
    // Only a reader who may have the whole file (a free book, a purchase, a
    // membership or an admin) is given its address. Everyone else gets a new
    // PDF of its first pages, built here, so a look inside never hands over the
    // full file.
    // `fallback` is whatever samples the record already holds: a preview that
    // cannot be built from the PDF still shows those rather than nothing.
    const fromPdf = async (fallback: any[] = []) => {
      const access: any = await checkBookAccess(base44, user, book.id, { readCap: "opened" }).catch(() => ({ hasAccess: false }));
      const entitled = access?.hasAccess === true && access?.accessType !== "guest_pass";
      // The file is resolved for this function's own use. A caller who may not
      // read the book is never given its address: it receives only the opening
      // pages built from it below, so a look inside never opens the whole book.
      const pdfUrl = await completePdfUrl(base44, book, true);
      if (!pdfUrl) return Response.json({ title, spreads: fallback });
      if (entitled) return Response.json({ title, spreads: [], needsPdf: true, pdfUrl });
      // A coloring or activity look-inside is the cover and three pictures, not
      // the title and copyright pages at the front of the file.
      let sample = null;
      if (PRINTABLE.test(type)) {
        const numbers = await coloringPageNumbers(base44, book.id);
        const chosen = numbers.length ? numbers : await coloringPdfPageNumbers(pdfUrl, title);
        sample = chosen.length ? await samplePdfFromUrl(pdfUrl, title, 0, chosen) : null;
      } else {
        sample = await samplePdfFromUrl(pdfUrl, title);
      }
      return sample
        ? Response.json({ title, spreads: [], needsPdf: true, pdfBase64: sample.pdfBase64 })
        : Response.json({ title, spreads: fallback });
    };

    // A Book Collection shows one page from each of three of its own stories.
    if (BUNDLE.test(type)) {
      const memberIds = Array.isArray(book.member_book_ids)
        ? book.member_book_ids.filter(Boolean).slice(0, 6)
        : [];
      const members: { book: any; pages: any[] }[] = [];
      for (const id of memberIds) {
        if (members.length >= 3) break;
        const member = await base44.asServiceRole.entities.Book.get(id).catch(() => null);
        if (!member) continue;
        const pages = await base44.asServiceRole.entities.BookPage
          .filter({ bookId: id })
          .catch(() => []);
        if (usablePages(pages).length) members.push({ book: member, pages });
      }
      const spreads = bundleSpreads(members);
      if (spreads.length >= 3) return Response.json({ title, spreads });

      // A collection whose members hold no page pictures falls back to its own
      // pages, and then to its own PDF.
      const own = await base44.asServiceRole.entities.BookPage
        .filter({ bookId })
        .catch(() => []);
      const ownSpreads = storySpreads(book, own);
      if (ownSpreads.some((spread) => spread.pageNumber > 0)) {
        return Response.json({ title, spreads: ownSpreads });
      }
      return fromPdf();
    }

    const pages = await base44.asServiceRole.entities.BookPage
      .filter({ bookId })
      .catch(() => []);

    // A Coloring Book or Activity/Workbook is a printable: its samples are three
    // of its own picture pages, never its front matter.
    if (PRINTABLE.test(type)) {
      const spreads = pictureSpreads(book, pages);
      if (spreads.some((spread) => spread.pageNumber > 0)) {
        return Response.json({ title, spreads });
      }
      return fromPdf(spreads);
    }

    // Storybook, Chapter Book, Non-Fiction: page 1, then the pages about 40% and
    // 70% of the way through.
    const spreads = storySpreads(book, pages);
    if (spreads.some((spread) => spread.pageNumber > 0)) {
      return Response.json({ title, spreads });
    }
    // No page pictures of its own: the book's own Complete PDF supplies the
    // three sample pages, built here from its opening pages, so a title added
    // without page records still shows real pages of itself. A book whose PDF
    // cannot be sampled keeps the sample pictures its record carries, and a
    // book with neither shows no samples rather than a wrong picture.
    const stored = sampleGallerySpreads(book);
    return fromPdf(stored);
  } catch (error) {
    console.error("getBookPreview failed", error);
    return internalError(error, "getBookPreview");
  }
}