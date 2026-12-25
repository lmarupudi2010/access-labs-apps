import assert from "node:assert/strict";
import test from "node:test";
import {
  isThousandBlockName,
  mergeRootAndBlockBookFolders,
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
