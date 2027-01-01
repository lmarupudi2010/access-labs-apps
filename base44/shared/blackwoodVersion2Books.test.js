import test from "node:test";
import assert from "node:assert/strict";
import {
  BLACKWOOD_PRICE_USD,
  archivedDuplicateSlug,
  blackwoodBook,
  findDriveFolder,
  isLiveBlackwoodBook,
  missingSwapFiles,
  pickBlackwoodVersion2Files,
  readVersion2PageCount,
  storefrontPriceFields,
  writesStorefrontDigitalPrice,
} from "./blackwoodVersion2Books.js";

test("book 800 is not in the 801-808 catalog", () => {
  assert.equal(blackwoodBook("800"), null);
  assert.equal(blackwoodBook("801").liveId, "6b2953088c1e4188f9cdb238");
  assert.equal(BLACKWOOD_PRICE_USD, 19.99);
});

test("books 802-808 write the digital price the page and checkout display", () => {
  assert.equal(writesStorefrontDigitalPrice("801"), false);
  assert.equal(writesStorefrontDigitalPrice("802"), true);
  assert.equal(writesStorefrontDigitalPrice("808"), true);
  assert.deepEqual(storefrontPriceFields("801"), {
    price: 19.99,
    isPublished: true,
    status: "published",
    isFree: false,
  });
  assert.deepEqual(storefrontPriceFields("808", { publish: false }), {
    price: 19.99,
    price_digital_usd: 19.99,
  });
  assert.equal(storefrontPriceFields("805").price_digital_usd, 19.99);
});

test("live identity is the published card, not the colliding unpublished copy", () => {
  const spec = blackwoodBook("805");
  assert.equal(
    isLiveBlackwoodBook(
      { id: spec.liveId, folderNumber: "123", slug: "glass-beneath-the-tide" },
      spec
    ),
    true
  );
  assert.equal(
    isLiveBlackwoodBook(
      { id: spec.colliding.id, folderNumber: "805", slug: "glass-beneath-the-tide" },
      spec
    ),
    false
  );
});

test("Drive folder is the sibling Version-2 or full-length 805 folder", () => {
  const folder = findDriveFolder(
    [
      { name: "805_Glass-Beneath-the-Tide", mimeType: "application/vnd.google-apps.folder" },
      { name: "802_Tides-of-the-Past-Version-2", mimeType: "application/vnd.google-apps.folder" },
    ],
    "805_Glass-Beneath-the-Tide"
  );
  assert.equal(folder.name, "805_Glass-Beneath-the-Tide");
});

test("picks Version-2 reader files, including collection Full-Novels names", () => {
  const picked = pickBlackwoodVersion2Files({
    rootFiles: [
      { name: "806_Whispers-of-Blackwood-Bay-Volume-1-Books-1-3-Version-2_Complete-Book.pdf" },
      { name: "806_Whispers-of-Blackwood-Bay-Volume-1-Books-1-3-Version-2_Read-to-Myself.html" },
      { name: "806_Whispers-of-Blackwood-Bay-Volume-1-Books-1-3-Version-2_Read-to-Myself_Classroom-Reader.pdf" },
    ],
    coverFiles: [
      { name: "Whispers-of-Blackwood-Bay-Volume-1-Books-1-3_Full-Novels_Hardcover_Front-Cover_300dpi.jpg" },
      { name: "Whispers-of-Blackwood-Bay-Volume-1-Books-1-3_Full-Novels_Paperback_Front-Cover_300dpi.jpg" },
    ],
    audioFiles: [
      { name: "Whispers-of-Blackwood-Bay-Volume-1-Books-1-3_Full-Novels_Read-for-Me.html" },
    ],
    metaFiles: [{ name: "Volume-1_KDP-Metadata.txt" }],
  });
  assert.equal(picked.front.name.includes("Paperback_Front-Cover"), true);
  assert.equal(picked.complete.name.includes("Complete-Book.pdf"), true);
  assert.equal(picked.readForMe.name.includes("Read-for-Me.html"), true);
  assert.equal(picked.readToMyself.name.includes("Read-to-Myself.html"), true);
  assert.deepEqual(missingSwapFiles(picked), []);
});

test("reports every missing Version-2 file", () => {
  assert.deepEqual(missingSwapFiles({}), [
    "Complete-Book PDF",
    "front cover",
    "Read for Me HTML",
    "Read to Myself HTML",
  ]);
});

test("duplicate slug is archived without inventing a new address stem", () => {
  assert.equal(
    archivedDuplicateSlug("echoes-beneath-the-veil"),
    "echoes-beneath-the-veil-archived-duplicate"
  );
});

test("reads the Version-2 print page count from metadata", () => {
  assert.equal(readVersion2PageCount("Pages: 242"), 242);
  assert.equal(
    readVersion2PageCount("Length: about 320,000 words  ·  780 pages\nInterior: 780 pages"),
    780
  );
});
