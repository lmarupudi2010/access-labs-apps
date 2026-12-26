import test from "node:test";
import assert from "node:assert/strict";
import { closeTitles, editDistance, wordMatches } from "./searchFuzzy.js";

test("dinosar is one edit from dinosaur", () => {
  assert.equal(editDistance("dinosar", "dinosaur"), 1);
  assert.equal(wordMatches("dinosaur coloring book", "dinosar"), true);
});

test("closeTitles suggests the near title", () => {
  const hits = closeTitles(
    [{ title: "Dinosaur Coloring Book" }, { title: "The Clever Little Ant" }],
    "dinosar"
  );
  assert.equal(hits[0].title, "Dinosaur Coloring Book");
});
