// Per-page titles, descriptions, Open Graph tags and schema.org JSON-LD.
// index.html is served as-is, so these are applied to the document head at
// runtime — one place that both the book/series/printable/guide pages use.

const SITE_NAME = "Access Labs Apps";
const DEFAULT_IMAGE =
  "https://static.wixstatic.com/media/12d367_4f26ccd17f8f4e3a8958306ea08c2332~mv2.png";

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

function absolute(pathOrUrl) {
  if (!pathOrUrl) return "";
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${window.location.origin}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

export function applySeo({ title, description, image, path, type = "website", jsonLd } = {}) {
  if (typeof document === "undefined") return;
  const fullTitle = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
  const url = absolute(path || window.location.pathname);
  const desc = (description || "").slice(0, 300);
  const img = absolute(image) || DEFAULT_IMAGE;

  document.title = fullTitle;
  if (desc) upsertMeta('meta[name="description"]', { name: "description", content: desc });
  upsertLink("canonical", url);

  upsertMeta('meta[property="og:title"]', { property: "og:title", content: fullTitle });
  if (desc) upsertMeta('meta[property="og:description"]', { property: "og:description", content: desc });
  upsertMeta('meta[property="og:type"]', { property: "og:type", content: type });
  upsertMeta('meta[property="og:url"]', { property: "og:url", content: url });
  upsertMeta('meta[property="og:image"]', { property: "og:image", content: img });
  upsertMeta('meta[property="og:site_name"]', { property: "og:site_name", content: SITE_NAME });
  upsertMeta('meta[name="twitter:card"]', { name: "twitter:card", content: "summary_large_image" });
  upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: fullTitle });
  if (desc) upsertMeta('meta[name="twitter:description"]', { name: "twitter:description", content: desc });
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
// book carries one. Values come from the stored record only.
export function bookJsonLd(book) {
  const offer = book.amazon_url
    ? {
        "@type": "Offer",
        url: book.amazon_url,
        availability: "https://schema.org/InStock",
        priceCurrency: "USD",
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
    author: { "@type": "Person", name: book.author || "Namu Marupudi" },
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