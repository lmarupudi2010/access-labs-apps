import test from "node:test";
import assert from "node:assert/strict";
import { displayTitle } from "./displayTitle.js";

test("file-name titles become readable", () => {
  assert.equal(displayTitle("556b_the Indoor Field Day Surprise"), "The Indoor Field Day Surprise");
  assert.equal(displayTitle("Maya's Magic Manners"), "Maya's Magic Manners");
  assert.equal(displayTitle(""), "");
});
