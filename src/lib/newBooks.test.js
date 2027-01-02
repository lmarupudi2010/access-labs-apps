import test from "node:test";
import assert from "node:assert/strict";
import { addedWithinLastWeek, booksAddedThisWeek } from "./newBooks.js";

const NOW = Date.parse("2027-01-02T00:00:00Z");

test("a book added six days ago is still new", () => {
  assert.equal(addedWithinLastWeek({ created_date: "2026-12-27T00:00:00Z" }, NOW), true);
});

test("a book added eight days ago is not new", () => {
  assert.equal(addedWithinLastWeek({ created_date: "2026-12-24T00:00:00Z" }, NOW), false);
});

test("booksAddedThisWeek keeps only the last seven days, newest first", () => {
  const books = [
    { id: "old", created_date: "2026-12-20T00:00:00Z" },
    { id: "newer", created_date: "2027-01-01T00:00:00Z" },
    { id: "new", created_date: "2026-12-30T00:00:00Z" },
  ];
  assert.deepEqual(
    booksAddedThisWeek(books, NOW).map((book) => book.id),
    ["newer", "new"]
  );
});
