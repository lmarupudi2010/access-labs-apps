// The digital edition of a paid story (the eBook with its read-along) is sold at
// the price on the book's own record — the same `price` every card, the library
// filter and the book page read, so a buyer is never shown one price and charged
// another. STANDARD_DIGITAL_USD applies only to a record that carries no price at
// all. The paperback is sold on Amazon and is not charged here.
export const STANDARD_DIGITAL_USD = 10;

export function bookDigitalPriceUsd(book: any): number {
  const configured = Number(book?.price);
  const price = Number.isFinite(configured) && configured > 0 ? configured : STANDARD_DIGITAL_USD;
  return Math.round(price * 100) / 100;
}