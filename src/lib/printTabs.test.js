import test from "node:test";
import assert from "node:assert/strict";
import {
  isActivityPackPrintable,
  isAmazingMeFreePrintable,
  isFreePrintableItem,
  isPaidPrintableItem,
  tabForPrintable,
} from "./printTabs.js";

test("single-page coloring samples sit on Free Samples, not Paid", () => {
  const item = {
    slug: "amazing-me-coloring-page-brave-little-me",
    category: "Coloring Pages",
    skill: "colouring",
    show_on_printables_shelf: true,
  };
  assert.equal(isFreePrintableItem(item), true);
  assert.equal(isPaidPrintableItem(item), false);
  assert.equal(tabForPrintable(item)?.id, "free-printables");
});

test("Amazing Me free volumes leave Activity Packs for Free Samples", () => {
  const item = {
    slug: "amazing-me-free-printables-v01",
    title: "Amazing Me Printable Book One",
    category: "Activity Packs",
    show_on_printables_shelf: true,
  };
  assert.equal(isAmazingMeFreePrintable(item), true);
  assert.equal(isActivityPackPrintable(item), false);
  assert.equal(isFreePrintableItem(item), true);
  assert.equal(tabForPrintable(item)?.id, "free-printables");
});

test("story activity packs stay on Activity Packs", () => {
  const item = {
    slug: "the-turtle-who-loved-speed-activity-pack",
    title: "The Turtle Who Loved Speed - Activity Pack",
    category: "Activity Packs",
    show_on_printables_shelf: true,
  };
  assert.equal(isActivityPackPrintable(item), true);
  assert.equal(tabForPrintable(item)?.id, "activity-packs");
});
