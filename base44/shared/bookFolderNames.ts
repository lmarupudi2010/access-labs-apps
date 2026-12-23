// Folder-name helpers shared by the two Drive publishers: the story intake
// (publishDriveBooks) and the coloring-book publisher (publishColoringBook).
// One copy, so a folder name always becomes the same title and the same address.

export const slugify = (value: string) =>
  String(value || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const SMALL_WORDS = new Set(['of', 'and', 'the', 'a', 'an', 'in', 'on', 'for', 'to', 'at', 'with', 'from']);

// "570_Farm-Animal-Coloring-Book" → "Farm Animal Coloring Book"
export const tidyTitle = (folderName: string) => {
  const words = String(folderName || '').replace(/^\d{3}_/, '').replace(/-/g, ' ').trim().split(/\s+/);
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
};