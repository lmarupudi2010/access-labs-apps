import test from "node:test";
import assert from "node:assert/strict";
import {
  BOOK_800_ID,
  BOOK_800_PRICE_USD,
  BOOK_800_VERSION2_FOLDER,
  findVersion2Folder,
  isBook800,
  pickBook800Version2Files,
  readVersion2PageCount,
} from "./shadowsOnTheTideVersion2.js";

test("book 800 identity is the live Shadows on the Tide record only", () => {
  assert.equal(
    isBook800({ id: BOOK_800_ID, folderNumber: "800", title: "Shadows on the Tide" }),
    true
  );
  assert.equal(
    isBook800({ id: BOOK_800_ID, folderNumber: "801", title: "Shadows on the Tide" }),
    false
  );
  assert.equal(
    isBook800({ id: "other", folderNumber: "800", title: "Shadows on the Tide" }),
    false
  );
});

test("Version-2 folder is the sibling named 800_Shadows-on-the-Tide-Version-2", () => {
  const folder = findVersion2Folder([
    { name: "800_Shadows-on-the-Tide", mimeType: "application/vnd.google-apps.folder" },
    { name: BOOK_800_VERSION2_FOLDER, mimeType: "application/vnd.google-apps.folder" },
    { name: "801_Echoes-Beneath-the-Veil-Version-2", mimeType: "application/vnd.google-apps.folder" },
  ]);
  assert.equal(folder.name, BOOK_800_VERSION2_FOLDER);
});

test("picks the real Version-2 reader names, including the numbered Read to Myself file", () => {
  const picked = pickBook800Version2Files({
    rootFiles: [
      { name: "800_Shadows-on-the-Tide-Version-2_Complete-Book.pdf" },
      { name: "Shadows-on-the-Tide_Read-to-Myself.html" },
      { name: "800_Shadows-on-the-Tide-Version-2_Read-to-Myself.html" },
      { name: "800_Shadows-on-the-Tide-Version-2_Read-to-Myself_Classroom-Reader.pdf" },
    ],
    coverFiles: [
      { name: "Shadows-on-the-Tide_Front-Cover_6x9_300dpi.jpg" },
      { name: "Shadows-on-the-Tide_Back-Cover_6x9_300dpi.jpg" },
      { name: "Shadows-on-the-Tide_Kindle-eBook-Cover_1600x2560.jpg" },
    ],
    audioFiles: [{ name: "Shadows-on-the-Tide_Read-for-Me.html" }],
    metaFiles: [
      { name: "800_KDP-Title-Subtitle-and-Author_Version-2.txt" },
      { name: "Shadows-on-the-Tide_KDP-Metadata.txt" },
    ],
  });

  assert.equal(picked.front.name, "Shadows-on-the-Tide_Front-Cover_6x9_300dpi.jpg");
  assert.equal(picked.complete.name, "800_Shadows-on-the-Tide-Version-2_Complete-Book.pdf");
  assert.equal(picked.readForMe.name, "Shadows-on-the-Tide_Read-for-Me.html");
  assert.equal(picked.readToMyself.name, "800_Shadows-on-the-Tide-Version-2_Read-to-Myself.html");
  assert.equal(picked.readToMyselfPdf.name, "800_Shadows-on-the-Tide-Version-2_Read-to-Myself_Classroom-Reader.pdf");
  assert.equal(picked.metadata.name, "Shadows-on-the-Tide_KDP-Metadata.txt");
  assert.equal(BOOK_800_PRICE_USD, 19.99);
});

test("reads the Version-2 print page count from KDP metadata", () => {
  assert.equal(
    readVersion2PageCount("Trim: 6 x 9 in | Interior: black and white, white paper | Pages: 233"),
    233
  );
});
