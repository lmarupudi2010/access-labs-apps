// What a visitor is told when the server keeps the full file back, and where
// the one action leads. Plain JS so node:test can check every reason.
export function lockedMessageFor(reason, kind = "printable") {
  const item = kind === "digital" ? "download" : kind === "book" ? "book's PDF" : "printable";
  switch (reason) {
    case "auth_required":
      return {
        text:
          kind === "digital" || kind === "printable"
            ? "Buy this pack, or join Reader or Family Plus to download."
            : `Sign in or create a free account to download the full ${item}. It takes a moment, and the sample pages are free to look at.`,
        action:
          kind === "digital" || kind === "printable"
            ? { label: "See membership plans", to: "/membership" }
            : { label: "Sign in or create a free account", login: true },
      };
    case "plan_required":
      return {
        text: `The full ${item} is included in Family Plus. Everyone can look at the sample pages.`,
        action: { label: "See Family Plus", to: "/Membership" },
      };
    case "purchase_required":
      return {
        text:
          kind === "printable" || kind === "book"
            ? `The full ${item} comes with the book: buy it, or read with a membership. Everyone can look at the sample pages.`
            : "Buy this download, or get it with Family Plus. Everyone can look at the sample pages.",
        action: { label: "See membership plans", to: "/Membership" },
      };
    case "rate_limited":
      return { text: "Too many downloads from here just now. Please try again in a little while.", action: null };
    case "no_file":
    case "not_found":
      return { text: "This file isn't available yet.", action: null };
    default:
      return { text: "We couldn't prepare that file. Please try again in a moment.", action: null };
  }
}

// Mirrors productNeedsFamilyPlus in base44/shared/downloadAccess.js: printables,
// bundles and coloring books (or an uncategorised product) come with Family
// Plus, every other product with any reading plan.
export function productNeedsFamilyPlus(product) {
  const category = String(product?.category || "").trim();
  if (!category) return true;
  return /printable|bundle|coloring/i.test(category);
}

// The price line for a product that has no price of its own.
export function includedLabel(product) {
  return productNeedsFamilyPlus(product) ? "Included in Family Plus" : "Included in membership";
}

// Mirrors isFreeColoringBook in base44/shared/downloadAccess.js: a coloring book
// with a stored page count of 3 or fewer is a full free download.
export function isFreeColoringBook(kind, record) {
  if (!record) return false;
  const pages = Number(kind === "digital" ? record.page_count : record.pageCount);
  const coloring = /coloring/i.test(String((kind === "digital" ? record.category : record.bookType) || ""));
  return coloring && Number.isFinite(pages) && pages > 0 && pages <= 3;
}

// What an item marked free is called: everything except a free coloring book is
// a free sample, never a free download.
export function freeLabelFor(kind, record) {
  return isFreeColoringBook(kind, record) ? "Free" : "Free sample";
}