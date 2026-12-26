import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PRIVATE_FILE_FIELDS,
  decideDownload,
  isStoryFile,
  membershipFrom,
  previewImagesOf,
  productNeedsFamilyPlus,
  samplePageCount,
  storedFileOf,
  withoutFileFields,
} from "./downloadAccess.js";
import * as clientLabels from "../../src/lib/downloadMessages.js";

const FREE = ["maya", "ant", "tree"];
const visitor = null;
const reader = { id: "u1", role: "user", email: "r@example.com" };
const admin = { id: "a1", role: "admin" };
const familyPlus = { member: true, familyPlus: true };
const readerPlan = { member: true, familyPlus: false };
const nobody = { member: false, familyPlus: false };
const bought = { hasAccess: true, accessType: "purchase" };
const subscribed = { hasAccess: true, accessType: "subscription" };
const guestPass = { hasAccess: true, accessType: "guest_pass" };
const freeAccess = { hasAccess: true, accessType: "free" };

const decide = (args) => decideDownload({ freeBookIds: FREE, membership: nobody, ...args });

test("a free read-along book's PDF and its printables download for everyone", () => {
  const book = { id: "maya", isFree: true, isPublished: true };
  assert.deepEqual(decide({ kind: "book", record: book, user: visitor }), { allowed: true, reason: "free_book" });
  const sheet = { id: "p1", related_book: "maya", category: "Coloring Pages" };
  assert.equal(decide({ kind: "printable", record: sheet, user: visitor }).allowed, true);
  const story = { id: "p2", related_book: "ant", category: "Complete Books", title: "The Clever Little Ant Complete Book" };
  assert.equal(decide({ kind: "printable", record: story, user: visitor }).allowed, true);
});

test("a book flagged isFree but not in the free list stays gated", () => {
  const book = { id: "other", isFree: true };
  assert.equal(decide({ kind: "book", record: book, user: visitor }).allowed, false);
});

test("every other printable is sample-only for a visitor or a signed-in reader without a plan", () => {
  const sheet = { id: "p3", related_book: "paid-book", category: "Worksheets" };
  assert.deepEqual(decide({ kind: "printable", record: sheet, user: visitor }), { allowed: false, reason: "auth_required" });
  assert.deepEqual(decide({ kind: "printable", record: sheet, user: reader }), { allowed: false, reason: "plan_required" });
  const loose = { id: "p4", category: "Planners" };
  assert.equal(decide({ kind: "printable", record: loose, user: reader }).allowed, false);
});

test("Family Plus includes every printable, story files included", () => {
  const sheet = { id: "p3", related_book: "paid-book", category: "Worksheets" };
  assert.deepEqual(decide({ kind: "printable", record: sheet, user: reader, membership: familyPlus }), {
    allowed: true,
    reason: "family_plus",
  });
  const story = { id: "p5", related_book: "paid-book", category: "Complete Books" };
  assert.equal(decide({ kind: "printable", record: story, user: reader, membership: familyPlus }).allowed, true);
});

test("a book's buyers and subscribers keep its complete-book file, not the other sheets", () => {
  const story = { id: "p5", related_book: "paid-book", category: "Complete Books" };
  assert.deepEqual(decide({ kind: "printable", record: story, user: reader, bookAccess: bought }), {
    allowed: true,
    reason: "book_entitlement",
  });
  assert.equal(decide({ kind: "printable", record: story, user: reader, bookAccess: subscribed }).allowed, true);
  const sheet = { id: "p3", related_book: "paid-book", category: "Worksheets" };
  assert.equal(
    decide({ kind: "printable", record: sheet, user: reader, bookAccess: bought, membership: readerPlan }).allowed,
    false
  );
  assert.deepEqual(decide({ kind: "printable", record: story, user: reader }), {
    allowed: false,
    reason: "purchase_required",
  });
});

test("a guest pass or a free-access answer does not unlock a full file", () => {
  const story = { id: "p5", related_book: "paid-book", category: "Complete Books" };
  assert.equal(decide({ kind: "printable", record: story, user: reader, bookAccess: guestPass }).allowed, false);
  const book = { id: "paid-book" };
  assert.equal(decide({ kind: "book", record: book, user: reader, bookAccess: guestPass }).allowed, false);
  assert.equal(decide({ kind: "book", record: book, user: reader, bookAccess: freeAccess }).allowed, false);
});

test("a book's PDF goes to its buyers, subscribers and Family Plus", () => {
  const book = { id: "paid-book" };
  assert.equal(decide({ kind: "book", record: book, user: visitor }).reason, "auth_required");
  assert.equal(decide({ kind: "book", record: book, user: reader }).reason, "purchase_required");
  assert.equal(decide({ kind: "book", record: book, user: reader, bookAccess: bought }).allowed, true);
  assert.equal(decide({ kind: "book", record: book, user: reader, bookAccess: subscribed }).allowed, true);
  assert.equal(decide({ kind: "book", record: book, user: reader, membership: familyPlus }).allowed, true);
});

test("digital products: buyers, Family Plus, and members for Reader items", () => {
  const pack = { id: "d1", category: "Printable Pack", isFree: false };
  const ebook = { id: "d2", category: "eBook", isFree: false };
  const freebie = { id: "d3", category: "Coloring Book", isFree: true };
  assert.equal(decide({ kind: "digital", record: pack, user: visitor }).reason, "auth_required");
  assert.equal(decide({ kind: "digital", record: pack, user: reader }).reason, "purchase_required");
  assert.deepEqual(decide({ kind: "digital", record: pack, user: reader, purchased: true }), {
    allowed: true,
    reason: "purchase",
  });
  assert.equal(decide({ kind: "digital", record: pack, user: reader, membership: familyPlus }).allowed, true);
  assert.equal(decide({ kind: "digital", record: pack, user: reader, membership: readerPlan }).allowed, false);
  assert.deepEqual(decide({ kind: "digital", record: ebook, user: reader, membership: readerPlan }), {
    allowed: true,
    reason: "membership",
  });
  assert.equal(decide({ kind: "digital", record: freebie, user: reader }).reason, "plan_required");
  assert.equal(decide({ kind: "digital", record: freebie, user: reader, membership: familyPlus }).allowed, true);
});

test("an admin always gets the file; an unpublished record is hidden from everyone else", () => {
  const draft = { id: "p9", isPublished: false, category: "Worksheets" };
  assert.equal(decide({ kind: "printable", record: draft, user: admin }).allowed, true);
  assert.equal(decide({ kind: "printable", record: draft, user: reader, membership: familyPlus }).reason, "not_found");
  assert.equal(decide({ kind: "printable", record: null, user: reader }).reason, "not_found");
  assert.equal(decide({ kind: "other", record: { id: "x" }, user: reader }).allowed, false);
});

test("membershipFrom: only a live plan named like a Plans record with every printable is Family Plus", () => {
  const plans = [
    { name: "Family Plus", printables_access: "all", is_active: true, monthly_usd: 12.99 },
    { name: "Reader", printables_access: "none", is_active: true, monthly_usd: 6.99 },
    { name: "Old Plus", printables_access: "all", is_active: false, yearly_usd: 99 },
  ];
  const now = new Date("2026-12-11T00:00:00Z");
  assert.deepEqual(
    membershipFrom({ subscriptions: [{ status: "active", planName: "family plus" }], plans, now }).familyPlus,
    true
  );
  assert.equal(
    membershipFrom({ subscriptions: [{ status: "active", planName: "Family Plus (yearly)" }], plans, now }).familyPlus,
    true
  );
  assert.equal(membershipFrom({ subscriptions: [{ status: "active", planName: "Reader" }], plans, now }).familyPlus, false);
  assert.equal(membershipFrom({ subscriptions: [{ status: "active", planName: "Reader (monthly)" }], plans, now }).member, true);
  assert.equal(membershipFrom({ subscriptions: [{ status: "active", planName: "Old Plus" }], plans, now }).familyPlus, false);
  assert.equal(membershipFrom({ subscriptions: [{ status: "active", planName: "Old Plus" }], plans, now }).member, true);
  assert.equal(membershipFrom({ subscriptions: [{ status: "cancelled", planName: "Family Plus" }], plans, now }).member, false);
  assert.equal(
    membershipFrom({
      subscriptions: [{ status: "active", planName: "Family Plus", currentPeriodEnd: "2026-01-01T00:00:00Z" }],
      plans,
      now,
    }).member,
    false
  );
  assert.equal(membershipFrom({ clubRows: [{ status: "active", plan: "Family Plus" }], plans, now }).familyPlus, true);
  assert.deepEqual(membershipFrom(), { member: false, familyPlus: false, planNames: [] });
});

test("membershipFrom: a row on a retired plan name or the free plan is no membership", () => {
  const plans = [
    { name: "Reader", monthly_usd: 6.99 },
    { name: "Free", monthly_usd: 0, yearly_usd: 0 },
  ];
  for (const planName of ["All Access Books", "All Access Books (annual)", "Family Club", "Free", ""]) {
    assert.equal(membershipFrom({ subscriptions: [{ status: "active", planName }], plans }).member, false, planName);
    assert.equal(membershipFrom({ clubRows: [{ status: "active", plan: planName }], plans }).member, false, planName);
  }
  // Plans unreadable: rows are honoured rather than locking every member out.
  assert.equal(membershipFrom({ subscriptions: [{ status: "active", planName: "Reader" }], plans: null }).member, true);
});

test("a coloring book of 3 pages or fewer is a free download; longer or uncounted ones are sample-only", () => {
  for (const pages of [1, 2, 3]) {
    const product = { id: `c${pages}`, category: "Coloring Book", page_count: pages, isPublished: true };
    assert.deepEqual(decide({ kind: "digital", record: product, user: visitor }), { allowed: true, reason: "free_coloring" });
    const book = { id: `b${pages}`, bookType: "Coloring Book", pageCount: pages, isPublished: true };
    assert.deepEqual(decide({ kind: "book", record: book, user: visitor }), { allowed: true, reason: "free_coloring" });
    const sheet = { id: `p${pages}`, related_book: `b${pages}`, category: "Coloring Pages" };
    assert.deepEqual(decide({ kind: "printable", record: sheet, user: visitor, book }), { allowed: true, reason: "free_coloring" });
  }
  for (const pages of [4, 36, 0, null, undefined, "", "abc"]) {
    const product = { id: "c", category: "Coloring Book", page_count: pages, isPublished: true, isFree: true };
    assert.equal(decide({ kind: "digital", record: product, user: reader }).allowed, false, String(pages));
    const book = { id: "b", bookType: "Coloring Book", pageCount: pages, isPublished: true };
    assert.equal(decide({ kind: "book", record: book, user: reader }).allowed, false, String(pages));
  }
  // The page count only frees coloring books, and a printable only through its own book.
  assert.equal(decide({ kind: "digital", record: { id: "x", category: "Printable Pack", page_count: 2 }, user: reader }).allowed, false);
  const short = { id: "b1", bookType: "Coloring Book", pageCount: 2 };
  assert.equal(decide({ kind: "printable", record: { id: "p", related_book: "other" }, user: reader, book: short }).allowed, false);
});

test("the client's free label matches the server's coloring rule", () => {
  assert.equal(clientLabels.freeLabelFor("digital", { category: "Coloring Book", page_count: 3 }), "Free");
  assert.equal(clientLabels.freeLabelFor("digital", { category: "Coloring Book", page_count: 4 }), "Free sample");
  assert.equal(clientLabels.freeLabelFor("digital", { category: "Coloring Book" }), "Free sample");
  assert.equal(clientLabels.freeLabelFor("digital", { category: "Printable Pack", page_count: 2 }), "Free sample");
  assert.equal(clientLabels.isFreeColoringBook("book", { bookType: "Coloring Book", pageCount: 2 }), true);
});

test("a sample never carries the whole file", () => {
  assert.equal(samplePageCount(0), 0);
  assert.equal(samplePageCount(1), 0);
  assert.equal(samplePageCount(2), 1);
  assert.equal(samplePageCount(3), 1);
  assert.equal(samplePageCount(4), 2);
  assert.equal(samplePageCount(6), 3);
  assert.equal(samplePageCount(240), 3);
  assert.equal(samplePageCount("x"), 0);
});

test("story files are recognised by category or title", () => {
  assert.equal(isStoryFile({ category: "Complete Books" }), true);
  assert.equal(isStoryFile({ category: "storybook" }), true);
  assert.equal(isStoryFile({ title: "Maya - Classroom Reader" }), true);
  assert.equal(isStoryFile({ category: "Worksheets", title: "Maya worksheet" }), false);
});

test("the stored file is read from the record, then the book for a story file", () => {
  assert.deepEqual(storedFileOf("printable", { downloadUrl: " https://x/a.pdf " }, null), { url: "https://x/a.pdf", privateRef: "" });
  assert.deepEqual(storedFileOf("printable", {}, { completePdfUrl: "https://x/b.pdf" }), { url: "https://x/b.pdf", privateRef: "" });
  assert.deepEqual(storedFileOf("digital", { file_uri: "private/c.pdf" }), { url: "", privateRef: "private/c.pdf" });
  assert.deepEqual(storedFileOf("book", { completePdfUrl: "https://x/d.pdf" }), { url: "https://x/d.pdf", privateRef: "" });
});

test("a locked or privately copied file is still found", () => {
  assert.deepEqual(storedFileOf("printable", { lockedDownloadUrl: "https://x/l.pdf", privateFileRef: "r2private://p" }, null), {
    url: "https://x/l.pdf",
    privateRef: "r2private://p",
  });
  const book = { completePdfUrl: "https://x/b.pdf", privateFiles: { completePdf: "r2private://b" } };
  assert.deepEqual(storedFileOf("printable", {}, book), { url: "https://x/b.pdf", privateRef: "r2private://b" });
  assert.deepEqual(storedFileOf("printable", { downloadUrl: "https://x/own.pdf" }, book), { url: "https://x/own.pdf", privateRef: "" });
  assert.deepEqual(storedFileOf("book", book), { url: "https://x/b.pdf", privateRef: "r2private://b" });
});

test("previews only list picture addresses, never the file", () => {
  const sheet = { downloadUrl: "https://x/a.pdf", imageUrl: "https://x/a.png", galleryImages: ["https://x/b.png", "nope"] };
  assert.deepEqual(previewImagesOf("printable", sheet), ["https://x/b.png", "https://x/a.png"]);
  const book = { completePdfUrl: "https://x/d.pdf", coverImageUrl: "https://x/cover.png" };
  assert.deepEqual(previewImagesOf("book", book), ["https://x/cover.png"]);
});

test("withoutFileFields strips every private field and keeps the rest", () => {
  const product = { id: "d1", title: "Pack", downloadUrl: "u", file_uri: "f", legacy_files: ["l"] };
  assert.deepEqual(withoutFileFields("digital", product), { id: "d1", title: "Pack" });
  assert.equal(product.downloadUrl, "u");
});

test("the client's Family Plus label matches the server's rule", () => {
  for (const category of ["", "Printable Pack", "Bundle", "Coloring Book", "eBook", "Book Collection", "Parent Guide"]) {
    assert.equal(clientLabels.productNeedsFamilyPlus({ category }), productNeedsFamilyPlus({ category }), category);
  }
});

test("every locked reason has a message; sign-in and plan reasons offer the next step", () => {
  assert.equal(clientLabels.lockedMessageFor("auth_required", "book").action.login, true);
  assert.match(clientLabels.lockedMessageFor("auth_required", "digital").text, /Buy this pack/);
  assert.equal(clientLabels.lockedMessageFor("plan_required").action.to, "/Membership");
  assert.equal(clientLabels.lockedMessageFor("purchase_required", "digital").action.to, "/Membership");
  assert.equal(clientLabels.lockedMessageFor("rate_limited").action, null);
  assert.ok(clientLabels.lockedMessageFor("anything").text);
});

test("the stored file fields are hidden from every non-admin entity read", () => {
  const entity = { printable: "Printable", digital: "DigitalProduct", book: "Book" };
  for (const [kind, fields] of Object.entries(PRIVATE_FILE_FIELDS)) {
    const schema = JSON.parse(readFileSync(new URL(`../entities/${entity[kind]}.jsonc`, import.meta.url), "utf8"));
    for (const field of fields) {
      const property = schema.properties[field];
      assert.ok(property, `${entity[kind]}.${field} exists`);
      const read = property.rls?.read;
      assert.ok(read, `${entity[kind]}.${field} has a read rule`);
      const text = JSON.stringify(read);
      assert.match(text, /"role":"admin"/, `${entity[kind]}.${field} admits admins`);
      assert.doesNotMatch(text, /"role":"user"/, `${entity[kind]}.${field} is not readable by every user`);
      // Besides admins and the record's creator, only a free book's own PDF is open.
      for (const branch of read.$or || []) {
        const ok = branch.user_condition?.role === "admin" || branch.created_by_id || (kind === "book" && branch["data.isFree"] === true);
        assert.ok(ok, `${entity[kind]}.${field} opens only to admins, the creator or a free book`);
      }
    }
  }
});

// The Draw Every Animal collections (ST-0658, ST-0659, ST-0660) share five books.
// One book per collection stays free (books 1, 3 and 5); every other part, and
// each collection record, is sample-only, and its full file is a private reference
// with no public address left on the record.
test("Draw Every Animal: three books are free, every other part is sample-only and private", () => {
  const FREE_DEA = ["dea1", "dea3", "dea5"];
  const decideDea = (args) => decideDownload({ freeBookIds: FREE_DEA, membership: nobody, ...args });
  const free = [
    { id: "dea1", isFree: true },
    { id: "dea3", isFree: true },
    { id: "dea5", isFree: true },
  ];
  const paid = [
    { id: "dea2", isFree: false, privateFiles: { completePdf: "mp/private/dea2.pdf" } },
    { id: "dea4", isFree: false, privateFiles: { completePdf: "mp/private/dea4.pdf" } },
    { id: "st0658", isFree: false, privateFiles: { completePdf: "mp/private/st0658.pdf" } },
    { id: "st0659", isFree: false, privateFiles: { completePdf: "mp/private/st0659.pdf" } },
    { id: "st0660", isFree: false, privateFiles: { completePdf: "mp/private/st0660.pdf" } },
  ];
  for (const book of free) {
    assert.deepEqual(decideDea({ kind: "book", record: book, user: visitor }), { allowed: true, reason: "free_book" });
  }
  for (const book of paid) {
    assert.equal(decideDea({ kind: "book", record: book, user: visitor }).allowed, false);
    assert.equal(decideDea({ kind: "book", record: book, user: reader, membership: readerPlan, bookAccess: null }).allowed, false);
    assert.equal(decideDea({ kind: "book", record: book, user: reader, bookAccess: bought }).allowed, true);
    assert.equal(decideDea({ kind: "book", record: book, user: reader, membership: familyPlus }).allowed, true);
    assert.equal(decideDea({ kind: "book", record: book, user: admin }).allowed, true);
    assert.deepEqual(storedFileOf("book", book), { url: "", privateRef: book.privateFiles.completePdf });
  }
  const part = { id: "pp1", related_book: "st0660", category: "Complete Books", title: "Complete 5-Book Collection - Part 1 of 3", privateFileRef: "mp/private/part1.pdf" };
  assert.equal(decideDea({ kind: "printable", record: part, user: visitor }).allowed, false);
  assert.equal(decideDea({ kind: "printable", record: part, user: reader, bookAccess: bought }).allowed, true);
  assert.deepEqual(storedFileOf("printable", part, paid[4]), { url: "", privateRef: "mp/private/part1.pdf" });
});
