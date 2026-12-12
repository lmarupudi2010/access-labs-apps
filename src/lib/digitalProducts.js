import { hasText } from "@/lib/homeUtils";
import { freeLabelFor } from "@/lib/downloadMessages";

// Shared helpers for digital products (the /Catalog/Digital catalogue).

export function isFreeProduct(product) {
  return product?.status === "free";
}

export function formatUsd(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return n === 0 ? "Free" : `$${n.toFixed(2)}`;
}

// One amount in the currency it belongs to: ? whole rupees, $ two decimals.
// A zero always reads "Free" - never "$0.00" or "?0".
export function formatMoney(value, currency = "USD") {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  if (n === 0) return "Free";
  return currency === "INR" ? `?${Math.round(n).toLocaleString("en-IN")}` : `$${n.toFixed(2)}`;
}

// The catalogue label for a product. A record with no category is a printable -
// except The Parent Guides Collection, which is a parent guide.
export function productCategoryLabel(product) {
  const category = String(product?.category || "").trim();
  if (category) return category;
  const title = String(product?.title || "").trim().toLowerCase();
  if (title === "the parent guides collection") return "Parent Guide";
  return "Printable";
}

// The price label in the visitor's own currency: the record's stored rupee price when
// one is set for a visitor in India, its USD price otherwise. A USD amount is never
// shown with a rupee sign, and no amount is ever converted.
export function formatProductPrice(product, currency = "USD") {
  const inr = product?.price_inr;
  if (currency === "INR" && inr != null && Number.isFinite(Number(inr))) {
    return Number(inr) === 0 ? freeLabelFor("digital", product) : formatMoney(inr, "INR");
  }
  const usd = product?.price_usd;
  if (usd != null && Number(usd) === 0) return freeLabelFor("digital", product);
  return usd == null ? "" : formatUsd(usd);
}

// The struck-through "was" price, always in the SAME currency as the price beside it.
// A rupee-saving only exists when the record carries its own rupee comparison price,
// so an Indian visitor never sees a dollar amount next to a rupee price.
export function formatComparePrice(product, currency = "USD") {
  const inr = currency === "INR";
  const price = Number(inr ? product?.price_inr : product?.price_usd);
  const compare = Number(inr ? product?.compare_at_inr : product?.compare_at_usd);
  if (!Number.isFinite(price) || !Number.isFinite(compare) || compare <= price) return "";
  return formatMoney(compare, inr ? "INR" : "USD");
}

// What a buyer saves against the comparison price, formatted in the shown currency,
// or "" when there is none.
export function savingsLabel(product, currency = "USD") {
  const inr = currency === "INR";
  const price = Number(inr ? product?.price_inr : product?.price_usd);
  const compare = Number(inr ? product?.compare_at_inr : product?.compare_at_usd);
  if (!Number.isFinite(price) || !Number.isFinite(compare) || compare <= price) return "";
  return formatMoney(compare - price, inr ? "INR" : "USD");
}

// ["Ages 5-8", "62 pages", "PDF eBook + Read for Me (HTML)"]
export function productMeta(product) {
  const parts = [];
  if (hasText(product?.age_range)) parts.push(product.age_range);
  if (Number.isFinite(product?.page_count)) parts.push(`${product.page_count} pages`);
  if (hasText(product?.file_format)) parts.push(product.file_format);
  return parts;
}

function categoryKey(product) {
  return String(product?.category || "").trim().toLowerCase();
}

// Coloring books and the short coloring-pack downloads are one Digital Products
// filter. The stored category stays "Coloring Book" or "Printable".
export function isColoringPackProduct(product) {
  const category = categoryKey(product);
  const title = String(product?.title || "").toLowerCase();
  return (
    category === "coloring book" ||
    category === "coloring books" ||
    category === "coloring pack" ||
    category === "coloring packs" ||
    title.includes("coloring pack") ||
    title.includes("colouring pack")
  );
}

export function isBundleProduct(product) {
  const category = categoryKey(product);
  return category === "bundle" || category === "bundles";
}

// Activity packs are their own shelf. A digital product joins it by its title,
// not by the broad Printable category (planners and checklists stay put).
export function isActivityPackProduct(product) {
  return /activity pack/i.test(String(product?.title || ""));
}

// Sidebar and ?category= values. "Coloring Packs" and "Bundles" are the names
// in the navigation. Older links still use the stored category words.
export function matchesDigitalCategory(product, value) {
  const wanted = String(value || "").trim().toLowerCase();
  if (!wanted) return true;
  if (wanted === "coloring packs" || wanted === "coloring pack" || wanted === "coloring book" || wanted === "coloring books") {
    return isColoringPackProduct(product);
  }
  if (wanted === "bundles" || wanted === "bundle") return isBundleProduct(product);
  return categoryKey(product) === wanted;
}