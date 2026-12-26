import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bookFileOpensReader, pageOpensReader, pagesOpenReader } from "./readerOpen.js";

describe("a story opens only when the reader has real pages or a file", () => {
  it("rejects an empty page row", () => {
    assert.equal(pageOpensReader({ pageNumber: 1, pageText: "", illustrationUrl: "" }), false);
    assert.equal(pagesOpenReader([{ pageNumber: 1 }, { pageNumber: 2, pageText: "<p></p>" }]), false);
  });

  it("opens when a story page has text or a picture", () => {
    assert.equal(pageOpensReader({ pageNumber: 1, pageText: "<p>Maya meets friends.</p>" }), true);
    assert.equal(pageOpensReader({ pageNumber: 2, illustrationUrl: "https://media.example.com/p2.jpg" }), true);
  });

  it("opens from a stored edition file when the record has a real address", () => {
    assert.equal(bookFileOpensReader({ hasCompletePdf: true, completePdfUrl: "" }), false);
    assert.equal(bookFileOpensReader({ completePdfUrl: "https://media.example.com/book.pdf" }), true);
  });
});
