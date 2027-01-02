import test from "node:test";
import assert from "node:assert/strict";
import { rawPagesNeedText } from "./readerPdfText.js";

test("pages with pictures and no words still need story text", () => {
  assert.equal(
    rawPagesNeedText([{ pageNumber: 1, pageText: "", illustrationUrl: "https://example.test/p1.jpg" }]),
    true
  );
});

test("a page that already has words does not need a PDF fill", () => {
  assert.equal(rawPagesNeedText([{ pageNumber: 1, pageText: "<p>Mia found a tree.</p>" }]), false);
});
