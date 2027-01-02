import test from "node:test";
import assert from "node:assert/strict";
import { topicKey, uniqueTopics } from "./topicNames.js";

test("topicKey ignores case and a story-about prefix", () => {
  assert.equal(topicKey("A Story About Kindness"), "kindness");
  assert.equal(topicKey("KINDNESS"), "kindness");
});

test("uniqueTopics lists each subject once", () => {
  assert.deepEqual(uniqueTopics(["Kindness", "A Story About Kindness", "courage"]), [
    "Courage",
    "Kindness",
  ]);
});
