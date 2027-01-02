import test from "node:test";
import assert from "node:assert/strict";
import { rankBookMatches } from "./searchRank.js";

test("an exact catalogue number ranks ahead of a partial match", () => {
  const books = [
    { title: "Other Story", catalogNumber: "ST-1267" },
    { title: "The Hidden Key in the Garden", catalogNumber: "ST-0267" },
  ];
  const hits = rankBookMatches(books, "0267");
  assert.equal(hits[0].title, "The Hidden Key in the Garden");
});
