import { createClientFromRequest } from "npm:@base44/sdk@0.8.31";
import { isSafeExternalUrl } from '../../shared/ssrfGuard.ts';

// Imports a coloring-book list into Book and Printable records. Admin only, on
// the same guard publishColoringBook uses: the check runs before the manifest is
// fetched and before any record is read or written, so a caller who is not a
// signed-in admin can neither publish a book nor replace a cover or PDF.
// The manifest address must also be a public http(s) URL, so the list can never
// be read from a private, loopback or cloud-metadata host.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== "admin") {
      return Response.json({ ok: false, error: "admin only" }, { status: 403 });
    }

    let body: any = {};
    try { body = await req.json(); } catch (_) { body = {}; }
    const url = body.manifestUrl;
    if (!url) return Response.json({ ok: false, error: "manifestUrl required" }, { status: 400 });
    if (!isSafeExternalUrl(url)) {
      return Response.json(
        { ok: false, error: "manifestUrl must be a public http(s) address" },
        { status: 400 }
      );
    }
    const res = await fetch(url);
    const parsed = await res.json().catch(() => null);
    if (!Array.isArray(parsed)) {
      return Response.json(
        { ok: false, error: "manifest must be a JSON list of books" },
        { status: 400 }
      );
    }
    // Nothing is written for an entry without a slug and a title: a bad list
    // must not leave junk Book or Printable records behind.
    const items: any[] = parsed.filter(
      (it) => it && typeof it.slug === "string" && it.slug.trim() && typeof it.title === "string" && it.title.trim()
    );
    const start = Math.max(0, Number(body.start) || 0);
    const limit = Math.min(Math.max(1, Number(body.limit) || 10), 50);
    const chunk = items.slice(start, start + limit);
    const results: any[] = [];

    for (const it of chunk) {
      try {
        const found = await base44.asServiceRole.entities.Book.filter({ slug: it.slug }, "", 3, 0);
        let bookId: string | null = null;
        let status = "";
        const bookFields: any = {
          coverImageUrl: it.coverImageUrl,
          backCoverImageUrl: it.backCoverImageUrl,
          completePdfUrl: it.completePdfUrl,
          hasCompletePdf: true,
          public_qr: true,
          coloring_qr_url: it.coloringQrUrl,
          isPublished: true,
          status: "published",
        };
        if (found && found.length) {
          bookId = found[0].id;
          await base44.asServiceRole.entities.Book.update(bookId, bookFields);
          status = "updated";
        } else {
          const created = await base44.asServiceRole.entities.Book.create({
            title: it.title,
            slug: it.slug,
            author: "Rao Marupudi",
            category: "Coloring Book",
            bookType: "Coloring Book",
            pageCount: it.pageCount,
            price: 4.99,
            isFree: false,
            language: "en",
            ...bookFields,
          });
          bookId = created.id;
          status = "created";
        }

        const prs = await base44.asServiceRole.entities.Printable.filter(
          { related_book: bookId, category: "Complete Books" }, "", 3, 0
        );
        let printableId: string | null = null;
        let pstatus = "";
        if (prs && prs.length) {
          printableId = prs[0].id;
          await base44.asServiceRole.entities.Printable.update(printableId, {
            downloadUrl: it.completePdfUrl,
            isPublished: true,
            status: "published",
          });
          pstatus = "updated";
        } else {
          const p = await base44.asServiceRole.entities.Printable.create({
            title: it.title + " - Complete Book",
            slug: it.slug + "-complete-book",
            category: "Complete Books",
            sortOrder: -1,
            related_book: bookId,
            downloadUrl: it.completePdfUrl,
            isPublished: true,
            status: "published",
          });
          printableId = p.id;
          pstatus = "created";
        }
        results.push({ key: it.key, status, bookId, printableId, pstatus });
      } catch (e) {
        results.push({ key: it.key, status: "error", error: String((e as any)?.message || e).slice(0, 200) });
      }
    }
    return Response.json({ ok: true, total: items.length, start, count: results.length, results });
  } catch (e) {
    return Response.json({ ok: false, error: String((e as any)?.message || e).slice(0, 300) }, { status: 500 });
  }
}