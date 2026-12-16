import test from "node:test";
import assert from "node:assert/strict";
import { printableColoringPath, supportsOnScreenColoring } from "./printableColoring.js";

test("activity packs and colouring sheets support on-screen color", () => {
  assert.equal(supportsOnScreenColoring({ category: "Activity Packs" }), true);
  assert.equal(supportsOnScreenColoring({ category: "Coloring Pages" }), true);
  assert.equal(supportsOnScreenColoring({ skill: "Colouring" }), true);
  assert.equal(supportsOnScreenColoring({ category: "Worksheets" }), false);
});

test("printable color path", () => {
  assert.equal(printableColoringPath("the-turtle-who-loved-speed-activity-pack", 3), "/printable-color/the-turtle-who-loved-speed-activity-pack/3");
});