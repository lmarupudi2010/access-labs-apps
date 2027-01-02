import { createClientFromRequest } from 'npm:@base44/sdk';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from "../../shared/entitlements.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { cleanText, readJsonBody } from "../../shared/formValidation.ts";
import { opensPaidFiles, readBookFiles } from "../../shared/bookFiles.ts";
import {
  coloringPdfOnlyAvailable,
  coloringPdfOnlyFiles,
  isColoringAccessBook,
} from "../../shared/coloringAccess.js";

// A book's full files (complete PDF, Read for Me and Read to Myself editions).
// Everyone learns which files the book has, so the page can show what comes with
// it. The addresses themselves go only to a reader who may have them: anyone for
// a free book; for a paid book, a signed-in reader whose purchase, membership or
// other entitlement covers it. A free-week pass does not open the files.

export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    const bookId = cleanText(body?.bookId, 64);
    if (!bookId) return Response.json({ error: "invalid_request" }, { status: 400 });

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "book_files",
      windowMs: 60 * 60 * 1000,
      max: 1500,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const user = await base44.auth.me().catch(() => null);
    const access = await checkBookAccess(base44, user, bookId, {
      forFiles: true,
      // The book page asks on every visit, so a member's monthly book cap is
      // checked without recording an open, as verifyBookAccess does.
      readCap: "peek",
      previewVisitor: body?.previewVisitor === true,
    });
    if (!access.book || (access.book.isPublished === false && access.accessType !== "admin")) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const found = await readBookFiles(base44, bookId);
    if (!found) return Response.json({ error: "not_found" }, { status: 404 });
    const { book } = found;
    const coloring = isColoringAccessBook(book);
    const files = coloring ? coloringPdfOnlyFiles(found.files) : found.files;

    const available = coloring
      ? coloringPdfOnlyAvailable({ completePdf: !!files.completePdf })
      : {
          completePdf: !!files.completePdf,
          readForMe: !!files.readForMe,
          readToMyself: !!files.readToMyself,
          readToMyselfPdf: !!files.readToMyselfPdf,
        };
    const isFree = book.isFree === true;
    const unlocked = isFree || opensPaidFiles(access);

    return Response.json({
      isFree,
      unlocked,
      reason: unlocked ? null : user ? "purchase_required" : "auth_required",
      available,
      files: unlocked ? files : null,
    });
  } catch (error) {
    return internalError(error, "getBookFiles");
  }
}
