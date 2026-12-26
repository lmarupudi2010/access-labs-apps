import { sizedImageUrl } from "@/lib/coverUrl";
import { bookDescriptionText } from "@/lib/suppliedBookDescriptions";
import { displayTitle } from "@/lib/displayTitle";
import { authorCreditName } from "@/lib/authors";
import {
  ageRangeLabel,
  bookSeoTitle,
  breadcrumbJsonLd,
  canonicalUrl,
  faqJsonLd,
  resetSeo,
} from "@/lib/seo";

// Everything a book's <head> carries: the title, the blurb, the canonical, the
// share card and the schema.org nodes. Every value is read from the Book record,
// and a field the record does not hold is left out rather than filled in — no
// cover, no og:image; no price, no Product; no ISBN, no isbn property.
//
// The tags are set by selector, so opening one book after another replaces the
// previous book's values instead of stacking a second set beside them, and a
// value that disappears is removed rather than left over from the last book.

const SITE_NAME = "Access Labs Apps";
const DESCRIPTION_LIMIT = 155;
// The same script id applySeo uses: a book page owns the page-level schema, so
// the node left behind by the previous page is always the one that is replaced.
const JSONLD_ID = "page-jsonld";

// How long a book's cover may take to report its own size before the share card
// is written without one. A scraper never waits, so the tags are set either way.
const MEASURE_TIMEOUT_MS = 4000;

function tidy(text) {
  return String(text || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// The book's own blurb, at most 155 characters and always cut on a word boundary.
// A record with no blurb stays blank. No description is invented for it.
export function bookBlurb(book, limit = DESCRIPTION_LIMIT) {
  const raw = tidy(bookDescriptionText(book));
  if (!raw) return "";
  if (raw.length <= limit) return raw;
  const cut = raw.slice(0, limit);
  const space = cut.lastIndexOf(" ");
  // Cut on a word boundary, then drop a dangling connector the cut left behind
  // ("… keep him warm when"), so the blurb ends on a real word.
  return (space > 60 ? cut.slice(0, space) : cut)
    .replace(/[,;:\u2013-]+$/, "")
    .replace(
      /\s+(?:and|or|plus|with|for|but|to|of|in|at|by|from|into|than|as|about|the|a|an|that|which|who|when|where|while)$/i,
      ""
    )
    .trim();
}

// The book's own cover, on the public media address so a scraper can fetch it.
function coverOf(book) {
  const cover = String(book?.coverImageUrl || "").trim();
  return cover ? sizedImageUrl(cover) || "" : "";
}

// The cover's own pixel size, read from the image itself — never an assumed
// 1200x630. Resolves null when the image cannot be measured (offline, or the
// host refuses the request), in which case the share card simply carries no size.
function measureImage(url) {
  return new Promise((resolve) => {
    if (!url || typeof Image === "undefined") {
      resolve(null);
      return;
    }
    let settled = false;
    const done = (size) => {
      if (settled) return;
      settled = true;
      resolve(size);
    };
    const probe = new Image();
    probe.onload = () =>
      done({ width: probe.naturalWidth, height: probe.naturalHeight });
    probe.onerror = () => done(null);
    probe.src = url;
    setTimeout(() => done(null), MEASURE_TIMEOUT_MS);
  });
}

function pageCountOf(book) {
  const pages = Number(book?.pageCount);
  return Number.isFinite(pages) && pages > 0 ? pages : undefined;
}

function dropEmpty(node) {
  return Object.fromEntries(Object.entries(node).filter(([, value]) => value !== undefined));
}

function setMeta(selector, attrs, content) {
  const existing = document.head.querySelector(selector);
  if (!content) {
    if (existing) existing.remove();
    return;
  }
  const el = existing || document.head.appendChild(document.createElement("meta"));
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
  el.setAttribute("content", content);
}

function setCanonical(url) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", url);
}

// schema.org Book: the title, its author, format, language, cover, page count,
// the age band it is written for and its ISBN — the last only when the record
// really carries one.
export function bookSchema(book, url) {
  const ages = ageRangeLabel(book).replace(/\u2013/g, "-");
  return dropEmpty({
    "@context": "https://schema.org",
    "@type": "Book",
    name: displayTitle(book?.title) || undefined,
    author: authorCreditName(book?.author) ? { "@type": "Person", name: authorCreditName(book?.author) } : undefined,
    bookFormat: "EBook",
    inLanguage: book?.language || undefined,
    image: coverOf(book) || undefined,
    numberOfPages: pageCountOf(book),
    audience: ages ? { "@type": "PeopleAudience", typicalAgeRange: ages } : undefined,
    isbn: String(book?.isbn || "").trim() || undefined,
    description: tidy(bookDescriptionText(book)) || undefined,
    url,
  });
}

// Home > Library > {Title}, in the trail the page shows.
export function bookBreadcrumbSchema(book, path) {
  return breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Library", path: "/books" },
    { name: displayTitle(book?.title) || "Book", path: path || "/books" },
  ]);
}

// Writes the book's head tags and schema, and returns a cleanup that takes the
// schema back off the document when the page closes.
export function applyBookHead(book, { path, faq } = {}) {
  if (typeof document === "undefined" || !book) return () => {};
  // False once this book's head has been replaced, so a measurement that lands
  // late can never write the previous cover's size onto the next book.
  let live = true;

  const bookPath = path || `/books/${book.slug || book.id}`;
  const url = canonicalUrl(bookPath);
  const title = bookSeoTitle(book);
  const description = bookBlurb(book);
  const cover = coverOf(book);

  document.title = title;
  setMeta('meta[name="description"]', { name: "description" }, description);
  setCanonical(url);

  setMeta('meta[property="og:type"]', { property: "og:type" }, "book");
  setMeta('meta[property="og:title"]', { property: "og:title" }, title);
  setMeta('meta[property="og:description"]', { property: "og:description" }, description);
  setMeta('meta[property="og:url"]', { property: "og:url" }, url);
  setMeta('meta[property="og:site_name"]', { property: "og:site_name" }, SITE_NAME);
  // A book with no cover on its record shares without an image, never with the
  // previous book's cover left behind in the head.
  setMeta('meta[property="og:image"]', { property: "og:image" }, cover);
  // The cover's own pixel size, read from the image itself. Cleared first, so a
  // title with no cover — or one whose cover will not load — never keeps the
  // dimensions of the book opened before it.
  setMeta('meta[property="og:image:width"]', { property: "og:image:width" }, "");
  setMeta('meta[property="og:image:height"]', { property: "og:image:height" }, "");
  if (cover) {
    measureImage(cover).then((size) => {
      if (!live || !size || !size.width || !size.height) return;
      setMeta('meta[property="og:image:width"]', { property: "og:image:width" }, String(size.width));
      setMeta('meta[property="og:image:height"]', { property: "og:image:height" }, String(size.height));
    });
  }

  setMeta('meta[name="twitter:card"]', { name: "twitter:card" }, "summary_large_image");
  setMeta('meta[name="twitter:title"]', { name: "twitter:title" }, title);
  setMeta('meta[name="twitter:description"]', { name: "twitter:description" }, description);
  setMeta('meta[name="twitter:image"]', { name: "twitter:image" }, cover);

  // The book's own node, its trail and, when the page shows them, its questions.
  // No price and no rating is ever published here.
  const blocks = [
    bookSchema(book, url),
    bookBreadcrumbSchema(book, bookPath),
    // Only a page that really shows questions and answers carries FAQPage.
    faq && faq.length ? faqJsonLd(faq) : null,
  ].filter(Boolean);

  const previous = document.getElementById(JSONLD_ID);
  if (previous) previous.remove();
  if (blocks.length > 0) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = JSONLD_ID;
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

  return () => {
    live = false;
    const script = document.getElementById(JSONLD_ID);
    if (script) script.remove();
    // Put the head back to the site defaults, so the page that follows this book
    // never carries its title, blurb, cover or cover size in its own share card.
    resetSeo();
  };
}