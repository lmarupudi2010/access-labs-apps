import assert from "node:assert/strict";
import test from "node:test";
import { isGoogleDriveFileUrl, isPaidStoryBook, publicShelfFileUrl } from "./paidDownloads.js";

test("a Google Drive download is not a public shelf link", () => {
  const drive = "https://drive.google.com/uc?export=download&id=abc";
  assert.equal(isGoogleDriveFileUrl(drive), true);
  assert.equal(isGoogleDriveFileUrl("https://drive.usercontent.google.com/download?id=abc"), true);
  assert.equal(isGoogleDriveFileUrl("https://docs.google.com/file/d/abc/view"), true);
  assert.equal(publicShelfFileUrl(drive), "");
});

test("a site-hosted file stays available on the public shelf", () => {
  const hosted = "https://media.base44.com/files/public/app/pack.pdf";
  assert.equal(isGoogleDriveFileUrl(hosted), false);
  assert.equal(publicShelfFileUrl(hosted), hosted);
});

test("a story file is paid unless the book is marked free", () => {
  assert.equal(isPaidStoryBook({ isFree: false, price: 6.99 }), true);
  assert.equal(isPaidStoryBook({ isFree: false, price: 0 }), true);
  assert.equal(isPaidStoryBook(null), true);
  assert.equal(isPaidStoryBook({ isFree: true, price: 0 }), false);
});
