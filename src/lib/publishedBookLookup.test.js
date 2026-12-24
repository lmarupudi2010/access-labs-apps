import assert from "node:assert/strict";
import test from "node:test";
import { pickPublishedBook } from "./publishedBookLookup.js";

test("published Glass Beneath the Tide wins over the unpublished folder 805 copy", () => {
  const found = pickPublishedBook([
    { id: "805", folderNumber: "805", isPublished: false, slug: "glass-beneath-the-tide" },
    { id: "123", folderNumber: "123", isPublished: true, slug: "glass-beneath-the-tide" },
  ]);
  assert.equal(found.id, "123");
});

test("a slug with only an unpublished row stays not found", () => {
  assert.equal(
    pickPublishedBook([{ id: "805", isPublished: false }]),
    null
  );
});
