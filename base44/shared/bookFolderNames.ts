// Folder-name helpers shared by the Drive publishers: the story intake
// (publishDriveBooks), the named-number intake (publishIntakeBooks), the
// single-title publishers (publishStorybook, publishColoringBook), and the
// coloring-book publisher. One copy, so a folder name always becomes the same
// title, the same address, and the same folder number.

export const slugify = (value: string) =>
  String(value || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const SMALL_WORDS = new Set(['of', 'and', 'the', 'a', 'an', 'in', 'on', 'for', 'to', 'at', 'with', 'from']);

// Bare-number book folders are `{fullNumber}_{Title}`. The whole digit run is
// captured, and the underscore must sit immediately after that run, so
// "10022_Title" is 10022 and never 1002 or 100. A B suffix such as "868B_Title"
// is not a bare-number folder: the B sits between the digits and the underscore,
// so this parser leaves it unmatched rather than attaching it to book 868.
export const BOOK_FOLDER_NAME = /^(\d+)_/;

export function bookFolderNumber(folderName: unknown): string {
  return String(folderName || '').match(BOOK_FOLDER_NAME)?.[1] || '';
}

// Bare folder numbers only. A 1- or 2-digit number stays zero-padded to 3 so
// existing 022_ folders still match. Four- and five-digit numbers keep every
// digit. Tokens with a B suffix, or any other non-digit, return ''.
export function normalizeFolderNumber(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!/^\d+$/.test(raw)) return '';
  return raw.padStart(3, '0');
}

// True only when the folder name starts with this full number and the
// underscore that follows it. "10022_Title" matches 10022, never 1002 or 100.
export function folderNameMatchesNumber(folderName: unknown, number: unknown): boolean {
  const normalized = normalizeFolderNumber(number);
  if (!normalized) return false;
  return String(folderName || '').startsWith(`${normalized}_`);
}

// "570_Farm-Animal-Coloring-Book" → "Farm Animal Coloring Book"
// "10022_The-Long-Title" → "The Long Title"
export const tidyTitle = (folderName: string) => {
  const words = String(folderName || '').replace(/^\d+_/, '').replace(/-/g, ' ').trim().split(/\s+/);
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
};
