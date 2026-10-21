import { hasText } from "@/lib/homeUtils";

// Shared helpers for digital products (the /Catalog/Digital catalogue).

export function isFreeProduct(product) {
  return product?.status === "free";
}

export function formatUsd(value) {
  const n = Number(value);
  return Number.isFinite(n) ? `$${n.toFixed(2)}` : "";
}

// What a buyer saves against the comparison price, or null when there is none.
export function savings(product) {
  const price = Number(product?.price_usd);
  const compare = Number(product?.compare_at_usd);
  if (!Number.isFinite(price) || !Number.isFinite(compare) || compare <= price) return null;
  return Number((compare - price).toFixed(2));
}

// ["Ages 5-8", "62 pages", "PDF eBook + Read for Me (HTML)"]
export function productMeta(product) {
  const parts = [];
  if (hasText(product?.age_range)) parts.push(product.age_range);
  if (Number.isFinite(product?.page_count)) parts.push(`${product.page_count} pages`);
  if (hasText(product?.file_format)) parts.push(product.file_format);
  return parts;
}