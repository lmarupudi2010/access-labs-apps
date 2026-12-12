import assert from "node:assert/strict";
import test from "node:test";
import { isHiddenShelfDuplicate } from "./shelfDuplicates.js";

test("pair-set guides are hidden and the five-book records stay", () => {
  const hidden = [
    "6b17526da2227e641aa415c0",
    "6b17526e5038c7cfa6c09413",
    "6b1752711185d54ae84a02c9",
    "6b175273e73535dd440d93cd",
  ];
  const kept = [
    "6b175276802ac6f14b2acf7b",
    "6b1752783585c1ca8a75c511",
    "6b17527aff563d64da990e23",
    "6b17527bb7617979532eb4f1",
    "6b17527ca3947f67a56e314a",
  ];
  for (const id of hidden) assert.equal(isHiddenShelfDuplicate({ id }), true);
  for (const id of kept) assert.equal(isHiddenShelfDuplicate({ id }), false);
  assert.equal(isHiddenShelfDuplicate({ id: "someone-else" }), false);
});
