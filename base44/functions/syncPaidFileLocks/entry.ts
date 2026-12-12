import { createClientFromRequest } from 'npm:@base44/sdk';
import { internalError } from "../../shared/internalError.ts";
import { isPlatformAuthorized } from "../../shared/functionAuth.ts";
import { syncBookLocks } from "../../shared/paidFileLocks.ts";

// Keeps a paid book's full files out of its public record (see
// shared/paidFileLocks.ts). Called by the "Paid Book File Lock" workflows on
// every Book and Printable save, and by an admin to sweep the whole catalogue.
// Body: { bookId } for one book, { printableId } for the book a printable
// belongs to, or { all: true, cursor? } to sweep published books 50 at a time.
// Authorization: an authenticated admin identity (shared/functionAuth.ts).

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await isPlatformAuthorized(req, base44))) {
      return Response.json({ error: "unauthorized" }, { status: 403 });
    }
    const body = (await req.json().catch(() => ({}))) || {};
    const db = base44.asServiceRole;

    if (body.all === true) {
      const page = await db.entities.Book.filter(
        {},
        { fields: ["id"], sort: "id", limit: 50, ...(body.cursor ? { cursor: body.cursor } : {}) }
      );
      const results = [];
      for (const row of page?.items || []) results.push(await syncBookLocks(base44, row.id));
      return Response.json({
        ok: true,
        changed: results.filter((r: any) => (r.changed || []).length || (r.movedPrintables || []).length),
        next_cursor: page?.has_more ? page.next_cursor : null,
      });
    }

    let bookId = String(body.bookId || "").trim();
    if (!bookId && body.printableId) {
      const printable = await db.entities.Printable.get(String(body.printableId)).catch(() => null);
      bookId = String(printable?.related_book || "").trim();
    }
    if (!bookId) return Response.json({ ok: true, skipped: "no_book" });
    return Response.json({ ok: true, ...(await syncBookLocks(base44, bookId)) });
  } catch (error) {
    return internalError(error, "syncPaidFileLocks");
  }
}
