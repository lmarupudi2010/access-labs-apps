import test from "node:test";
import assert from "node:assert/strict";
import {
  guestColoringPdfPageNumbers,
  guestColoringSamplePageNumbers,
  picturePageNumbersFromTexts,
  previewColoringPdfPagesFromPictures,
  samplePageNumbers,
  sampleSpreads,
} from "./coloringSample.js";

test("samples are the cover and three pictures, never the title or copyright page", () => {
  const spreads = [
    { pageNumber: 1, illustrationUrl: "cover", pageText: "Horses" },
    { pageNumber: 2, illustrationUrl: "title", pageText: "Horses Coloring Book" },
    { pageNumber: 3, illustrationUrl: "copy", pageText: "Copyright 2026" },
    { pageNumber: 4, illustrationUrl: "p1", pageText: "" },
    { pageNumber: 5, illustrationUrl: "p2", pageText: "" },
    { pageNumber: 6, illustrationUrl: "p3", pageText: "" },
    { pageNumber: 7, illustrationUrl: "p4", pageText: "" },
  ];
  const sample = sampleSpreads(spreads);
  assert.deepEqual(
    sample.map((page) => page.pageNumber),
    [1, 4, 6, 7]
  );
});

test("a short book title still marks its own title page", () => {
  const spreads = [
    { pageNumber: 1, illustrationUrl: "cover", pageText: "" },
    { pageNumber: 2, illustrationUrl: "title", pageText: "Owl" },
    { pageNumber: 3, illustrationUrl: "copy", pageText: "Copyright 2026" },
    { pageNumber: 4, illustrationUrl: "p1", pageText: "" },
    { pageNumber: 5, illustrationUrl: "p2", pageText: "" },
    { pageNumber: 6, illustrationUrl: "p3", pageText: "" },
  ];
  const sample = sampleSpreads(spreads, "Owl");
  assert.deepEqual(
    sample.map((page) => page.pageNumber),
    [1, 4, 5, 6]
  );
});

test("sample page numbers stay within four pages", () => {
  assert.deepEqual(samplePageNumbers(20, [4, 5, 6, 7, 8, 18]), [1, 4, 7, 18]);
});

test("a guest coloring sample is the first two pictures, and the sample PDF stops there", () => {
  const spreads = [
    { pageNumber: 1, illustrationUrl: "cover", pageText: "Farm" },
    { pageNumber: 2, illustrationUrl: "title", pageText: "Farm Coloring Book" },
    { pageNumber: 3, illustrationUrl: "p1", pageText: "" },
    { pageNumber: 4, illustrationUrl: "p2", pageText: "" },
    { pageNumber: 14, illustrationUrl: "mid", pageText: "" },
    { pageNumber: 24, illustrationUrl: "end", pageText: "" },
  ];
  assert.deepEqual(guestColoringSamplePageNumbers(spreads, "Farm"), [3, 4]);
  assert.deepEqual(guestColoringPdfPageNumbers(spreads, "Farm"), [1, 2, 3, 4]);
});

test("a coloring PDF sample skips practice pages and the closing certificate", () => {
  const texts = [
    "",
    "This Book Belongs To Name:",
    "Try Your Colors Here",
    "A horse in a field",
    "Try Your Colors Here",
    "A pony at the fence",
    "Try Your Colors Here",
    "Coloring Champion! This certificate is proudly given to",
  ];
  assert.deepEqual(picturePageNumbersFromTexts(texts, "Horses and Ponies Coloring Book"), [4, 6]);
  assert.deepEqual(previewColoringPdfPagesFromPictures([4, 6, 8, 10]), [1, 4, 8, 10]);
});
