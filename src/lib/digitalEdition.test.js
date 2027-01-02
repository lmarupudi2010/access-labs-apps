import test from "node:test";
import assert from "node:assert/strict";
import { digitalEditionPath } from "./digitalEdition.js";

test("digital edition opens the read-along player", () => {
  assert.equal(digitalEditionPath({ id: "abc" }), "/read-along/abc?mode=readToMe");
});

test("digital edition path is empty without a book id", () => {
  assert.equal(digitalEditionPath({}), "");
});
