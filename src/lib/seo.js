import { digitalPrice, isBookFree } from "@/lib/bookPricing";
import { paperbackPriceOf } from "@/lib/bookPrices";
import { authorCreditName } from "@/lib/authors";
import { postalAddressFrom } from "@/lib/usStates";
import { BOOK_TYPE, bookTypeOf } from "@/lib/bookType";

// Per-page titles, descriptions, Open Graph tags and schema.org JSON-LD.
// index.html is served as-is, so these are applied to the document head at
// runtime — one place that both the book/series/printable/guide pages use.

const SITE_NAME = "Access Labs Apps";
// Canonical public origin — hard-coded so canonical / og:url never emit the
// platform host (e.g. safe-haven-labs.base44.app) when the site is reached
// through it. Never derive this from window.location.origin.
const SITE_URL = "https://accesslabsapps.com";
// The site's own share card: the brand's cover-style artwork (never the bare
// logo). Its pixel size is the file's real one, declared alongside it so a
// scraper lays the card out without waiting for the image.
const DEFAULT_IMAGE =
  "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/62b8eee5a_generated_image.png";
const DEFAULT_IMAGE_WIDTH = 1024;
const DEFAULT_IMAGE_HEIGHT = 1024;
// The site's own title and description, used when a page has none of its own and
// restored whenever a page with its own head (a book) closes. Kept in step with
// index.html, which serves them before React mounts.
export const SITE_DEFAULT_TITLE =
  "Access Labs Apps — Family Safety, Books & Free Printables";
// Used when a page has no description of its own, so a client-side route change
// never leaves the previous page's description in the document head.
const DEFAULT_DESCRIPTION =
  "Picture books with read-along narration, free printables and family safety tools for ages 3 to 12.";

// Every meta description is kept under 155 characters — longer text is cut
// short by search engines anyway. The cut lands on a word boundary so it never
// ends mid-word, whatever the source (a page's own copy or a product record).
const DESCRIPTION_LIMIT = 155;
function clampDescription(text) {
  const value = String(text || "").trim();
  if (value.length <= DESCRIPTION_LIMIT) return value;
  const cut = value.slice(0, DESCRIPTION_LIMIT);
  // A whole sentence inside the budget always wins, so a description ends on a
  // finished thought instead of running out mid-list (an older cut left the
  // Amazing Me series ending "…a feeling, a first, a body").
  const sentenceEnd = Math.max(
    cut.lastIndexOf(". "),
    cut.lastIndexOf("! "),
    cut.lastIndexOf("? ")
  );
  if (sentenceEnd >= 70) return cut.slice(0, sentenceEnd + 1).trim();
  // Otherwise the last whole clause, closed with a full stop.
  const clauseEnd = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf("; "), cut.lastIndexOf(": "));
  if (clauseEnd >= 90) return `${cut.slice(0, clauseEnd).trim()}.`;
  // Last resort: a word boundary, with any dangling separator removed.
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[,;:]$/, "").trim()}.`;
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

// Keep a page out of the index. Used for the sign-in, register, checkout and
// redeem pages, which are for people, not search results. Returns a cleanup that
// removes the tag again, so leaving the page restores normal indexing.
export function applyNoindex() {
  if (typeof document === "undefined") return () => {};
  let el = document.head.querySelector('meta[name="robots"]');
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("name", "robots");
    document.head.appendChild(el);
  }
  el.setAttribute("content", "noindex, follow");
  return () => {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  };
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
  return canonicalCase(p);
}

// One spelling per page. The public sections are written in lower case, so an
// address still carrying the old capitalisation (/Shop, /Catalog/Printables) is
// redirected to this spelling when it loads, and every canonical, og:url and
// hreflang tag is built from it — a search result never sees two addresses for
// one page. Anything not listed (an author or book slug) keeps its own case.
const LOWERCASE_SEGMENTS = new Set([
  "shop",
  "about",
  "blogs",
  "contact",
  "apps",
  "catalog",
  "digital",
  "printables",
  "books",
]);

export function canonicalCase(pathname) {
  const raw = String(pathname || "/");
  if (raw === "/") return "/";
  return raw
    .split("/")
    .map((segment) => {
      const lower = segment.toLowerCase();
      return LOWERCASE_SEGMENTS.has(lower) ? lower : segment;
    })
    .join("/");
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

// Set only the canonical (and og:url) for an address, leaving the title and
// description a page already set untouched. The shared page frame uses this for a
// page with no SEO of its own, so it never inherits the previous page's canonical.
export function applyCanonical(path) {
  if (typeof document === "undefined") return;
  const url = canonicalUrl(path || window.location.pathname);
  upsertLink("canonical", url);
  upsertMeta('meta[property="og:url"]', { property: "og:url", content: url });
}

// `fullTitle` pages pass a title that already carries the brand suffix (book
// pages do, in the "Title – Read-Along Story for Ages 3–5 | Access Labs Apps"
// shape); every other page gets " · Access Labs Apps" appended.
export function applySeo({
  title,
  description,
  image,
  imageWidth,
  imageHeight,
  path,
  type = "website",
  jsonLd,
  fullTitle = false,
  locale,
} = {}) {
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
  // The share card's real pixel size, so a scraper lays the card out before it
  // has fetched the image. Removed when the page does not know it, so the last
  // page's cover size is never left behind.
  const width = Number(imageWidth);
  const height = Number(imageHeight);
  setMetaContent(
    'meta[property="og:image:width"]',
    { property: "og:image:width" },
    Number.isFinite(width) && width > 0 ? String(Math.round(width)) : ""
  );
  setMetaContent(
    'meta[property="og:image:height"]',
    { property: "og:image:height" },
    Number.isFinite(height) && height > 0 ? String(Math.round(height)) : ""
  );
  upsertMeta('meta[property="og:site_name"]', { property: "og:site_name", content: SITE_NAME });
  // The page's own language for share cards ("es_ES" on a Spanish page). Taken
  // out again on a page that does not set one, so it never leaks forward.
  setMetaContent('meta[property="og:locale"]', { property: "og:locale" }, locale || "");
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

// Write a meta tag's content, creating the tag when it is missing and taking it
// out of the head when the page has no value for it — so a tag never survives
// from the page before.
function setMetaContent(selector, attrs, content) {
  const existing = document.head.querySelector(selector);
  if (!content) {
    if (existing) existing.remove();
    return;
  }
  const el = existing || document.head.appendChild(document.createElement("meta"));
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
  el.setAttribute("content", content);
}

// Put the head back to the site's own defaults — its title, description,
// canonical, share card and no page schema. Called when a page that owned the
// head (a book page or the reader) closes, so the next page never shares the
// previous book's title, blurb or cover.
export function resetSeo() {
  if (typeof document === "undefined") return;
  applySeo({
    title: SITE_DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    image: DEFAULT_IMAGE,
    path: "/",
    fullTitle: true,
    imageWidth: DEFAULT_IMAGE_WIDTH,
    imageHeight: DEFAULT_IMAGE_HEIGHT,
  });
}

// schema.org Book — author, audience age range, language, cover and ISBN, plus
// an Offer for each format the book actually sells in. A paid title is typed as
// both Book and Product so the digital offer is eligible for product results;
// values come from the stored record only, and the prices are the book's own
// (or the standard price when a field is empty), never a converted guess.
export function bookJsonLd(book, path) {
  const url = canonicalUrl(path || (book.slug ? `/books/${book.slug}` : `/catalog/books/${book.id}`));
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
  const paper = paperbackPriceOf(book);
  if (offers.length && book.amazon_url && paper) {
    offers.push({
      "@type": "Offer",
      url: book.amazon_url,
      availability: "https://schema.org/InStock",
      priceCurrency: "USD",
      price: paper.toFixed(2),
      category: "print",
      itemOffered: { "@type": "Book", name: book.title, bookFormat: "Paperback" },
    });
  }
  // "3-5" — schema.org's typicalAgeRange syntax, taken from the record's own age
  // fields (age_min/age_max, else the ageRange label); omitted when it has none.
  const ageRange = ageRangeLabel(book).replace(/\u2013/g, "-") || undefined;
  const credit = authorCreditName(book.author);
  return {
    "@context": "https://schema.org",
    "@type": free ? "Book" : ["Book", "Product"],
    name: book.title,
    // Never guess an author: use the book's own record, and omit it when empty.
    author: credit ? { "@type": "Person", name: credit } : undefined,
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
  const text = String(book?.ageRange || "");
  const hasMin = Number.isFinite(min) && min > 0;
  const hasMax = Number.isFinite(max) && max > 0 && max >= min;
  // A 13+ title is open-ended. The catalogue stores "no upper limit" as 99, so a
  // band starting at 13 with no real cap (or that 99 sentinel) reads "13+", never
  // a range that pretends to end at 99.
  if (hasMin && min >= 13 && (!hasMax || max >= 99)) return `${min}+`;
  if (hasMin && hasMax) return min === max ? `${min}` : `${min}\u2013${max}`;
  // An open-ended age ("Ages 13+") stays open-ended. The digits in "13+" are one
  // number, never the range 1–3: a range is only read from a real dash between
  // two separate numbers.
  const plus = text.match(/(\d+)\s*\+/);
  if (plus) return `${Number(plus[1])}+`;
  // A real range written on the record ("Ages 3–5") is still read as a range
  // when only the youngest age was stored.
  const pair = text.match(/(\d+)\s*(?:-|\u2013|\u2014|to)\s*(\d+)/i);
  if (pair) return `${Number(pair[1])}\u2013${Number(pair[2])}`;
  if (hasMin) return `${min}+`;
  const single = text.match(/\d+/);
  return single ? String(Number(single[0])) : "";
}

// What a page title calls each kind of book, read from the record's own
// category. A coloring book, a collection of separate stories or a non-fiction
// title is never described as a read-along story.
const BOOK_DESCRIPTION_NOUN = {
  fiction: "fiction novel",
  "non-fiction": "non-fiction book",
  "coloring book": "coloring book",
  "book collection": "book collection",
  "chapter book": "chapter story",
  "picture book": "read-along picture book",
  anthology: "story collection",
};

// The format words a page title uses, read from the record's own category. A
// fiction novel is never called a picture book, and a picture book is named as
// one; the last entry is the fallback for a record with no category.
// The format words a page title uses, read from the record's own bookType: a
// story is a read-along story, a printable is a coloring activity workbook, a
// collection of separate stories is a book collection.
const BOOK_TITLE_KIND_BY_TYPE = {
  [BOOK_TYPE.STORYBOOK]: "Read-Along Story",
  [BOOK_TYPE.BUNDLE]: "Book Collection",
  [BOOK_TYPE.COLORING]: "Coloring Activity Workbook",
  [BOOK_TYPE.ACTIVITY]: "Coloring Activity Workbook",
  [BOOK_TYPE.NON_FICTION]: "Non-Fiction Book",
  [BOOK_TYPE.NOVEL]: "Fiction Novel",
};

// The same wording for a record filed before bookType existed, read from its
// category, so an older title is never described as the wrong kind of book.
const BOOK_TITLE_KIND_BY_CATEGORY = {
  "picture book": "Read-Along Story",
  "chapter book": "Chapter Story",
  anthology: "Story Collection",
  "book collection": "Book Collection",
  "coloring book": "Coloring Activity Workbook",
  "non-fiction": "Non-Fiction Book",
  fiction: "Fiction Novel",
};

// "{Title} – {kind} for Ages {x–y} | Access Labs Apps": the book, what kind of
// book it is, and the age band it is written for. A record with no age on it gets
// a title without an age band rather than an invented one.
export function bookSeoTitle(book) {
  const ages = ageRangeLabel(book);
  const kind =
    BOOK_TITLE_KIND_BY_TYPE[bookTypeOf(book)] ||
    BOOK_TITLE_KIND_BY_CATEGORY[String(book?.category || "").trim().toLowerCase()] ||
    "Read-Along Story";
  const middle = `${kind}${ages ? ` for Ages ${ages}` : ""}`;
  // The credit is never part of the title: the record's own author field can
  // already read "Recreated by Rao Marupudi", and prefixing it would print "by"
  // twice. The credit is printed on the page exactly as stored instead.
  return `${book?.title || "Book"} \u2013 ${middle} | ${SITE_NAME}`;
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

// Search descriptions are a target band, not just a ceiling: a search result
// shows roughly 120–155 characters, and a shorter one leaves the result looking
// unfinished.
export const DESCRIPTION_MIN = 120;

function tidyText(text) {
  return String(text || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Close a cut blurb so it reads as a finished sentence: a dangling separator is
// removed, then a dangling connector such as "…as you go, plus" is dropped so the
// sentence never trails off.
const TRAILING_WORD =
  /\s+(and|or|plus|with|for|but|to|of|in|at|by|from|into|than|as|about|the|a|an|that|which|who)$/i;

function closeSentence(text) {
  let value = tidyText(text).replace(/[,;:\u2013-]+$/, "").trim();
  // A cut can leave more than one trailing word behind ("…the creatures with
  // the"), so keep removing them until the sentence ends on a real word.
  while (TRAILING_WORD.test(value)) value = value.replace(TRAILING_WORD, "").trim();
  if (!value) return "";
  return /[.!?]$/.test(value) ? value : `${value}.`;
}

// A book's search description, 120–155 characters, always naming the book, its
// age range and the words "read-along", built from the book's own blurb and
// topped up only with facts the record holds (pages, author, themes). Nothing is
// invented: a title with no age on its record gets no age band rather than a
// guessed one, and no review, award or promise is ever added.
// What each kind of book is called in a search description. A coloring book or
// a collection of separate stories carries no narration of its own, so the
// narration claim is only made for the books that are actually read aloud.
export function bookSeoDescription(book) {
  const title = tidyText(book?.title) || "This book";
  const ages = ageRangeLabel(book);
  const key = String(book?.category || "").trim().toLowerCase();
  // The same category wording the page title uses, so a search result and a share
  // card never describe a novel as a picture book.
  const noun = BOOK_DESCRIPTION_NOUN[key] || "read-along picture book";
  const narrated = book?.readAlongEnabled !== false && key !== "book collection" && key !== "coloring book";
  const lead = `${title} \u2014 a ${noun}${ages ? ` for ages ${ages}` : ""}.`;
  const rawBlurb = tidyText(book?.description || book?.short_description);
  const blurb = rawBlurb && rawBlurb.toLowerCase() !== title.toLowerCase() ? rawBlurb : "";

  // Facts the record holds. Narration and word highlighting are named only for a
  // title that is really read aloud.
  const facts = [];
  if (book?.pageCount) facts.push(`${book.pageCount} pages${narrated ? " with narration and word highlighting" : ""}.`);
  const credit = authorCreditName(book?.author);
  if (credit) facts.push(`Written by ${credit}.`);
  if (book?.themes) facts.push(`Themes: ${tidyText(book.themes)}.`);
  if (narrated) facts.push("Narration and word highlighting let a child follow every word.");
  // A short last resort, so a title with few facts behind it still reaches the
  // 120-character floor instead of a stub.
  facts.push(narrated ? "Read along with narration." : "Part of the Access Labs Apps library.");

  let text = lead;
  if (blurb) {
    // Leave room for the space and the full stop the cut blurb is closed with,
    // so the blurb can never push the description past the ceiling.
    const room = DESCRIPTION_LIMIT - lead.length - 2;
    if (room > 45) {
      const fitted = closeSentence(sentenceTrim(blurb, room));
      if (fitted && lead.length + 1 + fitted.length <= DESCRIPTION_LIMIT) {
        text = `${lead} ${fitted}`;
      }
    }
  }
  // Too short still? Top up with facts the record holds, never past the ceiling.
  for (const fact of facts) {
    if (text.length >= DESCRIPTION_MIN) break;
    if (text.length + 1 + fact.length <= DESCRIPTION_LIMIT) text = `${text} ${fact}`;
  }
  return text.length > DESCRIPTION_LIMIT ? sentenceTrim(text) : text;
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
  const address = postalAddressFrom(location);
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: ORG_LOGO,
    image: ORG_LOGO,
    email: email || "contact@accesslabsapps.com",
    ...(telephone ? { telephone } : {}),
    // The Organization carries the business's own town, state, postal code and
    // country, taken from the location saved in Admin > Site — never a street
    // address, and never a value typed into the code. sameAs stays out until a
    // real social profile is saved, so it is never published empty or invented.
    ...(address ? { address } : {}),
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