// Pair-set parent guides that share a byte-identical PDF with the five-book
// collection record. The collection listing stays on the free shelf. These
// records are hidden from the shelf only — they are not deleted or unpublished,
// so taking an id out of this list puts that card back.

export const HIDDEN_SHELF_DUPLICATE_IDS = [
  "6b17526da2227e641aa415c0", // Book 1, Books 1 and 2
  "6b17526e5038c7cfa6c09413", // Book 2, Books 1 and 2
  "6b1752711185d54ae84a02c9", // Book 3, Books 3 and 4
  "6b175273e73535dd440d93cd", // Book 4, Books 3 and 4
];

const hidden = new Set(HIDDEN_SHELF_DUPLICATE_IDS);

export function isHiddenShelfDuplicate(record) {
  return hidden.has(String(record?.id || ""));
}
