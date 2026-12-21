// Keeps a paid book's full files out of its public record.
//
// Book.completePdfUrl, readAlongUrl and readToMyselfUrl are hidden from ordinary
// reads by field-level rules; the public flags hasCompletePdf, hasReadForMe and
// hasReadToMyself say which of them a book has, so pages can show what comes
// with it. On a paid book, two other places used to carry the same addresses in
// public and are kept clean here:
//  - the specs text, whose "Read Along", "Read to Myself", "Complete book",
//    "Classroom reader", "Print interior" and "Kindle eBook" links are turned into
//    plain text (the original text is kept in the admin-only specsWithFileLinks);
//  - the complete-book printable stored beside the book, whose address moves from
//    Printable.downloadUrl (public) to Printable.lockedDownloadUrl (admin-only).
// Free books keep their files open: a printable moved earlier moves back.
// getBookFiles and getStoryPrintableDownload read the hidden addresses with the
// service role and hand them only to a reader whose purchase or membership
// covers the book.

import { isStoryFile } from "./bookFiles.ts";

// Labels in the specs text whose link is the whole book in some form.
const PAID_LABEL = /^(read for me|read along|read to myself|complete book|classroom reader|print interior|kindle ebook)(\s+(pdf|edition|html))?$/i;
const LABELLED_LINK = /(<strong>\s*([^<]{1,60}?)\s*:?\s*<\/strong>\s*)<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
// Plain-text specs ("Complete Book PDF: https://...") on a line of their own.
const PLAIN_LINK = /(^|\n|<br\s*\/?>)([ \t]*)([A-Za-z][A-Za-z ]{1,40}?)[ \t]*:[ \t]*(https?:\/\/[^\s<"]+)/gi;

// "Complete Book PDF" and "Read Along edition" file under the same key as
// "Complete book" and "Read Along".
function labelKey(label: string) {
  return String(label || "")
    .replace(/:$/, "")
    .trim()
    .toLowerCase()
    .replace(/\s+(pdf|edition|html)$/, "");
}

export function stripPaidSpecLinks(specs: string) {
  const links: Record<string, string> = {};
  const text = String(specs || "");
  const cleaned = text
    .replace(LABELLED_LINK, (whole, lead, label, href, inner) => {
      if (!PAID_LABEL.test(String(label || "").replace(/:$/, "").trim())) return whole;
      links[labelKey(label)] = String(href || "").trim();
      return `${lead}${inner}`;
    })
    .replace(PLAIN_LINK, (whole, start, indent, label, href) => {
      if (!PAID_LABEL.test(String(label || "").trim())) return whole;
      links[labelKey(label)] = String(href || "").trim();
      return `${start}${indent}${String(label).trim()}: included with the book`;
    });
  return { specs: cleaned, links, changed: cleaned !== text };
}

const filled = (value: any) => String(value || "").trim() !== "";

// Brings one book, and the complete-book printables stored beside it, in line
// with the rules above. Uses the service role; writes only what differs, so the
// workflow that calls it on every save settles after one pass.
export async function syncBookLocks(base44: any, bookId: string) {
  const db = base44.asServiceRole;
  const book = await db.entities.Book.get(bookId).catch(() => null);
  if (!book) return { bookId, found: false };
  const paid = book.isFree !== true;
  const patch: Record<string, any> = {};

  if (paid && filled(book.specs)) {
    const { specs, links, changed } = stripPaidSpecLinks(book.specs);
    if (changed) {
      // An address that lived only in the specs moves to its own hidden field.
      if (!filled(book.readAlongUrl) && (links["read for me"] || links["read along"])) {
        patch.readAlongUrl = links["read for me"] || links["read along"];
      }
      if (!filled(book.readToMyselfUrl) && links["read to myself"]) patch.readToMyselfUrl = links["read to myself"];
      if (!filled(book.completePdfUrl) && links["complete book"]) patch.completePdfUrl = links["complete book"];
      if (!filled(book.specsWithFileLinks)) patch.specsWithFileLinks = book.specs;
      patch.specs = specs;
    }
  }

  const hasReadForMe = filled(patch.readAlongUrl ?? book.readAlongUrl);
  const hasReadToMyself = filled(patch.readToMyselfUrl ?? book.readToMyselfUrl);

  const rows = await db.entities.Printable.filter({ related_book: book.id }, "sortOrder", 100).catch(() => []);
  const printables = (Array.isArray(rows) ? rows : rows?.items || []).filter((row: any) => isStoryFile(row));
  const moved: string[] = [];
  let storyFile = false;
  for (const row of printables) {
    if (paid && filled(row.downloadUrl)) {
      await db.entities.Printable.update(row.id, { lockedDownloadUrl: row.downloadUrl, downloadUrl: "" });
      moved.push(row.id);
      storyFile = true;
    } else if (!paid && !filled(row.downloadUrl) && filled(row.lockedDownloadUrl)) {
      await db.entities.Printable.update(row.id, { downloadUrl: row.lockedDownloadUrl, lockedDownloadUrl: "" });
      moved.push(row.id);
      storyFile = true;
    } else if (filled(row.downloadUrl) || filled(row.lockedDownloadUrl)) {
      storyFile = true;
    }
  }
  const hasCompletePdf = filled(patch.completePdfUrl ?? book.completePdfUrl) || storyFile;

  if (book.hasReadForMe !== hasReadForMe) patch.hasReadForMe = hasReadForMe;
  if (book.hasReadToMyself !== hasReadToMyself) patch.hasReadToMyself = hasReadToMyself;
  if (book.hasCompletePdf !== hasCompletePdf) patch.hasCompletePdf = hasCompletePdf;

  if (Object.keys(patch).length) await db.entities.Book.update(book.id, patch);
  return { bookId, found: true, paid, changed: Object.keys(patch), movedPrintables: moved };
}
