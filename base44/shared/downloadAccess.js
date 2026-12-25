// Who may download the full file of a Printable, a DigitalProduct or a Book.
// Rao's rule: only the free read-along books (Book.isFree) and coloring books of
// at most FREE_COLORING_MAX_PAGES pages are fully free. The free read-along books
// are three: the storybooks The Friendship Tree, The Clever Little Ant and Maya's
// Magic Manners; the Draw Every Animal limit is one free book from each of its
// three collections (Draw Every Animal 1, 3 and 5), and every other part and
// every collection record is not free. Every other file, including one
// marked free, is sample-only for a visitor who has not bought it or does not
// hold a plan that includes it. Family Plus (a Plans record with printables_access "all")
// includes every printable and every digital product. Plain JS so the Deno
// functions and node:test load the same rules.

import { currentPlanNames, isCurrentPlan, planBaseName } from "./currentPlans.js";
import { isLiveMembershipRow } from "./membershipLifecycle.js";
import { isFreeSamplePrintable } from "./freeSamplePrintables.js";

export const SAMPLE_PAGES = 3;

// A coloring book this short is a full free download. The page count is the one
// stored on the record (Book.pageCount, DigitalProduct.page_count); a record with
// no page count is treated as longer.
export const FREE_COLORING_MAX_PAGES = 3;

const isColoring = (value) => /coloring/i.test(String(value || ""));

export function isFreeColoringBook(kind, record) {
  if (!record) return false;
  const pages = Number(kind === "digital" ? record.page_count : record.pageCount);
  const coloring = kind === "digital" ? isColoring(record.category) : isColoring(record.bookType);
  return coloring && Number.isFinite(pages) && pages > 0 && pages <= FREE_COLORING_MAX_PAGES;
}

// How many opening pages a sample may carry: up to SAMPLE_PAGES, and never more
// than half the file, so a short sheet is never handed over whole. A one-page
// sheet has no sample; its preview pictures stand in.
export function samplePageCount(totalPages) {
  const total = Math.max(0, Math.floor(Number(totalPages) || 0));
  return Math.min(SAMPLE_PAGES, Math.floor(total / 2));
}

const STORY_CATEGORIES = new Set(["complete books", "complete book", "storybook", "storybooks"]);

const lower = (value) => String(value ?? "").trim().toLowerCase();

// A complete-book file stored as a Printable. Its access follows the book it
// belongs to, so a reader who bought or subscribed to the book keeps its PDF.
export function isStoryFile(printable) {
  if (STORY_CATEGORIES.has(lower(printable?.category))) return true;
  const title = String(printable?.title || "");
  return /complete book/i.test(title) || /classroom reader/i.test(title);
}

// A DigitalProduct the store labels "Included in Family Plus": a printable
// pack, kit or bundle, a coloring book, or a record with no category (which
// the catalogue shows as a printable). Anything else (an eBook, a collection
// of stories, a parent guide) is "Included in Reader".
export function productNeedsFamilyPlus(product) {
  const category = String(product?.category || "").trim();
  if (!category) return true;
  return /printable|bundle|coloring/i.test(category);
}

// What the caller's live memberships open, from their active UserSubscription
// and ClubMember rows and the app's Plans records (null when they could not be
// read). A row counts only when its plan is a current paid plan (see
// currentPlans.js); it is Family Plus when that plan's printables_access is "all".
export function membershipFrom({ subscriptions = [], clubRows = [], plans = [], now = new Date() } = {}) {
  const current = plans ? currentPlanNames(plans) : null;
  const liveSubs = (subscriptions || []).filter(
    (s) =>
      s &&
      s.status === "active" &&
      (!s.currentPeriodEnd || new Date(s.currentPeriodEnd) >= now) &&
      isCurrentPlan(s.planName, current)
  );
  const liveClub = (clubRows || []).filter((c) => isLiveMembershipRow(c, now.getTime()) && isCurrentPlan(c.plan, current));
  const names = [...liveSubs.map((s) => s.planName), ...liveClub.map((c) => c.plan)].map(planBaseName).filter(Boolean);
  const allPrintables = new Set(
    (plans || [])
      .filter((p) => p && p.is_active !== false && lower(p.printables_access) === "all")
      .map((p) => planBaseName(p.name))
      .filter(Boolean)
  );
  return {
    member: liveSubs.length > 0 || liveClub.length > 0,
    familyPlus: names.some((name) => allPrintables.has(name)),
    planNames: names,
  };
}

const allow = (reason) => ({ allowed: true, reason });
const deny = (reason) => ({ allowed: false, reason });

// The one decision. `kind` is "printable", "digital" or "book".
//   record      the Printable, DigitalProduct or Book (read with the service role)
//   user        the signed-in caller, or null
//   freeBookIds ids of the published free books
//   membership  membershipFrom(...)
//   bookAccess  checkBookAccess(...) for the book the file belongs to, if any
//   purchased   true when a paid Base44Purchase of this DigitalProduct is the caller's
//   book        for a printable, the Book it belongs to (a Printable has no page count)
export function decideDownload({ kind, record, user, freeBookIds = [], membership, bookAccess, purchased = false, book = null }) {
  if (!record) return deny("not_found");
  if (user && user.role === "admin") return allow("admin");
  if (record.isPublished === false) return deny("not_found");

  const free = new Set((freeBookIds || []).map(String));
  const plan = membership || { member: false, familyPlus: false };
  const bookEntitled =
    !!bookAccess &&
    bookAccess.hasAccess === true &&
    bookAccess.accessType !== "free" &&
    bookAccess.accessType !== "guest_pass";

  if (kind === "book") {
    if (record.isFree === true && free.has(String(record.id))) return allow("free_book");
    if (isFreeColoringBook("book", record)) return allow("free_coloring");
    if (!user) return deny("auth_required");
    if (bookEntitled) return allow("book_entitlement");
    if (plan.familyPlus) return allow("family_plus");
    return deny("purchase_required");
  }

  if (kind === "printable") {
    const bookId = String(record.related_book || "").trim();
    if (bookId && free.has(bookId)) return allow("free_book");
    if (bookId && book && String(book.id) === bookId && isFreeColoringBook("book", book)) return allow("free_coloring");
    // A free try-it file (the Free Samples shelf) answers a visitor with no
    // account with its first page or two, so the promise on that page holds.
    // The whole file still needs a purchase, a plan or an admin.
    if (!user) return deny(isFreeSamplePrintable(record) ? "free_sample" : "auth_required");
    if (plan.familyPlus) return allow("family_plus");
    if (isStoryFile(record) && bookEntitled) return allow("book_entitlement");
    return deny(isStoryFile(record) ? "purchase_required" : "plan_required");
  }

  if (kind === "digital") {
    if (isFreeColoringBook("digital", record)) return allow("free_coloring");
    if (!user) return deny("auth_required");
    if (purchased) return allow("purchase");
    if (plan.familyPlus) return allow("family_plus");
    if (plan.member && !productNeedsFamilyPlus(record)) return allow("membership");
    return deny(record.isFree === true || record.status === "free" ? "plan_required" : "purchase_required");
  }

  return deny("not_found");
}

// The stored address of the full file, read only on the server after
// decideDownload allowed it. A Printable's own PDF (downloadUrl, or
// lockedDownloadUrl where syncPaidFileLocks moved a paid book's file), then (for
// a complete-book file) its book's PDF. A private copy made by
// copyPaidFilesToPrivate (an r2private:// reference) is preferred when present.
export function storedFileOf(kind, record, book) {
  const pick = (...values) => values.map((v) => String(v || "").trim()).find(Boolean) || "";
  const bookPrivate = (b) => (b?.privateFiles && typeof b.privateFiles === "object" ? b.privateFiles.completePdf : "");
  if (kind === "printable") {
    const own = pick(record?.downloadUrl, record?.lockedDownloadUrl);
    return {
      url: pick(own, book?.completePdfUrl),
      privateRef: pick(record?.privateFileRef, own ? "" : bookPrivate(book)),
    };
  }
  if (kind === "digital") return { url: pick(record?.downloadUrl), privateRef: pick(record?.file_uri) };
  if (kind === "book") return { url: pick(record?.completePdfUrl), privateRef: pick(bookPrivate(record)) };
  return { url: "", privateRef: "" };
}

// The pictures every visitor may see in place of the file: a printable's
// image and gallery, a product's previews, a book's gallery and cover.
export function previewImagesOf(kind, record) {
  const list = (...values) =>
    values
      .flat()
      .map((v) => String(v || "").trim())
      .filter((v) => /^https?:\/\//i.test(v));
  if (kind === "printable") return [...new Set(list(record?.galleryImages || [], record?.imageUrl))].slice(0, 8);
  if (kind === "digital") {
    return [...new Set(list(record?.page_previews || [], record?.preview_images || [], record?.imageUrl))].slice(0, 8);
  }
  if (kind === "book") return [...new Set(list(record?.galleryImages || [], record?.coverImageUrl))].slice(0, 8);
  return [];
}

// The fields a browser must never receive. Field-level read rules hide them
// from entity reads; functions that hand a record to the client strip them too.
export const PRIVATE_FILE_FIELDS = {
  printable: ["downloadUrl", "lockedDownloadUrl", "privateFileRef", "drive_file_id", "drive_backup_url"],
  digital: ["downloadUrl", "file_uri", "legacy_files"],
  book: ["completePdfUrl", "coverWrapPdfUrl", "sourceCoverPdfUrl", "sourcePdfUrl", "privateFiles"],
};

export function withoutFileFields(kind, record) {
  if (!record || typeof record !== "object") return record;
  const copy = { ...record };
  for (const field of PRIVATE_FILE_FIELDS[kind] || []) delete copy[field];
  return copy;
}