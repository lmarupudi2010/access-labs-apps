// The full files of a book: its complete PDF and its Read for Me and Read to
// Myself editions. On a paid book these addresses are hidden from ordinary
// reads by field-level rules (Book.completePdfUrl, readAlongUrl,
// readToMyselfUrl, and Printable.downloadUrl on complete-book files), so they
// are read here with the service role and handed out only after the caller's
// purchase, membership or other entitlement has been confirmed.

import { readMyselfS3Url } from "./readMyselfS3.ts";

const APP_FILE_PATH = /^\/api\/apps\/[^/]+\/files\/mp\/public\/([^/]+)\/(.+)$/;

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

// The book's full-file addresses, read with the service role. `bookId` must be a
// published book; the caller decides whether to hand these out.
export async function readBookFiles(base44: any, bookId: string) {
  const db = base44.asServiceRole;
  const book = await db.entities.Book.get(bookId).catch(() => null);
  if (!book) return null;
  let completePdf = String(book.completePdfUrl || "").trim();
  if (!completePdf) {
    const rows = await db.entities.Printable
      .filter({ related_book: book.id, isPublished: true }, "sortOrder", 50)
      .catch(() => []);
    const fileOf = (row: any) => String(row?.downloadUrl || row?.lockedDownloadUrl || "").trim();
    const story = (Array.isArray(rows) ? rows : rows?.items || []).find(
      (row: any) => isStoryFile(row) && fileOf(row)
    );
    completePdf = fileOf(story);
  }
  return {
    book,
    files: {
      completePdf: browserFileUrl(completePdf),
      readForMe: String(book.readAlongUrl || "").trim(),
      readToMyself: String(book.readToMyselfUrl || "").trim(),
      // The Read to Myself classroom-reader PDF kept in the backup bucket.
      readToMyselfPdf: readMyselfS3Url(book),
    },
  };
}
