import { createClientFromRequest } from 'npm:@base44/sdk';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from "../../shared/entitlements.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { cleanText, readJsonBody } from "../../shared/formValidation.ts";
import { PDF_LINK_SECONDS, privateOrPublicLink } from "../../shared/bookFiles.ts";

// Hands a storybook PDF to a reader who is allowed to have it.
// A free book stays open. Every other complete-book file requires a signed-in
// reader whose purchase, membership, or other entitlement covers that book.
// A free-week pass opens the reader only. It does not unlock this download.
// The stored address is returned only after that check.

const APP_FILE_PATH = /^\/api\/apps\/[^/]+\/files\/mp\/public\/([^/]+)\/(.+)$/;

function browserFileUrl(url: string): string {
  const raw = String(url || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "base44.app") {
      const match = parsed.pathname.match(APP_FILE_PATH);
      if (match) return `https://media.base44.com/files/public/${match[1]}/${match[2]}`;
    }
    return raw;
  } catch {
    return raw;
  }
}

function isStoryFile(item: any): boolean {
  const category = String(item?.category || "").trim().toLowerCase();
  const title = String(item?.title || "");
  if (
    category === "complete books" ||
    category === "complete book" ||
    category === "storybook" ||
    category === "storybooks"
  ) {
    return true;
  }
  if (/complete book/i.test(title)) return true;
  if (/classroom reader/i.test(title)) return true;
  return false;
}

export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    const printableId = cleanText(body?.printableId, 64);
    if (!printableId) return Response.json({ error: "invalid_request" }, { status: 400 });

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "story_printable",
      windowMs: 60 * 60 * 1000,
      max: 120,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    // Complete-book printables keep their address behind a field-level rule, so
    // the row is read with the service role; the address is handed out below only
    // after the access check.
    const printable = await base44.asServiceRole.entities.Printable.get(printableId).catch(() => null);
    if (!printable || !printable.isPublished || !isStoryFile(printable)) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const bookId = String(printable.related_book || "").trim();
    if (!bookId) return Response.json({ error: "not_found" }, { status: 404 });

    const user = await base44.auth.me().catch(() => null);
    const access = await checkBookAccess(base44, user, bookId, { forFiles: true });
    const book = access.book;
    if (!book || book.isPublished === false) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    // The book's own complete PDF is hidden from ordinary reads too.
    const bookRow = await base44.asServiceRole.entities.Book.get(book.id).catch(() => null);
    const stored = String(
      printable.downloadUrl || printable.lockedDownloadUrl || bookRow?.completePdfUrl || ""
    ).trim();
    // The private copy made by copyPaidFilesToPrivate, when there is one: handed
    // out as a short-lived signed link instead of the public address. A printable
    // with no address of its own falls back to the book's own private copy.
    const printableUrl = String(printable.downloadUrl || printable.lockedDownloadUrl || "").trim();
    const privateRef =
      String(printable.privateFileRef || "").trim() ||
      (!printableUrl ? String(bookRow?.privateFiles?.completePdf || "").trim() : "");

    if (!stored && !privateRef) return Response.json({ error: "no_file" }, { status: 404 });

    if (book.isFree === true) {
      return Response.json({ url: browserFileUrl(stored) });
    }

    if (!user) return Response.json({ error: "auth_required" }, { status: 401 });

    const entitled =
      access.hasAccess === true &&
      access.accessType !== "guest_pass" &&
      access.accessType !== "free";
    if (!entitled) {
      return Response.json({ error: "purchase_required" }, { status: 403 });
    }

    const url = await privateOrPublicLink(
      base44,
      privateRef,
      browserFileUrl(stored),
      PDF_LINK_SECONDS
    );
    return Response.json({ url });
  } catch (error) {
    return internalError(error, "getStoryPrintableDownload");
  }
}