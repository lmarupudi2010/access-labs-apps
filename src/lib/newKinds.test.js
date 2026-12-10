import assert from "node:assert/strict";
import test from "node:test";
import { catalogNumberForms } from "./bookSearchText.js";
import { NEW_KINDS, bookInNewKind } from "./newKinds.js";

const story = { bookType: "Storybook", title: "Bunny Waits" };
const novel = { bookType: "Novel", title: "Tides" };
const bundle = { bookType: "Bundle/Collection", title: "A collection" };
const coloring = { bookType: "Coloring Book", title: "My First Colors" };
const activityBook = { bookType: "Activity/Workbook", title: "A workbook" };

test("new categories stay separate", () => {
  assert.deepEqual(
    NEW_KINDS.map((kind) => kind.label),
    ["Stories", "Activities", "Digital products", "Coloring books", "Activity books"]
  );
  assert.equal(bookInNewKind(coloring, "coloring"), true);
  assert.equal(bookInNewKind(coloring, "activity-books"), false);
  assert.equal(bookInNewKind(activityBook, "activity-books"), true);
  assert.equal(bookInNewKind(activityBook, "coloring"), false);
  assert.equal(bookInNewKind(story, "stories"), true);
  assert.equal(bookInNewKind(novel, "stories"), true);
  assert.equal(bookInNewKind(bundle, "stories"), false);
  assert.equal(bookInNewKind(coloring, "stories"), false);
  assert.equal(bookInNewKind(activityBook, "stories"), false);
});

test("a catalogue number matches the prefix, the digits and the number without the leading zeros", () => {
  const forms = catalogNumberForms("ST-0142");
  assert.ok(forms.includes("st-0142"));
  assert.ok(forms.includes("st0142"));
  assert.ok(forms.includes("0142"));
  assert.ok(forms.includes("142"));
  const joined = forms.join(" ");
  assert.equal(joined.includes("0143"), false);
});
