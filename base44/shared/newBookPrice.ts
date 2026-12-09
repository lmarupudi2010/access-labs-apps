// Standing price for a book that is being created. The same rule is in
// src/lib/newBookPrice.js. Keep the two copies in step.
//
//   10 pages or fewer              $4.99
//   more than 10 and under 100     $6.99
//   100 pages or more              no price from this rule
//   page count missing or not a    no price from this rule
//   positive number

export function priceForNewBookPages(pageCount: unknown): number | null {
  const pages = Number(pageCount);
  if (!Number.isFinite(pages) || pages <= 0) return null;
  if (pages <= 10) return 4.99;
  if (pages < 100) return 6.99;
  return null;
}

export function newBookPriceFields(pageCount: unknown, isFree?: boolean): { price: number; isFree: false } | null {
  if (isFree === true) return null;
  const price = priceForNewBookPages(pageCount);
  if (price == null) return null;
  return { price, isFree: false };
}
