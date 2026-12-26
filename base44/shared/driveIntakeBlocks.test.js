import assert from "node:assert/strict";
import test from "node:test";
import {
  driveRelativeSegments,
  indexCategoryKind,
  indexLookupTargets,
  isColoringCategoryName,
  isGoogleDrivePath,
  isStoryCategoryName,
  isThousandBlockName,
  mergeRootAndBlockBookFolders,
  parseIndexRows,
} from "./driveIntake.ts";
import { BOOK_FOLDER_NAME, folderNameMatchesNumber } from "./bookFolderNames.ts";

test("thousand-block names include 10000-10999 and are not book folders", () => {
  assert.equal(isThousandBlockName("10000-10999"), true);
  assert.equal(isThousandBlockName("0001-0999"), true);
  assert.equal(isThousandBlockName("1000-1999"), true);
  assert.equal(isThousandBlockName("10022_Mayas-First-Sleepover"), false);
  assert.equal(BOOK_FOLDER_NAME.test("10000-10999"), false);
  assert.equal(BOOK_FOLDER_NAME.test("10000_What-Judges-Look-For"), true);
  assert.equal(folderNameMatchesNumber("10022_Mayas-First-Sleepover", "10022"), true);
});

test("the root scan stays first and a block copy is added only when the root number is gone", () => {
  const root = [
    { id: "root-10022", name: "10022_Mayas-First-Sleepover" },
    { id: "range", name: "10000-10999" },
    { id: "notes", name: "Ready Notes" },
  ];
  const blocks = [
    { id: "block-10022", name: "10022_Mayas-First-Sleepover" },
    { id: "block-10000", name: "10000_What-Judges-Look-For-at-a-School-Science-Fair" },
    { id: "block-range", name: "10000-10999" },
  ];

  const merged = mergeRootAndBlockBookFolders(root, blocks);
  assert.deepEqual(
    merged.map((folder) => folder.id),
    ["root-10022", "range", "notes", "block-10000"]
  );
});

test("a book that lives only in a thousand block is found by the full folder number", () => {
  const merged = mergeRootAndBlockBookFolders(
    [{ id: "root-801", name: "801_Echoes-Beneath-the-Veil" }],
    [{ id: "block-10066", name: "10066_Half-Now-Half-Later" }]
  );
  const found = merged.find((folder) => folderNameMatchesNumber(folder.name, "10066"));
  assert.equal(found?.id, "block-10066");
  assert.equal(folderNameMatchesNumber("10066_Half-Now-Half-Later", "1006"), false);
});

test("Stories and Coloring books are recognized as category folders", () => {
  assert.equal(isStoryCategoryName("Stories"), true);
  assert.equal(isStoryCategoryName("Books Upload Ready"), true);
  assert.equal(isStoryCategoryName("Coloring books"), false);
  assert.equal(isColoringCategoryName("Coloring books"), true);
  assert.equal(isColoringCategoryName("Coloring Books"), true);
  assert.equal(indexCategoryKind("Stories"), "story");
  assert.equal(indexCategoryKind("Coloring Books"), "coloring");
  assert.equal(indexCategoryKind("Activity Books"), "other");
});

test("Google Drive paths drop the drive letter and My Drive", () => {
  assert.equal(isGoogleDrivePath("G:\\My Drive\\Books Upload Ready\\1003_Big-Kid-Bed"), true);
  assert.equal(isGoogleDrivePath("F:\\Stories\\1003_Big-Kid-Bed"), false);
  assert.deepEqual(
    driveRelativeSegments("G:\\My Drive\\_Book-Blocks\\1000-1999\\Stories\\1003_Big-Kid-Bed"),
    ["_Book-Blocks", "1000-1999", "Stories", "1003_Big-Kid-Bed"]
  );
});

test("the index is parsed and a story still looks in the current flat folder first", () => {
  const rows = parseIndexRows(
    [
      "number,drive,thousand_block,category,folder_name,current_path,planned_path,latest_source,moved",
      "1003,G,1000-1999,Stories,1003_Big-Kid-Bed,G:\\My Drive\\Books Upload Ready\\1003_Big-Kid-Bed,G:\\My Drive\\_Book-Blocks\\1000-1999\\Books Upload Ready\\1003_Big-Kid-Bed,,no",
    ].join("\n")
  );
  assert.equal(rows.length, 1);
  const lookup = indexLookupTargets(rows[0]);
  assert.equal(lookup.kind, "story");
  assert.deepEqual(lookup.targets[0], ["Books Upload Ready", "1003_Big-Kid-Bed"]);
  assert.equal(
    lookup.targets.some((segments) => segments.join("/") === "_Book-Blocks/1000-1999/Stories/1003_Big-Kid-Bed"),
    true
  );
  assert.equal(
    lookup.targets.some((segments) => segments.join("/") === "_Book-Blocks/1000-1999/Books Upload Ready/1003_Big-Kid-Bed"),
    true
  );
});

test("an F Stories planned path still searches the matching G block Stories folder", () => {
  const lookup = indexLookupTargets({
    number: "1003",
    drive: "F",
    thousand_block: "1000-1999",
    category: "Stories",
    folder_name: "1003_Big-Kid-Bed",
    current_path: "F:\\Stories\\1003_Big-Kid-Bed",
    planned_path: "F:\\_Book-Blocks\\1000-1999\\Stories\\1003_Big-Kid-Bed",
    moved: "no",
  });
  assert.equal(lookup.kind, "story");
  assert.equal(
    lookup.targets.some((segments) => segments[0] === "F:"),
    false
  );
  assert.equal(
    lookup.targets.some((segments) => segments.join("/") === "_Book-Blocks/1000-1999/Stories/1003_Big-Kid-Bed"),
    true
  );
});

test("a coloring index row keeps the current Coloring books folder and the block copy", () => {
  const lookup = indexLookupTargets({
    number: "1403",
    drive: "G",
    thousand_block: "1000-1999",
    category: "Coloring Books",
    folder_name: "1403_Ocean-Animals-Coloring-Book",
    current_path: "G:\\My Drive\\Coloring books\\1403_Ocean-Animals-Coloring-Book",
    planned_path: "G:\\My Drive\\_Book-Blocks\\1000-1999\\Coloring books\\1403_Ocean-Animals-Coloring-Book",
    moved: "no",
  });
  assert.equal(lookup.kind, "coloring");
  assert.deepEqual(lookup.targets[0], ["Coloring books", "1403_Ocean-Animals-Coloring-Book"]);
  assert.equal(
    lookup.targets.some((segments) => segments.join("/") === "_Book-Blocks/1000-1999/Coloring books/1403_Ocean-Animals-Coloring-Book"),
    true
  );
});

test("after the root copy is gone, a Stories block folder is kept", () => {
  const merged = mergeRootAndBlockBookFolders(
    [{ id: "root-801", name: "801_Echoes-Beneath-the-Veil" }],
    [{ id: "stories-1003", name: "1003_Big-Kid-Bed" }]
  );
  assert.equal(
    merged.find((folder) => folderNameMatchesNumber(folder.name, "1003"))?.id,
    "stories-1003"
  );
});
