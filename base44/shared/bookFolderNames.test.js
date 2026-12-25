import assert from "node:assert/strict";
import test from "node:test";
import {
  BOOK_FOLDER_NAME,
  bookFolderNumber,
  folderNameMatchesNumber,
  normalizeFolderNumber,
  tidyTitle,
} from "./bookFolderNames.ts";
import { parseBookFolder } from "./driveIntake.ts";

test("a five-digit folder keeps the whole number before the underscore", () => {
  assert.equal(bookFolderNumber("10022_The-Long-Title"), "10022");
  assert.equal(normalizeFolderNumber("10022"), "10022");
  assert.equal(folderNameMatchesNumber("10022_The-Long-Title", "10022"), true);
});

test("10022_ is never read as 1002 or 100", () => {
  assert.equal(folderNameMatchesNumber("10022_The-Long-Title", "1002"), false);
  assert.equal(folderNameMatchesNumber("10022_The-Long-Title", "100"), false);
  assert.equal(bookFolderNumber("10022_The-Long-Title") === "1002", false);
  assert.equal(bookFolderNumber("10022_The-Long-Title") === "100", false);
  assert.equal(BOOK_FOLDER_NAME.test("10022_The-Long-Title"), true);
});

test("four-digit folders stay whole", () => {
  assert.equal(bookFolderNumber("4501_A-New-Story"), "4501");
  assert.equal(folderNameMatchesNumber("4501_A-New-Story", "450"), false);
  assert.equal(folderNameMatchesNumber("4501_A-New-Story", "4501"), true);
});

test("short numbers stay zero-padded to three digits", () => {
  assert.equal(normalizeFolderNumber("22"), "022");
  assert.equal(folderNameMatchesNumber("022_Old-Book", "22"), true);
  assert.equal(folderNameMatchesNumber("022_Old-Book", "022"), true);
});

test("868B is not treated as 868", () => {
  assert.equal(bookFolderNumber("868B_Mayas-First-Sleepover"), "");
  assert.equal(normalizeFolderNumber("868B"), "");
  assert.equal(folderNameMatchesNumber("868B_Mayas-First-Sleepover", "868"), false);
  assert.equal(folderNameMatchesNumber("868_Coloring-Book", "868B"), false);
  assert.equal(parseBookFolder("868B_Mayas-First-Sleepover").seq, null);
});

test("parseBookFolder and tidyTitle accept more than four digits", () => {
  assert.deepEqual(parseBookFolder("10022_The-Long-Title"), {
    seq: "10022",
    title: "The Long Title",
  });
  assert.equal(tidyTitle("10022_The-Long-Title"), "The Long Title");
  assert.equal(tidyTitle("570_Farm-Animal-Coloring-Book"), "Farm Animal Coloring Book");
});
