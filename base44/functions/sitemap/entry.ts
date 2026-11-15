import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";

// Public XML sitemap: static pages plus every published book, blog post,
// series, printable, guide and safety printable. Safety printables get per-language
// hreflang alternates (xhtml:link) so each language version is indexed.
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
    // Canonical public origin — hard-coded so every <loc> (and hreflang href)
    // is on the real domain, never the platform host the function was reached
    // through.
    const origin = "https://www.accesslabsapps.com";
    const today = new Date().toISOString().slice(0, 10);

    const [books, printables, guides, series, safetyPrintables, posts] = await Promise.all([
      base44.asServiceRole.entities.Book.filter({ isPublished: true }, "-updated_date", 500).catch(() => []),
      base44.asServiceRole.entities.Printable.filter({ isPublished: true }, "-updated_date", 300).catch(() => []),
      base44.asServiceRole.entities.Guide.filter({ status: "published" }, "-updated_date", 200).catch(() => []),
      base44.asServiceRole.entities.Series.list("order", 100).catch(() => []),
      base44.asServiceRole.entities.SafetyPrintable.filter({ status: "published" }, "-updated_date", 300).catch(() => []),
      base44.asServiceRole.entities.BlogPost.filter({ isPublished: true }, "-updated_date", 300).catch(() => []),
    ]);

    const urls: { loc: string; lastmod: string; priority: string; alternates?: { hreflang: string; href: string }[] }[] = [
      { loc: "/", lastmod: today, priority: "1.0" },
      { loc: "/books", lastmod: today, priority: "0.9" },
      { loc: "/membership", lastmod: today, priority: "0.8" },
      // Every address is the lower-case one the site redirects to.
      { loc: "/catalog/printables", lastmod: today, priority: "0.8" },
      { loc: "/safety-printables", lastmod: today, priority: "0.9" },
      { loc: "/guides", lastmod: today, priority: "0.8" },
      { loc: "/safety", lastmod: today, priority: "0.8" },
      { loc: "/emergency-contacts", lastmod: today, priority: "0.8" },
      { loc: "/about", lastmod: today, priority: "0.5" },
      { loc: "/contact", lastmod: today, priority: "0.5" },
      { loc: "/blogs", lastmod: today, priority: "0.4" },
      { loc: "/series", lastmod: today, priority: "0.7" },
    ];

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
      urls.push({
        loc: `/series/${item.slug}`,
        lastmod: String(item.updated_date || today).slice(0, 10),
        priority: "0.7",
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

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls
  .map((entry) => {
    const alts = (entry.alternates || [])
      .map((a) => `    <xhtml:link rel="alternate" hreflang="${escapeXml(a.hreflang)}" href="${escapeXml(a.href)}"/>`)
      .join("\n");
    const block = alts ? `${alts}\n  ` : "  ";
    return `  <url>\n${block}<loc>${escapeXml(origin + entry.loc)}</loc><lastmod>${entry.lastmod}</lastmod><priority>${entry.priority}</priority></url>`;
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