import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bookIsSellable, readAlongOpens } from "./bookSale.js";

describe("books that do not open are not sold", () => {
  it("opens when the read-along edition or pages exist", () => {
    assert.equal(readAlongOpens({ isPublished: true, hasReadForMe: true }), true);
    assert.equal(readAlongOpens({ isPublished: true, pageCount: 12 }), true);
  });

  it("does not sell a book with no reader and no pages", () => {
    const book = { isPublished: true, isFree: false, price: 4.99 };
    assert.equal(readAlongOpens(book), false);
    assert.equal(bookIsSellable(book), false);
  });

  it("does not sell a free book or a book whose reader is switched off", () => {
    assert.equal(bookIsSellable({ isPublished: true, isFree: true, hasReadForMe: true }), false);
    assert.equal(bookIsSellable({ isPublished: true, readAlongEnabled: false, hasReadForMe: true }), false);
  });

  it("sells a coloring book even when the story reader is switched off", () => {
    assert.equal(
      bookIsSellable({
        isPublished: true,
        isFree: false,
        bookType: "Coloring Book",
        readAlongEnabled: false,
        pageCount: 102,
      }),
      true
    );
  });
});
