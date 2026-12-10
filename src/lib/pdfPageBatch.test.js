import assert from "node:assert/strict";
import test from "node:test";
import { batchWindow, listBatch, pageRenderPixels, PAGE_BATCH_SIZE } from "./pdfPageBatch.js";

test("a book opens on pages 1 through 10", () => {
  const first = batchWindow(0, 25);
  assert.deepEqual(first.pages, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(first.hasPrevious, false);
  assert.equal(first.hasNext, true);
  assert.equal(PAGE_BATCH_SIZE, 10);
});

test("the next control asks for the following ten pages", () => {
  const second = batchWindow(1, 25);
  assert.deepEqual(second.pages, [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  assert.equal(second.hasPrevious, true);
  assert.equal(second.hasNext, true);
});

test("the last batch stops at the end of the book", () => {
  const last = batchWindow(2, 25);
  assert.deepEqual(last.pages, [21, 22, 23, 24, 25]);
  assert.equal(last.hasNext, false);
  const past = batchWindow(9, 25);
  assert.deepEqual(past.pages, [21, 22, 23, 24, 25]);
});

test("a short book has no next batch", () => {
  const only = batchWindow(0, 4);
  assert.deepEqual(only.pages, [1, 2, 3, 4]);
  assert.equal(only.hasNext, false);
});

test("coloring pages keep their own page numbers inside a batch of ten", () => {
  const pages = Array.from({ length: 16 }, (_, index) => ({ pageNumber: index + 4 }));
  const first = listBatch(pages, 0);
  assert.deepEqual(first.items.map((page) => page.pageNumber), [4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  assert.equal(first.hasNext, true);
  const second = listBatch(pages, 1);
  assert.deepEqual(second.items.map((page) => page.pageNumber), [14, 15, 16, 17, 18, 19]);
  assert.equal(second.hasNext, false);
});

test("a phone paints each page above its screen pixels", () => {
  assert.equal(pageRenderPixels(360, 3), 1280);
  assert.equal(pageRenderPixels(800, 2), 1600);
  assert.equal(pageRenderPixels(900, 3), 2000);
});
