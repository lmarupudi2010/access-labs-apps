import test from "node:test";
import assert from "node:assert/strict";
import { bandForLowestAge } from "./ageBands.js";

test("a book whose lowest age is 13 stays on the Teens band", () => {
  assert.equal(bandForLowestAge({ age_min: 13, age_max: 17 }), "13+");
});

test("an adult title and a bad stored age stay off the Teens band", () => {
  assert.equal(bandForLowestAge({ age_min: 18, age_max: 99 }), null);
  assert.equal(bandForLowestAge({ age_min: 47, age_max: 47 }), null);
});
