// The digital edition of a paid story (the eBook with its read-along) is sold at
// one standard price, $6.99. A book's own record may carry a different price for
// its digital edition — the ten Amazing Me volumes are collections, not single
// stories — so the record wins when it has one and the standard price applies
// when it does not. The site's cards and this checkout read the same field, so a
// buyer is never shown one price and charged another. The paperback is sold on
// Amazon and is not charged here.
export const STANDARD_DIGITAL_USD = 6.99;

export function bookDigitalPriceUsd(book: any): number {
  const configured = Number(book?.price_digital_usd);
  const price = Number.isFinite(configured) && configured > 0 ? configured : STANDARD_DIGITAL_USD;
  return Math.round(price * 100) / 100;
}