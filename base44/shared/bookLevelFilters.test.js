import test from "node:test";
import assert from "node:assert/strict";
import {
  READING_LEVEL_LABELS,
  matchesReadingLevel,
  normaliseReadingLevelLabel,
  readingLevelLabelOf,
  readingLevelOptionsFor,
} from "../../src/lib/bookLevelFacts.js";
import { recordAgeRange, ageText } from "../../src/lib/ageBands.js";

function story(id, extra = {}) {
  return { id, title: id, bookType: "Storybook", category: "Picture Book", ...extra };
}

test("hand-typed reading-level labels in other styles become the standard label", () => {
  assert.equal(normaliseReadingLevelLabel("early reader"), "Early Reader");
  assert.equal(normaliseReadingLevelLabel("  EARLY   READER "), "Early Reader");
  assert.equal(normaliseReadingLevelLabel("Pre reader"), "Pre-Reader");
  assert.equal(normaliseReadingLevelLabel("prereader"), "Pre-Reader");
  assert.equal(normaliseReadingLevelLabel("Beginner Reader"), "Beginning Reader");
  assert.equal(normaliseReadingLevelLabel("fluent readers"), "Fluent Reader");
  for (const label of READING_LEVEL_LABELS) assert.equal(normaliseReadingLevelLabel(label), label);
});

test("an unfamiliar label is kept as written, and an empty one is nothing", () => {
  assert.equal(normaliseReadingLevelLabel("Grade 2"), "Grade 2");
  assert.equal(normaliseReadingLevelLabel(""), "");
  assert.equal(normaliseReadingLevelLabel(null), "");
});

test("a printable never carries a reading-level label", () => {
  assert.equal(readingLevelLabelOf(story("a", { readingLevel: "early reader" })), "Early Reader");
  assert.equal(readingLevelLabelOf({ bookType: "Coloring Book", readingLevel: "Early Reader" }), "");
  assert.equal(readingLevelLabelOf({ category: "Coloring Book", readingLevel: "Early Reader" }), "");
  assert.equal(readingLevelLabelOf(null), "");
});

test("the search offers only the 1-12 bands and labels its results actually have", () => {
  const books = [
    story("a", { reading_level: 3 }),
    story("b", { reading_level: 4, readingLevel: "early reader" }),
    story("c", { reading_level: 9 }),
    story("d", { readingLevel: "Grade 2" }),
    story("e", { readingLevel: "Pre-Reader" }),
    { id: "color", bookType: "Coloring Book", reading_level: 6, readingLevel: "Fluent Reader" },
  ];
  const { bands, labels } = readingLevelOptionsFor(books);
  assert.deepEqual(bands.map((b) => b.id), ["3-4", "9-10"]);
  assert.equal(bands[0].count, 2);
  assert.equal(bands[0].label, "Early Reader (L3–4)");
  assert.deepEqual(labels.map((l) => l.label), ["Pre-Reader", "Early Reader", "Grade 2"]);
  assert.equal(readingLevelOptionsFor([]).bands.length, 0);
});

test("a reading-level choice keeps books in a chosen band or with a chosen label", () => {
  const banded = story("a", { reading_level: 4 });
  const labelled = story("b", { readingLevel: "early reader" });
  const neither = story("c", { reading_level: 9 });
  const printable = { id: "p", bookType: "Activity/Workbook", reading_level: 4, readingLevel: "Early Reader" };

  assert.equal(matchesReadingLevel(neither, {}), true);
  assert.equal(matchesReadingLevel(banded, { bands: ["3-4"] }), true);
  assert.equal(matchesReadingLevel(labelled, { bands: ["3-4"] }), false);
  assert.equal(matchesReadingLevel(labelled, { labels: ["Early Reader"] }), true);
  assert.equal(matchesReadingLevel(labelled, { labels: ["EARLY READER"] }), true);
  assert.equal(matchesReadingLevel(banded, { bands: ["3-4"], labels: ["Fluent Reader"] }), true);
  assert.equal(matchesReadingLevel(neither, { bands: ["3-4"], labels: ["Early Reader"] }), false);
  assert.equal(matchesReadingLevel(printable, { bands: ["3-4"] }), false);
});

test("a label is never turned into a 1-12 level", () => {
  const labelOnly = story("a", { readingLevel: "Early Reader" });
  assert.equal(readingLevelOptionsFor([labelOnly]).bands.length, 0);
  assert.equal(matchesReadingLevel(labelOnly, { bands: ["3-4"] }), false);
});

test("the age range shown and filtered comes from ageRange unless age_min and age_max are set", () => {
  assert.deepEqual(recordAgeRange({ ageRange: "3-7" }), [3, 7]);
  assert.equal(ageText({ ageRange: "3-7" }), "Ages 3–7");
  assert.deepEqual(recordAgeRange({ ageRange: "3-7", age_min: 4, age_max: 6 }), [4, 6]);
  assert.equal(recordAgeRange({}), null);
});
