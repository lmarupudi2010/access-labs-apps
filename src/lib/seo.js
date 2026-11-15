import { digitalPrice, isBookFree, paperPrice } from "@/lib/bookPricing";

// Per-page titles, descriptions, Open Graph tags and schema.org JSON-LD.
// index.html is served as-is, so these are applied to the document head at
// runtime — one place that both the book/series/printable/guide pages use.

const SITE_NAME = "Access Labs Apps";
// Canonical public origin — hard-coded so canonical / og:url never emit the
// platform host (e.g. safe-haven-labs.base44.app) when the site is reached
// through it. Never derive this from window.location.origin.
const SITE_URL = "https://www.accesslabsapps.com";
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

// hreflang alternates for a page (en / es / x-default on a book with a Spanish
// edition). Passing [] removes them, so moving to a page without a translation
// never leaves the previous page's alternates in the head.
export function setHreflang(alternates) {
  if (typeof document === "undefined") return;
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang]')
    .forEach((el) => el.remove());
  (alternates || []).forEach(({ hreflang, href }) => {
    if (!hreflang || !href) return;
    const el = document.createElement("link");
    el.setAttribute("rel", "alternate");
    el.setAttribute("hreflang", hreflang);
    el.setAttribute("href", absolute(href));
    document.head.appendChild(el);
  });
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

// `fullTitle` pages pass a title that already carries the brand suffix (book
// pages do, in the "Title – Read-Along Story for Ages 3–5 | Access Labs Apps"
// shape); every other page gets " · Access Labs Apps" appended.
export function applySeo({ title, description, image, path, type = "website", jsonLd, fullTitle = false } = {}) {
  if (typeof document === "undefined") return;
  const pageTitle = !title ? SITE_NAME : fullTitle ? title : `${title} · ${SITE_NAME}`;
  const url = canonicalUrl(path || window.location.pathname);
  const desc = clampDescription(description || DEFAULT_DESCRIPTION);
  const img = absolute(image) || DEFAULT_IMAGE;

  document.title = pageTitle;
  upsertMeta('meta[name="description"]', { name: "description", content: desc });
  upsertLink("canonical", url);

  upsertMeta('meta[property="og:title"]', { property: "og:title", content: pageTitle });
  upsertMeta('meta[property="og:description"]', { property: "og:description", content: desc });
  upsertMeta('meta[property="og:type"]', { property: "og:type", content: type });
  upsertMeta('meta[property="og:url"]', { property: "og:url", content: url });
  upsertMeta('meta[property="og:image"]', { property: "og:image", content: img });
  upsertMeta('meta[property="og:site_name"]', { property: "og:site_name", content: SITE_NAME });
  upsertMeta('meta[name="twitter:card"]', { name: "twitter:card", content: "summary_large_image" });
  upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: pageTitle });
  upsertMeta('meta[name="twitter:description"]', { name: "twitter:description", content: desc });
  upsertMeta('meta[name="twitter:image"]', { name: "twitter:image", content: img });

  const existing = document.getElementById("page-jsonld");
  if (existing) existing.remove();
  // One page can carry several nodes (a Book plus its BreadcrumbList). More
  // than one is emitted as a single @graph.
  const blocks = (Array.isArray(jsonLd) ? jsonLd : [jsonLd]).filter(Boolean);
  if (blocks.length > 0) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "page-jsonld";
    script.textContent = JSON.stringify(
      blocks.length === 1
        ? blocks[0]
        : {
            "@context": "https://schema.org",
            "@graph": blocks.map(({ "@context": _context, ...node }) => node),
          }
    );
    document.head.appendChild(script);
  }
}

// schema.org Book — author, audience age range, language, cover and ISBN, plus
// an Offer for each format the book actually sells in. A paid title is typed as
// both Book and Product so the digital offer is eligible for product results;
// values come from the stored record only, and the prices are the book's own
// (or the standard price when a field is empty), never a converted guess.
export function bookJsonLd(book, path) {
  const url = canonicalUrl(path || (book.slug ? `/books/${book.slug}` : `/Catalog/Books/${book.id}`));
  const free = isBookFree(book);
  // An Offer is published only for a title priced above zero: a free story is
  // marked up as a Book alone, never as a product it cannot be bought as.
  const digital = digitalPrice(book).usd;
  const offers = [];
  if (!free && digital > 0) {
    offers.push({
      "@type": "Offer",
      price: digital.toFixed(2),
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url,
      category: "digital",
      itemOffered: { "@type": "Book", name: book.title, bookFormat: "EBook" },
    });
  }
  if (offers.length && book.amazon_url) {
    offers.push({
      "@type": "Offer",
      url: book.amazon_url,
      availability: "https://schema.org/InStock",
      priceCurrency: "USD",
      price: paperPrice(book).usd.toFixed(2),
      category: "print",
      itemOffered: { "@type": "Book", name: book.title, bookFormat: "Paperback" },
    });
  }
  // "3-5" — schema.org's typicalAgeRange syntax, taken from the record's own age
  // fields (age_min/age_max, else the ageRange label); omitted when it has none.
  const ageRange = ageRangeLabel(book).replace(/\u2013/g, "-") || undefined;
  return {
    "@context": "https://schema.org",
    "@type": free ? "Book" : ["Book", "Product"],
    name: book.title,
    // Never guess an author: use the book's own record, and omit it when empty.
    author: book.author ? { "@type": "Person", name: book.author } : undefined,
    description: book.short_description || book.description || undefined,
    image: book.coverImageUrl || undefined,
    url,
    inLanguage: book.language || "en",
    numberOfPages: book.pageCount || undefined,
    isbn: book.isbn || undefined,
    bookFormat: "EBook",
    typicalAgeRange: ageRange,
    ...(offers.length ? { offers: offers.length === 1 ? offers[0] : offers } : {}),
    publisher: { "@type": "Organization", name: SITE_NAME },
  };
}

// "3–5" — the age band a book advertises, read from the record. Parsed from
// age_min/age_max when both are set, otherwise from the ageRange label; an
// empty string when the book carries no age at all (never a guessed band).
export function ageRangeLabel(book) {
  const min = Number(book?.age_min);
  const max = Number(book?.age_max);
  if (Number.isFinite(min) && min > 0 && Number.isFinite(max) && max >= min) {
    return min === max ? `${min}` : `${min}\u2013${max}`;
  }
  const pair = String(book?.ageRange || "").match(/(\d+)\D{0,4}(\d+)/);
  if (pair) return `${Number(pair[1])}\u2013${Number(pair[2])}`;
  const single = String(book?.ageRange || "").match(/\d+/);
  return single ? String(Number(single[0])) : "";
}

// "{Title} – Read-Along Story for Ages {x–y} | Access Labs Apps". A book with no
// age on its record gets a title without an age band rather than an invented one.
export function bookSeoTitle(book) {
  const ages = ageRangeLabel(book);
  const middle = ages ? `Read-Along Story for Ages ${ages}` : "Read-Along Story";
  // The author comes from the book's own record, so a page title can never
  // credit a story to the other author.
  const by = book?.author ? ` by ${book.author}` : "";
  return `${book?.title || "Book"}${by} \u2013 ${middle} | ${SITE_NAME}`;
}

// Cut a blurb at the last whole sentence that fits inside the 155-character
// budget, so a description never ends mid-word or mid-thought. A single sentence
// that is itself too long falls back to its last clause, then to a word break.
function sentenceTrim(text, limit = DESCRIPTION_LIMIT) {
  const value = String(text || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (value.length <= limit) return value;
  // Each match keeps the space that follows the previous full stop, so trim it
  // before joining — otherwise the sentence join leaves a double space.
  const sentences = (value.match(/[^.!?]+[.!?]+/g) || []).map((s) => s.trim());
  let kept = "";
  for (const sentence of sentences) {
    const next = `${kept} ${sentence}`.trim();
    if (next.length > limit) break;
    kept = next;
  }
  if (kept) return kept;
  const cut = value.slice(0, limit);
  const clause = Math.max(cut.lastIndexOf("; "), cut.lastIndexOf(", "), cut.lastIndexOf(": "));
  if (clause > 80) return cut.slice(0, clause + 1).trim();
  const space = cut.lastIndexOf(" ");
  return (space > 80 ? cut.slice(0, space) : cut).trim();
}

// The book's own description, cut at a sentence boundary inside 155 characters.
// A record with no blurb at all gets a factual line built only from its real
// fields — title, author and age band — and never an invented blurb.
export function bookSeoDescription(book) {
  const blurb = String(book?.description || book?.short_description || "").trim();
  if (blurb) return sentenceTrim(blurb);
  const ages = ageRangeLabel(book);
  const by = book?.author ? ` by ${book.author}` : "";
  return sentenceTrim(
    `${book?.title || "This story"}${by} \u2014 a read-along story${
      ages ? ` for ages ${ages}` : ""
    }, with narration and word highlighting.`
  );
}

// BreadcrumbList for the trail shown on the page. Items are { name, path }.
export function breadcrumbJsonLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: (items || []).filter(Boolean).map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}

// The brand logo, used for Organization and publisher mark-up.
const ORG_LOGO =
  "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/e6446bb34_logo.png";

// schema.org Organization, built from Site Settings: the name and logo we
// publish under, the contact details an admin has filled in, and each social
// profile as sameAs and the business's confirmed city as its postal address.
export function organizationJsonLd(setting) {
  const s = setting || {};
  const sameAs = [s.facebookUrl, s.instagramUrl, s.linkedinUrl, s.youtubeUrl]
    .map((value) => String(value || "").trim())
    .filter(Boolean);
  const email = String(s.contactEmail || "").trim();
  const telephone = String(s.contactPhone || "").trim();
  const location = String(s.contactLocation || "").trim();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: ORG_LOGO,
    image: ORG_LOGO,
    email: email || "contact@accesslabsapps.com",
    ...(telephone ? { telephone } : {}),
    // No postal address is invented: the Organization carries one only when an
    // admin has actually saved a business location. sameAs stays out until a
    // real social profile is saved, so it is never published empty or invented.
    ...(location
      ? { address: { "@type": "PostalAddress", addressLocality: location } }
      : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

// FAQPage for a page that lists questions and answers as { q, a }.
export function faqJsonLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: (items || []).map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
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