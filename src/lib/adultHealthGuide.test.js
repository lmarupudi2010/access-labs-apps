import test from "node:test";
import assert from "node:assert/strict";
import {
  isTeluguAdultHealthBook,
  TELUGU_HEALTH_SLUG,
  withoutTeluguAdultHealth,
} from "./adultHealthGuide.js";

test("the Telugu adult health book is recognised by slug", () => {
  assert.equal(isTeluguAdultHealthBook({ slug: TELUGU_HEALTH_SLUG }), true);
  assert.equal(isTeluguAdultHealthBook({ slug: "complete-guide-for-health-and-fitness" }), false);
  assert.equal(isTeluguAdultHealthBook({ slug: "clever-little-ant" }), false);
});

test("children's lists drop the Telugu adult health book", () => {
  const books = [
    { slug: "clever-little-ant" },
    { slug: TELUGU_HEALTH_SLUG },
    { slug: "train-your-brain" },
  ];
  assert.deepEqual(
    withoutTeluguAdultHealth(books).map((book) => book.slug),
    ["clever-little-ant", "train-your-brain"]
  );
});
