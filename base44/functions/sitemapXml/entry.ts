// XML sitemap for the public site: static pages plus every published book,
// series, printable and guide. Built from the request's own origin so it works
// on the base44 domain and on any connected custom domain.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.52";

const STATIC_PATHS = [
  "/",
  "/books",
  "/Catalog/Printables",
  "/guides",
  "/safety",
  "/About",
  "/Blogs",
  "/Contact",
  "/Browse",
  "/privacy",
  "/terms",
  "/refund",
];

function escapeXml(value: unknown): string {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function urlEntry(origin: string, path: string, lastmod?: string): string {
  const mod = lastmod ? `\n    <lastmod>${escapeXml(String(lastmod).slice(0, 10))}</lastmod>` : "";
  return `  <url>\n    <loc>${escapeXml(`${origin}${path}`)}</loc>${mod}\n    <changefreq>weekly</changefreq>\n  </url>`;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    // Absolute URLs are required in a sitemap. Prefer the host the request
    // actually arrived on (works on a connected custom domain), ignoring the
    // internal dispatcher host, and fall back to the published app domain.
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const origin = host && !host.includes("workers.dev") ? `https://${host}` : "https://safe-haven-labs.base44.app";

    const [books, series, printables, guides] = await Promise.all([
      base44.asServiceRole.entities.Book.filter({ isPublished: true }, "-updated_date", 1000).catch(() => []),
      base44.asServiceRole.entities.Series.list("order", 100).catch(() => []),
      base44.asServiceRole.entities.Printable.filter({ isPublished: true }, "-updated_date", 500).catch(() => []),
      base44.asServiceRole.entities.Guide.filter({ status: "published" }, "-updated_date", 300).catch(() => []),
    ]);

    const entries: string[] = STATIC_PATHS.map((p) => urlEntry(origin, p));
    (books || []).forEach((b: any) => entries.push(urlEntry(origin, `/books/${b.slug || b.id}`, b.updated_date)));
    (series || []).forEach((s: any) => entries.push(urlEntry(origin, `/series/${s.slug || s.id}`, s.updated_date)));
    (printables || []).forEach((p: any) =>
      entries.push(urlEntry(origin, `/printables/${p.slug || p.id}`, p.updated_date))
    );
    (guides || []).forEach((g: any) => entries.push(urlEntry(origin, `/guides/${g.slug || g.id}`, g.updated_date)));

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join(
      "\n"
    )}\n</urlset>`;

    return new Response(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}