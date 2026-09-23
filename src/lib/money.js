// Shared money formatting. All prices in the app are INR (₹).
// Use this everywhere a price is displayed so currency is consistent.

export function formatPrice(price, { billingPeriod } = {}) {
  if (price == null) return "";
  if (price === 0) return "Free";
  const num = typeof price === "number" ? price : Number(price);
  if (!Number.isFinite(num)) return "";
  const formatted = Number.isInteger(num)
    ? `₹${num.toLocaleString("en-IN")}`
    : `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (billingPeriod === "month") return `${formatted}/mo`;
  if (billingPeriod === "year") return `${formatted}/yr`;
  return formatted;
}

export function formatBookPrice(book) {
  if (!book) return "";
  if (book.isFree) return "Free";
  return formatPrice(book.price);
}