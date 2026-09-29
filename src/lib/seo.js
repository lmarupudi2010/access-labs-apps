import { useEffect } from "react";

const SITE_NAME = "Access Labs Apps";
const FALLBACK_TITLE = `${SITE_NAME} — Family Safety, Books & Free Printables`;
const FALLBACK_DESCRIPTION =
  "Stories, printables and safety tools for growing hearts — calm, trustworthy resources for everyday family life.";

function upsertMeta(attr, key, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

// Per-page SEO + social sharing: unique title/description, canonical URL,
// Open Graph/Twitter tags and optional schema.org structured data. Cleaned up
// on unmount by removing only the JSON-LD node it added.
export function usePageMeta({ title, description, image, type = "website", path, jsonLd }) {
  const descriptionText = description || FALLBACK_DESCRIPTION;
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : "";

  useEffect(() => {
    const fullTitle = title ? `${title} · ${SITE_NAME}` : FALLBACK_TITLE;
    document.title = fullTitle;

    const url = `${window.location.origin}${path || window.location.pathname}`;
    upsertMeta("name", "description", descriptionText);
    upsertMeta("property", "og:title", fullTitle);
    upsertMeta("property", "og:description", descriptionText);
    upsertMeta("property", "og:type", type);
    upsertMeta("property", "og:url", url);
    upsertMeta("name", "twitter:title", fullTitle);
    upsertMeta("name", "twitter:description", descriptionText);
    if (image) {
      upsertMeta("property", "og:image", image);
      upsertMeta("name", "twitter:image", image);
      upsertMeta("name", "twitter:card", "summary_large_image");
    }
    upsertCanonical(url);

    let script = null;
    if (jsonLdString) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.textContent = jsonLdString;
      document.head.appendChild(script);
    }
    return () => {
      if (script && script.parentNode) script.parentNode.removeChild(script);
    };
  }, [title, descriptionText, image, type, path, jsonLdString]);
}

// schema.org Book record for a book page, including its author, age range and
// the Amazon offer when one is set.
export function bookJsonLd(book, url) {
  if (!book) return null;
  const offers = book.amazon_url
    ? {
        "@type": "Offer",
        url: book.amazon_url,
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
      }
    : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    author: { "@type": "Person", name: book.author || "Namu Marupudi" },
    image: book.coverImageUrl || undefined,
    description: book.short_description || book.description || undefined,
    isbn: book.isbn || undefined,
    numberOfPages: book.pageCount || undefined,
    inLanguage: book.language || "en",
    ...(book.ageRange ? { typicalAgeRange: String(book.ageRange).replace(/[^0-9+-]/g, "") } : {}),
    url,
    publisher: { "@type": "Organization", name: "Access Labs Apps" },
    offers,
  };
}