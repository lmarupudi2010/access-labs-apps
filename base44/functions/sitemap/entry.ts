import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { withoutArchivedDuplicates } from "../../shared/archivedDuplicates.ts";

// Public XML sitemap: static pages plus every published book, blog post,
// series, printable, guide, safety printable, digital product, app and Learn to
// Read unit.
// Safety printables get per-language hreflang alternates (xhtml:link) so each
// language version is indexed.
// Served from /functions/sitemap and declared in robots.txt next to the page
// sitemap at /sitemap.xml. The canonical origin is hard-coded so every <loc> is
// on the public domain no matter which host reaches the function.
function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Read every published record. A fixed limit dropped the older printables once
// the catalogue passed a few hundred.
async function readPublished(entity: any, query: Record<string, unknown>) {
  const records: any[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    if (cursor) {
      if (seen.has(cursor)) break;
      seen.add(cursor);
    }
    const page = await entity.filter(query, {
      limit: 500,
      sort: "-updated_date",
      ...(cursor ? { cursor } : {}),
    });
    const items = Array.isArray(page) ? page : page?.items || [];
    records.push(...items);
    if (Array.isArray(page) || !page?.has_more || !items.length) break;
    cursor = page.next_cursor;
  } while (cursor);
  return records;
}

const SP_LANG_CODES: Record<string, string> = {
  English: "en",
  Spanish: "es",
  Hindi: "hi",
  Arabic: "ar",
  French: "fr",
  Portuguese: "pt",
  Chinese: "zh",
  Telugu: "te",
};

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    // Canonical public origin - hard-coded so every <loc> (and hreflang href)
    // is on the real domain, never the platform host the function was reached
    // through.
    const origin = "https://accesslabsapps.com";
    const today = new Date().toISOString().slice(0, 10);

    const [publishedBooks, printables, guides, series, safetyPrintables, posts, digital, apps, phonicsUnits, pictureTitles, pictureVersions] = await Promise.all([
      // The catalogue already holds more than 400 titles, so the book query reads
      // far past that: a title that falls off the end would drop out of search
      // without anyone noticing.
      base44.asServiceRole.entities.Book.filter({ isPublished: true }, "-updated_date", 2000).catch(() => []),
      readPublished(base44.asServiceRole.entities.Printable, { isPublished: true }).catch(() => []),
      base44.asServiceRole.entities.Guide.filter({ status: "published" }, "-updated_date", 200).catch(() => []),
      base44.asServiceRole.entities.Series.list("order", 100).catch(() => []),
      base44.asServiceRole.entities.SafetyPrintable.filter({ status: "published" }, "-updated_date", 300).catch(() => []),
      base44.asServiceRole.entities.BlogPost.filter({ isPublished: true }, "-updated_date", 300).catch(() => []),
      base44.asServiceRole.entities.DigitalProduct.filter({ isPublished: true }, "-updated_date", 300).catch(() => []),
      base44.asServiceRole.entities.App.filter({ isPublished: true }, null, 100).catch(() => []),
      base44.asServiceRole.entities.PhonicsUnit.list("order", 100).catch(() => []),
      base44.asServiceRole.entities.PictureBookTitle.filter({ status: "published" }, "-updated_date", 200).catch(() => []),
      base44.asServiceRole.entities.PictureBookVersion
        .filter({ version_number: 2, status: "published", is_locked: false }, "-updated_date", 200)
        .catch(() => []),
    ]);

    // An archived copy is published but is not a page of its own - it redirects
    // to the book it duplicates - so it is never listed here.
    const books = withoutArchivedDuplicates(publishedBooks);

    // The fixed pages carry no <lastmod>: their content does not change day to
    // day, and a date that moves on every request teaches search engines to
    // ignore the field. Records below carry the day they really last changed.
    const urls: { loc: string; lastmod?: string; priority: string; alternates?: { hreflang: string; href: string }[] }[] = [
      { loc: "/", priority: "1.0" },
      { loc: "/books", priority: "0.9" },
      { loc: "/shop", priority: "0.9" },
      { loc: "/membership", priority: "0.8" },
      // Every address is the lower-case one the site redirects to.
      { loc: "/free-printables", priority: "0.8" },
      { loc: "/paid-printables", priority: "0.8" },
      { loc: "/safety-printables", priority: "0.9" },
      { loc: "/guides", priority: "0.8" },
      { loc: "/health-guide", priority: "0.7" },
      { loc: "/safety", priority: "0.8" },
      { loc: "/emergency-contacts", priority: "0.8" },
      { loc: "/nutrition", priority: "0.7" },
      { loc: "/learn-to-read", priority: "0.8" },
      { loc: "/read-along-library", priority: "0.7" },
      { loc: "/catalog/digital", priority: "0.8" },
      { loc: "/activity-packs", priority: "0.8" },
      { loc: "/storybook-printables", priority: "0.8" },
      { loc: "/apps", priority: "0.8" },
      { loc: "/teachers", priority: "0.7" },
      { loc: "/about", priority: "0.5" },
      { loc: "/author/namu-marupudi", priority: "0.5" },
      { loc: "/author/rao-marupudi", priority: "0.5" },
      { loc: "/contact", priority: "0.5" },
      { loc: "/faq", priority: "0.5" },
      { loc: "/reports/content-gap", priority: "0.3" },
      ...[
        "combined",
        "analysis",
        "scores",
        "ages-1-8",
        "ages-8-12",
        "ages-9-12",
        "ages-13-plus",
        "ages-18-plus",
        "kids-shelf-block-design",
      ].map((slug) => ({ loc: `/reports/content-gap/${slug}`, priority: "0.25" })),
      { loc: "/childrens-books", priority: "0.8" },
      { loc: "/blogs", priority: "0.4" },
      { loc: "/series", priority: "0.7" },
      { loc: "/privacy", priority: "0.2" },
      { loc: "/accessibility", priority: "0.2" },
      { loc: "/terms", priority: "0.2" },
      { loc: "/refund", priority: "0.2" },
    ];

    // The picture-book read-along shelf (titles 012–020). A title is listed only
    // while its Version 2 is published and unlocked, the same rule the public
    // reader applies, so no address here leads to a book a reader cannot open.
    const livePictureTitles = (() => {
      const live = new Set(
        (pictureVersions || [])
          .filter((v: any) => Number(v.version_number) === 2 && v.status === "published" && v.is_locked === false)
          .map((v: any) => v.title_id)
      );
      return (pictureTitles || []).filter((t: any) => t.status === "published" && live.has(t.id));
    })();
    if (livePictureTitles.length > 0) {
      urls.push({ loc: "/picture-books", priority: "0.8" });
      for (const pictureBook of livePictureTitles) {
        if (!pictureBook.slug) continue;
        urls.push({
          loc: `/picture-books/${pictureBook.slug}`,
          lastmod: String(pictureBook.updated_date || today).slice(0, 10),
          priority: "0.7",
        });
      }
    }

    for (const book of books || []) {
      if (!book.slug) continue;
      const en = `/books/${book.slug}`;
      const lastmod = String(book.updated_date || today).slice(0, 10);
      // A book with a Spanish pilot edition lists both versions, each with the
      // same en / es / x-default alternates (x-default = the English page).
      const alternates = book.hasSpanishEdition
        ? [
            { hreflang: "en", href: `${origin}${en}` },
            { hreflang: "es", href: `${origin}/es/${book.slug}` },
            { hreflang: "x-default", href: `${origin}${en}` },
          ]
        : undefined;
      urls.push({ loc: en, lastmod, priority: "0.9", alternates });
      if (book.hasSpanishEdition) {
        urls.push({ loc: `/es/${book.slug}`, lastmod, priority: "0.8", alternates });
      }
    }
    // The library's category pages (/collections/{slug}), listed only when the
    // catalogue really holds a title in them, so no address in the sitemap leads
    // to an empty shelf. Mirrors src/lib/bookCollections.js.
    const shelf = books || [];
    const isFactual = (b: any) =>
      ["non-fiction", "nonfiction", "guide"].includes(String(b?.category || "").toLowerCase());
    const inAgeBand = (b: any, low: number, high: number) => {
      const min = Number(b?.age_min);
      const max = Number(b?.age_max);
      return Number.isFinite(min) && Number.isFinite(max) && min <= high && max >= low;
    };
    const collections: { slug: string; has: (b: any) => boolean }[] = [
      { slug: "fiction", has: (b) => !isFactual(b) },
      { slug: "non-fiction", has: isFactual },
      { slug: "ages-3-5", has: (b) => inAgeBand(b, 3, 5) },
      { slug: "ages-6-8", has: (b) => inAgeBand(b, 6, 8) },
      { slug: "ages-9-12", has: (b) => inAgeBand(b, 9, 12) },
      { slug: "ages-13-plus", has: (b) => inAgeBand(b, 13, 99) },
      { slug: "picture-books", has: (b) => b?.category === "Picture Book" },
      { slug: "chapter-books", has: (b) => b?.category === "Chapter Book" },
      { slug: "anthologies", has: (b) => b?.category === "Anthology" },
    ];
    for (const entry of collections) {
      if (shelf.some(entry.has)) {
        urls.push({ loc: `/collections/${entry.slug}`, priority: "0.7" });
      }
    }
    // A printable's address is its named one (/printables/{slug}); a sheet that
    // has no slug yet keeps its record-id address, which the page still serves.
    for (const item of printables || []) {
      urls.push({
        loc: `/printables/${item.slug || item.id}`,
        lastmod: String(item.updated_date || today).slice(0, 10),
        priority: "0.6",
      });
    }
    for (const post of posts || []) {
      urls.push({
        loc: `/blogs/${post.slug || post.id}`,
        lastmod: String(post.updated_date || today).slice(0, 10),
        priority: "0.6",
      });
    }
    for (const guide of guides || []) {
      if (!guide.slug) continue;
      urls.push({
        loc: `/guides/${guide.slug}`,
        lastmod: String(guide.updated_date || today).slice(0, 10),
        priority: "0.7",
      });
    }
    for (const item of series || []) {
      if (!item.slug) continue;
      // A series page with no published book yet is a coming-soon shell, so it
      // is left out until it has something to read.
      const hasBooks = (books || []).some(
        (b) =>
          b.series === item.id ||
          b.series === item.slug ||
          (Array.isArray(item.books) && item.books.includes(b.id))
      );
      if (!hasBooks) continue;
      urls.push({
        loc: `/series/${item.slug}`,
        lastmod: String(item.updated_date || today).slice(0, 10),
        priority: "0.7",
      });
    }
    // Digital products: every published sheet, bundle and collection has its own
    // page. A product still being built shows a placeholder, so it waits.
    for (const item of digital || []) {
      if (!item.id || item.status === "build_pending") continue;
      urls.push({
        loc: `/catalog/digital/${item.id}`,
        lastmod: String(item.updated_date || today).slice(0, 10),
        priority: "0.6",
      });
    }
    // Apps: each one's named address (/apps/{name-slug}), the same slug the app
    // page resolves and redirects to.
    for (const item of apps || []) {
      const slug = String(item.name || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (!slug) continue;
      urls.push({
        loc: `/apps/${slug}`,
        lastmod: String(item.updated_date || today).slice(0, 10),
        priority: "0.6",
      });
    }
    // Safety printables: one entry per published sheet, with hreflang alternates
    // for the sheet's own language and x-default so each language version is
    // indexed on its own.
    for (const item of safetyPrintables || []) {
      if (!item.slug) continue;
      const loc = `/safety-printables/${item.slug}`;
      const langCode = SP_LANG_CODES[item.language || "English"] || "en";
      urls.push({
        loc,
        lastmod: String(item.updated_date || today).slice(0, 10),
        priority: "0.7",
        alternates: [
          { hreflang: langCode, href: `${origin}${loc}` },
          { hreflang: "x-default", href: `${origin}${loc}` },
        ],
      });
    }
    // Learn to Read: one address per published unit, which is the strand's own
    // teaching page. A lesson page is an interactive exercise rather than a
    // document, so it is not listed on its own.
    for (const unit of phonicsUnits || []) {
      const order = Number(unit.order);
      if (!Number.isFinite(order) || order < 1) continue;
      if (unit.isPublished === false) continue;
      urls.push({
        loc: `/learn-to-read/${order}`,
        lastmod: String(unit.updated_date || today).slice(0, 10),
        priority: "0.6",
      });
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls
  .map((entry) => {
    // The sitemap schema fixes the order inside <url>: loc first, then lastmod
    // and priority, and the hreflang links last. Any other order is rejected by
    // strict validators, so the alternates follow the loc.
    const lastmod = entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : "";
    const head = `  <url>\n    <loc>${escapeXml(origin + entry.loc)}</loc>${lastmod}<priority>${entry.priority}</priority>`;
    const alts = (entry.alternates || [])
      .map((a) => `\n    <xhtml:link rel="alternate" hreflang="${escapeXml(a.hreflang)}" href="${escapeXml(a.href)}"/>`)
      .join("");
    return `${head}${alts}</url>`;
  })
  .join("\n")}
</urlset>`;

    return new Response(xml, {
      status: 200,
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
    });
  } catch (error) {
    return internalError(error, "sitemap");
  }
}