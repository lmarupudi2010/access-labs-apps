// Books 801–808, Whispers of Blackwood Bay. Constants and Drive file picking
// for the Version-2 reader swap. Book 800 is out of scope and is never named
// here. Version-2 files sit in sibling folders under Books Upload Ready, not
// in a nested Version-2 folder. Folder 805 has no Version-2 suffix; that
// unsuffixed folder is the full-length edition.

export const BLACKWOOD_PRICE_USD = 19.99;
export const ARCHIVED_DUPLICATE_SUFFIX = "-archived-duplicate";
// The book page and the displayed checkout price read price_digital_usd first.
// Server checkout charges price. Books 802–808 need both fields at $19.99.
// Book 801 already shows $19.99 from price, so its digital field stays as-is.
export const STOREFRONT_PRICE_BOOKS = new Set(["802", "803", "804", "805", "806", "807", "808"]);

export function writesStorefrontDigitalPrice(number) {
  return STOREFRONT_PRICE_BOOKS.has(String(number || "").trim());
}

export function storefrontPriceFields(number, { publish = true } = {}) {
  const fields = {
    price: BLACKWOOD_PRICE_USD,
  };
  if (writesStorefrontDigitalPrice(number)) {
    fields.price_digital_usd = BLACKWOOD_PRICE_USD;
  }
  if (publish) {
    fields.isPublished = true;
    fields.status = "published";
    fields.isFree = false;
  }
  return fields;
}

const isImage = (file) => /\.(jpe?g|png)$/i.test(String(file?.name || ""));
const isPdf = (file) => /\.pdf$/i.test(String(file?.name || ""));
const isHtml = (file) => /\.html?$/i.test(String(file?.name || ""));
const isFolder = (file) => String(file?.mimeType || "").includes("folder");

export const BLACKWOOD_BOOKS = {
  "801": {
    number: "801",
    title: "Echoes Beneath the Veil",
    liveId: "6b2953088c1e4188f9cdb238",
    liveFolderNumber: "801",
    liveSlug: "echoes-beneath-the-veil",
    driveFolder: "801_Echoes-Beneath-the-Veil-Version-2",
    minReaderPages: 80,
    duplicate: {
      id: "6b07226d745c8de5e7849baa",
      folderNumber: "1026",
      slug: "echoes-beneath-the-veil",
    },
  },
  "802": {
    number: "802",
    title: "Tides of the Past",
    liveId: "6b072273eb09d993288c0f9e",
    liveFolderNumber: "802",
    liveSlug: "tides-of-the-past",
    driveFolder: "802_Tides-of-the-Past-Version-2",
    minReaderPages: 80,
  },
  "803": {
    number: "803",
    title: "Boundaries of Power",
    liveId: "6b0722775bc62e4e111ff362",
    liveFolderNumber: "803",
    liveSlug: "boundaries-of-power",
    driveFolder: "803_Boundaries-of-Power-Version-2",
    minReaderPages: 80,
  },
  "804": {
    number: "804",
    title: "Reunion of Tides",
    liveId: "6b07227d7a05b730c3e8147a",
    liveFolderNumber: "804",
    liveSlug: "reunion-of-tides",
    driveFolder: "804_Reunion-of-Tides-Version-2",
    minReaderPages: 80,
  },
  "805": {
    number: "805",
    title: "Glass Beneath the Tide",
    liveId: "6b1620049a92419f3cef2591",
    liveFolderNumber: "123",
    liveSlug: "glass-beneath-the-tide",
    driveFolder: "805_Glass-Beneath-the-Tide",
    minReaderPages: 80,
    colliding: {
      id: "6b29fff89949c144f743856f",
      folderNumber: "805",
      slug: "glass-beneath-the-tide",
    },
  },
  "806": {
    number: "806",
    title: "Whispers of Blackwood Bay Volume 1, Books 1-3",
    liveId: "6afeef4d6e51b2b4f809e44d",
    liveFolderNumber: "386",
    liveSlug: "whispers-of-blackwood-bay-volume-1-books-1-3",
    driveFolder: "806_Whispers-of-Blackwood-Bay-Volume-1-Books-1-3-Version-2",
    minReaderPages: 120,
    colliding: {
      id: "6b29fff97c463882466a99ec",
      folderNumber: "806",
      slug: "whispers-of-blackwood-bay-volume-1-books-1-3",
    },
  },
  "807": {
    number: "807",
    title: "Whispers of Blackwood Bay Volume 2, Books 4-5",
    liveId: "6afeef4d6e51b2b4f809e44e",
    liveFolderNumber: "387",
    liveSlug: "whispers-of-blackwood-bay-volume-2-books-4-5",
    driveFolder: "807_Whispers-of-Blackwood-Bay-Volume-2-Books-4-5-Version-2",
    minReaderPages: 120,
    colliding: {
      id: "6b29fff992ee8c9f4e2e625f",
      folderNumber: "807",
      slug: "whispers-of-blackwood-bay-volume-2-books-4-5",
    },
  },
  "808": {
    number: "808",
    title: "Whispers of Blackwood Bay Complete Collection",
    liveId: "6afeef4d6e51b2b4f809e44f",
    liveFolderNumber: "388",
    liveSlug: "whispers-of-blackwood-bay-complete-collection",
    driveFolder: "808_Whispers-of-Blackwood-Bay-Complete-Collection-Version-2",
    minReaderPages: 150,
    colliding: {
      id: "6b2a0002ca8afcf8f5be76d4",
      folderNumber: "808",
      slug: "whispers-of-blackwood-bay-complete-collection",
    },
  },
};

export function blackwoodBook(number) {
  const key = String(number || "").trim();
  return BLACKWOOD_BOOKS[key] || null;
}

export function isLiveBlackwoodBook(book, spec) {
  if (!book || !spec) return false;
  if (String(book.id || "") !== spec.liveId) return false;
  if (String(book.folderNumber || "").trim() !== spec.liveFolderNumber) return false;
  return String(book.slug || "").trim() === spec.liveSlug;
}

export function findDriveFolder(rootKids, folderName) {
  return (rootKids || []).find(
    (item) => isFolder(item) && String(item.name) === folderName
  ) || null;
}

export function findNamedSubfolder(kids, pattern) {
  return (kids || []).find((item) => isFolder(item) && pattern.test(String(item.name || ""))) || null;
}

export function pickBlackwoodVersion2Files({
  rootFiles = [],
  coverFiles = [],
  audioFiles = [],
  metaFiles = [],
} = {}) {
  const fronts = coverFiles.filter(
    (file) => /front[-_ ]?cover/i.test(file.name) && isImage(file) && !/kindle/i.test(file.name)
  );
  const backs = coverFiles.filter((file) => /back[-_ ]?cover/i.test(file.name) && isImage(file));
  const preferPaperback = (files) =>
    files.find((file) => /paperback/i.test(file.name)) ||
    files.find((file) => !/hardcover/i.test(file.name)) ||
    files[0] ||
    null;
  const front = preferPaperback(fronts);
  const back = preferPaperback(backs);
  const complete =
    rootFiles.find((file) => /complete[-_ ]?book\.pdf$/i.test(file.name) && isPdf(file)) || null;
  const readForMe =
    audioFiles.find((file) => /read[-_ ]?for[-_ ]?me\.html$/i.test(file.name) && isHtml(file) && !/before-/i.test(file.name)) ||
    rootFiles.find((file) => /read[-_ ]?for[-_ ]?me\.html$/i.test(file.name) && isHtml(file) && !/before-/i.test(file.name)) ||
    null;
  const readToMyself =
    rootFiles.find((file) => /read[-_ ]?to[-_ ]?myself.*\.html$/i.test(file.name) && isHtml(file)) ||
    audioFiles.find((file) => /read[-_ ]?to[-_ ]?myself.*\.html$/i.test(file.name) && isHtml(file)) ||
    null;
  const readToMyselfPdf =
    rootFiles.find((file) => /read[-_ ]?to[-_ ]?myself.*\.pdf$/i.test(file.name) && isPdf(file)) || null;
  const metadata =
    metaFiles.find((file) => /kdp[-_ ]?metadata.*\.txt$/i.test(file.name)) ||
    metaFiles.find((file) => /\.txt$/i.test(file.name)) ||
    null;
  return { front, back, complete, readForMe, readToMyself, readToMyselfPdf, metadata };
}

export function missingSwapFiles(picked) {
  const missing = [];
  if (!picked?.complete) missing.push("Complete-Book PDF");
  if (!picked?.front) missing.push("front cover");
  if (!picked?.readForMe) missing.push("Read for Me HTML");
  if (!picked?.readToMyself) missing.push("Read to Myself HTML");
  return missing;
}

export function readVersion2PageCount(metadataText) {
  const text = String(metadataText || "");
  const labeled = text.match(/\bPages:\s*(\d+)/i);
  if (labeled) return Number(labeled[1]);
  const interior = text.match(/\bInterior:\s*(\d+)\s+pages\b/i);
  if (interior) return Number(interior[1]);
  const length = text.match(/\bLength:[^\n]*?(\d+)\s+pages\b/i);
  return length ? Number(length[1]) : null;
}

export function archivedDuplicateSlug(slug) {
  const value = String(slug || "").trim();
  if (!value) return value;
  return value.toLowerCase().endsWith(ARCHIVED_DUPLICATE_SUFFIX)
    ? value
    : `${value}${ARCHIVED_DUPLICATE_SUFFIX}`;
}

export function archivedDuplicateDescription(existing) {
  const text = String(existing || "").trim();
  if (/^ARCHIVED DUPLICATE\b/i.test(text)) return text;
  return text ? `ARCHIVED DUPLICATE. ${text}` : "ARCHIVED DUPLICATE.";
}
