// The full files of a book: its complete PDF and its Read for Me and Read to
// Myself editions. On a paid book these addresses are hidden from ordinary
// reads by field-level rules (Book.completePdfUrl, readAlongUrl,
// readToMyselfUrl, and Printable.downloadUrl on complete-book files), so they
// are read here with the service role and handed out only after the caller's
// purchase, membership or other entitlement has been confirmed.
//
// A paid book's files are also copied into private storage by
// copyPaidFilesToPrivate, which stores an r2private:// reference in
// Book.privateFiles (or Printable.privateFileRef). When such a copy exists it is
// handed out as a short-lived signed link instead of the public address: 15
// minutes for a PDF, 60 minutes for the Read for Me and Read to Myself HTML so a
// reading session does not break. A book with no private copy yet keeps the
// address it already has, and free books are untouched.

import { readMyselfS3Url } from "./readMyselfS3.ts";
import { signPrivateFileRef } from "./r2Storage.ts";

const APP_FILE_PATH = /^\/api\/apps\/[^/]+\/files\/mp\/public\/([^/]+)\/(.+)$/;

// A PDF only has to be opened, so its link is short-lived.
export const PDF_LINK_SECONDS = 900;
// The HTML editions are read page by page for a whole session.
export const HTML_LINK_SECONDS = 3600;

// A stored app-file address rewritten to the media host browsers open directly.
export function browserFileUrl(url: string): string {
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

// A printable that is the whole story (a complete book or classroom reader),
// as opposed to a free extra such as a parent guide or a single sheet.
export function isStoryFile(item: any): boolean {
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

// Whether an access result opens a paid book's files. A free-week pass opens the
// online reader only, never the files.
export function opensPaidFiles(access: any): boolean {
  return (
    access?.hasAccess === true &&
    access.accessType !== "guest_pass" &&
    access.accessType !== "free"
  );
}

// A fresh signed link for a stored private reference, or the address the file
// already had when there is no private copy yet (or it cannot be signed).
export async function privateOrPublicLink(
  base44: any,
  ref: string,
  publicUrl: string,
  seconds: number
): Promise<string> {
  const privateRef = String(ref || "").trim();
  if (privateRef) {
    const signed = await signPrivateFileRef(base44, privateRef, seconds).catch(() => null);
    if (signed) return signed;
  }
  return publicUrl;
}

// The book's full-file addresses, read with the service role. `bookId` must be a
// published book; the caller decides whether to hand these out.
export async function readBookFiles(base44: any, bookId: string) {
  const db = base44.asServiceRole;
  const book = await db.entities.Book.get(bookId).catch(() => null);
  if (!book) return null;
  const privateFiles =
    book.privateFiles && typeof book.privateFiles === "object" ? book.privateFiles : {};

  let completePdf = String(book.completePdfUrl || "").trim();
  let completePdfRef = String(privateFiles.completePdf || "").trim();
  if (!completePdf && !completePdfRef) {
    const rows = await db.entities.Printable
      .filter({ related_book: book.id, isPublished: true }, "sortOrder", 50)
      .catch(() => []);
    const fileOf = (row: any) => String(row?.downloadUrl || row?.lockedDownloadUrl || "").trim();
    const refOf = (row: any) => String(row?.privateFileRef || "").trim();
    const story = (Array.isArray(rows) ? rows : rows?.items || []).find(
      (row: any) => isStoryFile(row) && (fileOf(row) || refOf(row))
    );
    completePdf = fileOf(story);
    completePdfRef = refOf(story);
  }

  const coverWrapPublic = String(book.coverWrapPdfUrl || "").trim();
  // Live schema stores the wrap on sourceCoverPdfUrl (admin-only). privateFiles.coverWrap
  // is the preferred key once that property is published; either is signed the same way.
  const coverWrapRef = String(privateFiles.coverWrap || book.sourceCoverPdfUrl || "").trim();
  return {
    book,
    files: {
      completePdf: await privateOrPublicLink(
        base44,
        completePdfRef,
        browserFileUrl(completePdf),
        PDF_LINK_SECONDS
      ),
      coverWrap: await privateOrPublicLink(
        base44,
        coverWrapRef,
        browserFileUrl(coverWrapPublic),
        PDF_LINK_SECONDS
      ),
      readForMe: await privateOrPublicLink(
        base44,
        privateFiles.readForMe,
        String(book.readAlongUrl || "").trim(),
        HTML_LINK_SECONDS
      ),
      readToMyself: await privateOrPublicLink(
        base44,
        privateFiles.readToMyself,
        String(book.readToMyselfUrl || "").trim(),
        HTML_LINK_SECONDS
      ),
      // The Read to Myself classroom-reader PDF kept in the backup bucket.
      readToMyselfPdf: await privateOrPublicLink(
        base44,
        privateFiles.readToMyselfPdf,
        readMyselfS3Url(book),
        PDF_LINK_SECONDS
      ),
    },
  };
}