import { paperPrice } from "@/lib/bookPricing";

// Per-page titles, descriptions, Open Graph tags and schema.org JSON-LD.
// index.html is served as-is, so these are applied to the document head at
// runtime — one place that both the book/series/printable/guide pages use.

const SITE_NAME = "Access Labs Apps";
// Canonical public origin — hard-coded so canonical / og:url never emit the
// platform host (e.g. safe-haven-labs.base44.app) when the site is reached
// through it. Never derive this from window.location.origin.
const SITE_URL = "https://accesslabsapps.com";
const DEFAULT_IMAGE =
  "https://static.wixstatic.com/media/12d367_4f26ccd17f8f4e3a8958306ea08c2332~mv2.png";
// Used when a page has no description of its own, so a client-side route change
// never leaves the previous page's description in the document head.
const DEFAULT_DESCRIPTION =
  "Family safety tools, picture books and printable activities for the modern home, with read-along narration for ages 3 to 12.";

// Every meta description is kept under 155 characters — longer text is cut
// short by search engines anyway. The cut lands on a word boundary so it never
// ends mid-word, whatever the source (a page's own copy or a product record).
const DESCRIPTION_LIMIT = 155;
function clampDescription(text) {
  const value = String(text || "").trim();
  if (value.length <= DESCRIPTION_LIMIT) return value;
  const cut = value.slice(0, DESCRIPTION_LIMIT);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim();
}

function upsertMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    const [attr, value] = Object.entries(attrs)[0];
    el.setAttribute(attr, value);
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([key, value]) => {
    if (value) el.setAttribute(key, value);
  });
}

function upsertLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

// Normalise a path: drop query strings and hashes, collapse trailing-slash
// duplicates, keep the leading slash. Root stays "/".
function canonicalPath(pathOrUrl) {
  let p = String(pathOrUrl || "/");
  if (/^https?:\/\//i.test(p)) {
    try {
      p = new URL(p).pathname;
    } catch {
      p = "/";
    }
  }
  p = p.split("#")[0].split("?")[0];
  if (!p.startsWith("/")) p = `/${p}`;
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p || "/";
}

// Build a canonical absolute URL on the public domain. External absolute URLs
// (CDN images) pass through untouched; relative paths are normalised then
// prefixed with the hard-coded origin.
function absolute(pathOrUrl) {
  if (!pathOrUrl) return "";
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${canonicalPath(pathOrUrl)}`;
}

// Public canonical URL for a page. Always the hard-coded origin + a normalised
// pathname: an absolute URL passed in (even one on a *.base44.app host) is
// reduced to its pathname, so no caller can put the platform host in a
// canonical / og:url / hreflang tag. Exported for pages that emit their own
// indexable links.
export function canonicalUrl(pathOrUrl) {
  return `${SITE_URL}${canonicalPath(pathOrUrl)}`;
}

export function applySeo({ title, description, image, path, type = "website", jsonLd } = {}) {
  if (typeof document === "undefined") return;
  const fullTitle = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
  const url = canonicalUrl(path || window.location.pathname);
  const desc = clampDescription(description || DEFAULT_DESCRIPTION);
  const img = absolute(image) || DEFAULT_IMAGE;

  document.title = fullTitle;
  upsertMeta('meta[name="description"]', { name: "description", content: desc });
  upsertLink("canonical", url);

  upsertMeta('meta[property="og:title"]', { property: "og:title", content: fullTitle });
  upsertMeta('meta[property="og:description"]', { property: "og:description", content: desc });
  upsertMeta('meta[property="og:type"]', { property: "og:type", content: type });
  upsertMeta('meta[property="og:url"]', { property: "og:url", content: url });
  upsertMeta('meta[property="og:image"]', { property: "og:image", content: img });
  upsertMeta('meta[property="og:site_name"]', { property: "og:site_name", content: SITE_NAME });
  upsertMeta('meta[name="twitter:card"]', { name: "twitter:card", content: "summary_large_image" });
  upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: fullTitle });
  upsertMeta('meta[name="twitter:description"]', { name: "twitter:description", content: desc });
  upsertMeta('meta[name="twitter:image"]', { name: "twitter:image", content: img });

  const existing = document.getElementById("page-jsonld");
  if (existing) existing.remove();
  if (jsonLd) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "page-jsonld";
    script.textContent = JSON.stringify(jsonLd);
    document.head.appendChild(script);
  }
}

// schema.org Book — author, audience age range, and the Amazon offer when the
// book carries one. Values come from the stored record only; the paperback price
// is the book's own price_paper_usd, or the standard price when it is empty.
export function bookJsonLd(book) {
  const offer = book.amazon_url
    ? {
        "@type": "Offer",
        url: book.amazon_url,
        availability: "https://schema.org/InStock",
        priceCurrency: "USD",
        price: paperPrice(book).usd.toFixed(2),
        category: "print",
      }
    : undefined;
  const audience =
    book.age_min || book.age_max
      ? {
          "@type": "PeopleAudience",
          suggestedMinAge: book.age_min || undefined,
          suggestedMaxAge: book.age_max || undefined,
        }
      : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    // Never guess an author: use the book's own record, and omit it when empty.
    author: book.author ? { "@type": "Person", name: book.author } : undefined,
    description: book.short_description || book.description || undefined,
    image: book.coverImageUrl || undefined,
    inLanguage: book.language || "en",
    numberOfPages: book.pageCount || undefined,
    isbn: book.isbn || undefined,
    audience,
    offers: offer,
    publisher: { "@type": "Organization", name: "Access Labs Apps" },
  };
}

// schema.org Product for a catalogue item — name, image, price, currency and
// availability, with the checkout link when the item is on sale. Values come
// from the stored record only.
export function productJsonLd(product) {
  const paid = product.isFree === false || Number(product.price_usd) > 0;
  const price = paid ? Number(product.price_usd || 0).toFixed(2) : "0";
  // Only what a buyer can actually pay for may be published as in stock: the Buy button is
  // built from the record, so a product is sellable when it is on sale (or keeps a working
  // external override), and "coming soon" / "build pending" items are not.
  const buyable = paid && (product.status === "on_sale" || !!String(product.buy_url || "").trim());
  const availability =
    product.status === "coming_soon" || product.status === "build_pending"
      ? "https://schema.org/PreOrder"
      : buyable
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock";

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description || undefined,
    image: product.imageUrl || undefined,
    category: product.category || undefined,
    offers: {
      "@type": "Offer",
      price,
      priceCurrency: product.currency || "USD",
      availability,
      url: product.buy_url || product.downloadUrl || undefined,
    },
  };
}