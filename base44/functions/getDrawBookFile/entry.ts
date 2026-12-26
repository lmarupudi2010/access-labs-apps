import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { internalError } from "../../shared/internalError.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { cleanText, readJsonBody } from "../../shared/formValidation.ts";
import { decideFor, fullFileUrl, samplePdfFromUrl, browserFileUrl } from "../../shared/protectedDownload.ts";

// Drawing pages for Draw Every Animal. The part PDF address stays on the
// server. A visitor who may open the book gets the file; everyone else gets
// a short sample. Page 60 of a paid book is not in that sample.

const asRows = (result: any) => (Array.isArray(result) ? result : result?.items || []);

function partsOf(book: any) {
  return (Array.isArray(book?.parts) ? book.parts : [])
    .map((part: any, index: number) => ({
      index,
      label: String(part?.label || `Part ${index + 1}`).trim(),
      books: String(part?.books || "").trim(),
      pages: Number(part?.pages) || 0,
      pdfUrl: String(part?.pdfUrl || "").trim(),
      privateRef: String(part?.privateFileRef || "").trim(),
    }))
    .filter((part: any) => part.label || part.pdfUrl || part.privateRef);
}

function animalNumber(text: string) {
  const match = /draw every animal book\s+(\d+)/i.exec(String(text || ""));
  const number = match ? Number(match[1]) : 0;
  return number >= 1 && number <= 5 ? number : 0;
}

function partForBook(number: number) {
  if (number === 1 || number === 2) return 1;
  if (number === 3 || number === 4) return 2;
  if (number === 5) return 3;
  return 0;
}

async function findBook(base44: any, key: string) {
  const db = base44.asServiceRole;
  const byId = await db.entities.Book.get(key).catch(() => null);
  if (byId) return byId;
  const rows = asRows(await db.entities.Book.filter({ slug: key }, null, 1).catch(() => []));
  return rows[0] || null;
}

async function hostBook(base44: any, book: any) {
  if (partsOf(book).length) return book;
  const rows = asRows(
    await base44.asServiceRole.entities.Book.filter({ isPublished: true, title: { $regex: "Draw Every Animal" } }, null, 20).catch(() => [])
  );
  return rows.find((row: any) => partsOf(row).length) || book;
}

async function partIsOpen(base44: any, user: any, book: any, part: any) {
  const own = await decideFor(base44, user, "book", book.id);
  if (own.decision?.allowed) return true;
  const number = animalNumber(book.title);
  const wanted = number || 0;
  const named = String(part?.books || "");
  const covers =
    (wanted === 5 && /book\s*5/i.test(named)) ||
    ((wanted === 1 || wanted === 2) && /books?\s*1/i.test(named)) ||
    ((wanted === 3 || wanted === 4) && /books?\s*3/i.test(named));
  if (!covers && !number) {
    // A collection part opens when the single book that part holds is free.
    const freeNumber = /book\s*5/i.test(named) ? 5 : /books?\s*1/i.test(named) ? 1 : /books?\s*3/i.test(named) ? 3 : 0;
    if (!freeNumber) return false;
    const rows = asRows(
      await base44.asServiceRole.entities.Book.filter({ isPublished: true, isFree: true }, null, 50).catch(() => [])
    );
    return rows.some((row: any) => animalNumber(row.title) === freeNumber);
  }
  if (!number) return false;
  const rows = asRows(
    await base44.asServiceRole.entities.Book.filter({ isPublished: true, title: { $regex: `Draw Every Animal Book ${number}` } }, null, 5).catch(() => [])
  );
  const match = rows.find((row: any) => animalNumber(row.title) === number);
  if (!match) return false;
  const access = await decideFor(base44, user, "book", match.id);
  return Boolean(access.decision?.allowed);
}

export default async function (req: Request): Promise<Response> {
  try {
    const body = await readJsonBody(req);
    const key = cleanText(body?.bookId || body?.slug, 80);
    const partNumber = Math.max(1, Math.floor(Number(body?.part) || 1));
    if (!key) return Response.json({ error: "invalid_request" }, { status: 400 });
    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "draw_book_file",
      windowMs: 60 * 60 * 1000,
      max: 120,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    const book = await findBook(base44, key);
    if (!book || book.isPublished === false) return Response.json({ error: "not_found" }, { status: 404 });
    const host = await hostBook(base44, book);
    const parts = partsOf(host);
    const publicParts = parts.map((part: any) => ({
      label: part.label,
      books: part.books,
      pages: part.pages,
    }));
    if (!parts.length) return Response.json({ parts: [], error: "no_file" }, { status: 404 });

    const index = Math.min(parts.length, partNumber) - 1;
    const part = parts[index];
    const user = await base44.auth.me().catch(() => null);
    const open = await partIsOpen(base44, user, book, part);
    const source = part.pdfUrl ? browserFileUrl(part.pdfUrl) : await fullFileUrl(base44, "book", host, host);
    if (!source) return Response.json({ parts: publicParts, error: "no_file" }, { status: 404 });

    if (open) {
      return Response.json({ allowed: true, parts: publicParts, url: source, sample: false, part: index + 1 });
    }
    const sample = await samplePdfFromUrl(source, `${book.title || "Drawing book"} part ${index + 1}`, 4);
    return Response.json({
      allowed: false,
      reason: user ? "purchase_required" : "auth_required",
      parts: publicParts,
      sample,
      samplePages: sample?.pages || 0,
      part: index + 1,
    });
  } catch (error) {
    return internalError(error, "getDrawBookFile");
  }
}
