import test from "node:test";
import assert from "node:assert/strict";
import { pickColoringPagesFromTexts, samplePageNumbers, sampleSpreads } from "./coloringSample.js";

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

test("PDF text picks the cover and three pictures, not belongs-to, practice, or the certificate", () => {
  const texts = [
    "",
    "African Textile Patterns Coloring Book",
    "Copyright 2026",
    "This Book Belongs To",
    "Try Your Colors Here",
    "",
    "Try Your Colors Here",
    "",
    "",
    "Coloring Champion certificate",
  ];
  assert.deepEqual(pickColoringPagesFromTexts(texts, "African Textile Patterns Coloring Book"), [1, 6, 8, 9]);
});
