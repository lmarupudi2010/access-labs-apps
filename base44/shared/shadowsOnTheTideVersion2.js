// Book 800, Shadows on the Tide: constants and Drive file picking for the
// Version-2 reader swap. The live record is 6b072268a2deae3aa8122b19. The
// Version-2 files sit in the sibling folder 800_Shadows-on-the-Tide-Version-2,
// not in a nested Version-2 folder inside 800_Shadows-on-the-Tide.

export const BOOK_800_ID = "6b072268a2deae3aa8122b19";
export const BOOK_800_FOLDER_NUMBER = "800";
export const BOOK_800_TITLE = "Shadows on the Tide";
export const BOOK_800_VERSION2_FOLDER = "800_Shadows-on-the-Tide-Version-2";
export const BOOK_800_PRICE_USD = 19.99;
export const BOOK_800_MIN_READER_PAGES = 120;

const isImage = (file) => /\.(jpe?g|png)$/i.test(String(file?.name || ""));
const isPdf = (file) => /\.pdf$/i.test(String(file?.name || ""));
const isHtml = (file) => /\.html?$/i.test(String(file?.name || ""));
const isFolder = (file) => String(file?.mimeType || "").includes("folder");

export function isBook800(book) {
  if (!book) return false;
  if (String(book.id || "") !== BOOK_800_ID) return false;
  if (String(book.folderNumber || "").trim() !== BOOK_800_FOLDER_NUMBER) return false;
  return String(book.title || "").trim() === BOOK_800_TITLE;
}

export function findVersion2Folder(rootKids) {
  const folders = (rootKids || []).filter(isFolder);
  return folders.find((folder) => String(folder.name) === BOOK_800_VERSION2_FOLDER) || null;
}

export function findNamedSubfolder(kids, pattern) {
  return (kids || []).find((item) => isFolder(item) && pattern.test(String(item.name || ""))) || null;
}

// Pick the Version-2 files the live record and readers need. Names are matched
// so a working file cannot stand in for a finished one. The Read to Myself
// HTML on Drive is 800_Shadows-on-the-Tide-Version-2_Read-to-Myself.html; the
// upload prompt's shorter name is not required.
export function pickBook800Version2Files({ rootFiles = [], coverFiles = [], audioFiles = [], metaFiles = [] } = {}) {
  const front =
    coverFiles.find((file) => /front[-_ ]?cover/i.test(file.name) && isImage(file) && !/kindle/i.test(file.name)) ||
    null;
  const back = coverFiles.find((file) => /back[-_ ]?cover/i.test(file.name) && isImage(file)) || null;
  const complete =
    rootFiles.find((file) => /complete[-_ ]?book\.pdf$/i.test(file.name) && isPdf(file)) || null;
  const readForMe =
    audioFiles.find((file) => /read[-_ ]?for[-_ ]?me\.html$/i.test(file.name) && isHtml(file) && !/before-/i.test(file.name)) ||
    rootFiles.find((file) => /read[-_ ]?for[-_ ]?me\.html$/i.test(file.name) && isHtml(file) && !/before-/i.test(file.name)) ||
    null;
  const readToMyself =
    rootFiles.find((file) => /800_Shadows-on-the-Tide-Version-2_Read-to-Myself\.html$/i.test(file.name) && isHtml(file)) ||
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

export function readVersion2PageCount(metadataText) {
  const pages = String(metadataText || "").match(/\bPages:\s*(\d+)/i);
  return pages ? Number(pages[1]) : null;
}
