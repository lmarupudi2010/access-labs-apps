import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  coloringBookOpens,
  coloringPdfOnlyAvailable,
  coloringPdfOnlyFiles,
  isColoringAccessBook,
  readAlongGateApplies,
} from "./coloringAccess.js";
import { bookIsSellable, readAlongOpens } from "../../src/lib/bookSale.js";
import { decideDownload } from "./downloadAccess.js";

const farm = {
  id: "farm",
  title: "Down on the Farm",
  bookType: "Coloring Book",
  category: "Coloring Book",
  isPublished: true,
  isFree: false,
  readAlongEnabled: false,
  pageCount: 102,
};
const tessellations = {
  ...farm,
  id: "tess",
  title: "Tessellations and Tiles",
  readAlongEnabled: true,
  pageCount: 32,
};
const storyOff = {
  id: "story",
  title: "A Story",
  bookType: "Storybook",
  category: "Picture Book",
  isPublished: true,
  isFree: false,
  readAlongEnabled: false,
  pageCount: 12,
  hasReadForMe: true,
};
const storyOn = { ...storyOff, readAlongEnabled: true };

test("coloring books are recognised by type or category", () => {
  assert.equal(isColoringAccessBook(farm), true);
  assert.equal(isColoringAccessBook({ category: "Coloring Book" }), true);
  assert.equal(isColoringAccessBook({ bookType: "Activity/Workbook" }), false);
  assert.equal(isColoringAccessBook(storyOff), false);
  assert.equal(isColoringAccessBook(null), false);
});

test("the story read-along switch never applies to a coloring book", () => {
  assert.equal(readAlongGateApplies(farm), false);
  assert.equal(readAlongGateApplies(tessellations), false);
  assert.equal(readAlongGateApplies(farm, { forFiles: true }), false);
  assert.equal(readAlongGateApplies(storyOff), true);
  assert.equal(readAlongGateApplies(storyOff, { forFiles: true }), false);
  assert.equal(readAlongGateApplies(storyOn), false);
});

test("a coloring book stays sellable when read-along is off", () => {
  assert.equal(coloringBookOpens(farm), true);
  assert.equal(bookIsSellable(farm), true);
  assert.equal(bookIsSellable(tessellations), true);
  assert.equal(bookIsSellable({ ...farm, isFree: true }), false);
  assert.equal(bookIsSellable({ ...farm, isPublished: false }), false);
  assert.equal(readAlongOpens(storyOff), false);
  assert.equal(bookIsSellable(storyOff), false);
  assert.equal(bookIsSellable(storyOn), true);
});

test("coloring file answers carry the complete PDF only", () => {
  assert.deepEqual(
    coloringPdfOnlyFiles({
      completePdf: " https://example.test/farm.pdf ",
      readForMe: "https://example.test/read.html",
      readToMyself: "https://example.test/myself.html",
      readToMyselfPdf: "https://example.test/myself.pdf",
    }),
    {
      completePdf: "https://example.test/farm.pdf",
      readForMe: "",
      readToMyself: "",
      readToMyselfPdf: "",
    }
  );
  assert.deepEqual(coloringPdfOnlyAvailable({ completePdf: true, readForMe: true }), {
    completePdf: true,
    readForMe: false,
    readToMyself: false,
    readToMyselfPdf: false,
  });
});

test("a coloring download still needs membership, purchase or entitlement", () => {
  const printable = {
    id: "p-farm",
    related_book: "farm",
    category: "Complete Books",
    title: "Down on the Farm Complete Book",
    isPublished: true,
  };
  const reader = { id: "u1", role: "user", email: "r@example.com" };
  const bought = { hasAccess: true, accessType: "purchase" };
  const member = { hasAccess: true, accessType: "club" };
  const deniedReader = { hasAccess: false, accessType: null, reason: "read_along_disabled" };
  const decide = (args) =>
    decideDownload({
      kind: "printable",
      record: printable,
      user: reader,
      freeBookIds: [],
      membership: { member: false, familyPlus: false },
      book: farm,
      ...args,
    });

  assert.deepEqual(decide({ bookAccess: deniedReader }), { allowed: false, reason: "purchase_required" });
  assert.deepEqual(decide({ bookAccess: bought }), { allowed: true, reason: "book_entitlement" });
  assert.deepEqual(decide({ bookAccess: member }), { allowed: true, reason: "book_entitlement" });
  assert.deepEqual(
    decide({ user: null, bookAccess: { hasAccess: false, reason: "auth_required" } }),
    { allowed: false, reason: "auth_required" }
  );
});

test("download, preview, spreads, checkout and canvas do not apply a story reader check to coloring books", () => {
  const entitlements = readFileSync(new URL("./entitlements.ts", import.meta.url), "utf8");
  assert.match(entitlements, /readAlongGateApplies\(book, options\)/);
  assert.doesNotMatch(
    entitlements,
    /if \(book\.readAlongEnabled === false && !\(options && options\.forFiles === true\)\)/
  );

  const download = readFileSync(new URL("./protectedDownload.ts", import.meta.url), "utf8");
  assert.match(download, /checkBookAccess\(base44, user, bookId\)/);
  assert.doesNotMatch(download, /forFiles:\s*true/);

  const checkout = readFileSync(new URL("../functions/create-checkout/entry.ts", import.meta.url), "utf8");
  assert.match(checkout, /isColoringAccessBook\(book\)/);
  assert.match(checkout, /coloringBookOpens\(book\)/);

  const files = readFileSync(new URL("../functions/getBookFiles/entry.ts", import.meta.url), "utf8");
  assert.match(files, /coloringPdfOnlyFiles/);

  const canvas = readFileSync(new URL("../../src/pages/ColoringCanvasPage.jsx", import.meta.url), "utf8");
  assert.match(canvas, /isColoringAccessBook\(book\)/);
  assert.match(canvas, /artPdf = pdfUrl \|\| \(coloring \? "" : readerPdf\)/);
});
