import test from "node:test";
import assert from "node:assert/strict";
import { readAlongCountLabel, readAlongLibraryBooks } from "./readAlongLibrary.js";

test("readAlongLibraryBooks keeps every published Read for Me edition", () => {
  const books = [
    { id: "1", title: "A", hasReadForMe: true, isPublished: true },
    { id: "2", title: "B", readAlongUrl: "https://example.test/b", isPublished: true },
    { id: "3", title: "C", readAlongEnabled: true, isPublished: true },
    { id: "4", title: "D", hasReadForMe: false, isPublished: true },
  ];
  const listed = readAlongLibraryBooks(books);
  assert.deepEqual(listed.map((book) => book.id), ["1", "2"]);
});

test("readAlongCountLabel matches the home page wording", () => {
  assert.equal(readAlongCountLabel(1), "1 Read for Me edition");
  assert.equal(readAlongCountLabel(647), "647 Read for Me editions");
});
