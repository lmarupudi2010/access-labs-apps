// The basket a buyer fills before paying.
//
// It lives on this device (localStorage) because the store sells without an
// account, and nothing is reserved or charged until the single checkout at
// /Checkout. Only the record ids and quantities travel to the server; every
// price and the total are resolved again there, so a tampered basket can never
// change what is billed.
const STORAGE_KEY = "accesslabs-basket-v1";

// A licence is one download for one family or teacher. Extra copies are bought
// deliberately, so the stepper stops at a small number.
export const MAX_QUANTITY = 9;

export const BASKET_KINDS = ["book", "product"];

export function lineKey(kind, id) {
  return `${kind}:${id}`;
}

function clampQuantity(value) {
  const n = Math.floor(Number(value) || 1);
  return Math.min(MAX_QUANTITY, Math.max(1, n));
}

function cleanLine(line) {
  const kind = String(line?.kind || "");
  const id = String(line?.id || "").trim();
  if (!BASKET_KINDS.includes(kind) || !id) return null;
  const unitPrice = Number(line?.unitPrice);
  return {
    kind,
    id,
    quantity: clampQuantity(line?.quantity),
    title: String(line?.title || "").trim(),
    imageUrl: String(line?.imageUrl || "").trim(),
    href: String(line?.href || "").trim(),
    unitPrice: Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : 0,
  };
}

export function readBasket() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    return raw
      .map(cleanLine)
      .filter((line) => {
        if (!line) return false;
        const key = lineKey(line.kind, line.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  } catch {
    return [];
  }
}

export function saveBasket(lines) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines || []));
  } catch {
    /* storage blocked — the basket still works for this visit */
  }
}

export function basketCount(lines) {
  return (lines || []).reduce((n, line) => n + (Number(line.quantity) || 0), 0);
}

export function basketTotal(lines) {
  return (lines || []).reduce(
    (n, line) => n + (Number(line.unitPrice) || 0) * (Number(line.quantity) || 0),
    0
  );
}

export function formatUsdTotal(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

// The basket travels to checkout in the URL, so the page can be refreshed and
// the buyer can be returned to it after paying: book:<id>*2,product:<id>*1.
// Ids and counts only — never an amount.
export function encodeBasket(lines) {
  return (lines || [])
    .map((line) => `${line.kind}:${line.id}*${clampQuantity(line.quantity)}`)
    .join(",");
}

export function decodeBasket(value) {
  const text = String(value || "").trim();
  if (!text) return [];
  const seen = new Set();
  return text
    .split(",")
    .map((part) => {
      const [head, qty] = String(part).split("*");
      const [kind, ...rest] = String(head).split(":");
      const id = rest.join(":").trim();
      if (!BASKET_KINDS.includes(kind) || !id) return null;
      const key = lineKey(kind, id);
      if (seen.has(key)) return null;
      seen.add(key);
      return { kind, id, quantity: clampQuantity(qty) };
    })
    .filter(Boolean);
}