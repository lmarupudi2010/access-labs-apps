// Standing price for a book that is being created. The same rule is in
// base44/shared/newBookPrice.ts. Keep the two copies in step.
//
//   10 pages or fewer              $4.99
//   more than 10 and under 100     $6.99
//   100 pages or more              no price from this rule
//   page count missing or not a    no price from this rule
//   positive number
//
// This never prices a book that already exists. Callers use it only while
// creating the record in front of them.

export function priceForNewBookPages(pageCount) {
  const pages = Number(pageCount);
  if (!Number.isFinite(pages) || pages <= 0) return null;
  if (pages <= 10) return 4.99;
  if (pages < 100) return 6.99;
  return null;
}

// The fields to store on a new book. A book marked free stays free. A book of
// 100 pages or more, or one whose page count is not known yet, is left alone
// so this rule does not invent a price.
export function newBookPriceFields(pageCount, isFree) {
  if (isFree === true) return null;
  const price = priceForNewBookPages(pageCount);
  if (price == null) return null;
  return { price, isFree: false };
}

// The fields to store on a new digital product that is one book. A bundle or a
// book collection is not priced from its page count. Filling in a page count
// in either band sets both price fields to that amount. 100 pages or more
// does not set a price.
export function newProductPriceFields(product) {
  const category = String(product?.category || "");
  if (category === "Bundle" || category === "Book Collection") return null;
  const price = priceForNewBookPages(product?.page_count);
  if (price == null) return null;
  return { price_usd: price, price, isFree: false };
}
