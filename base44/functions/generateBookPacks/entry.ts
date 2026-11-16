import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { internalError } from "../../shared/internalError.ts";
import { buildPackPdf, packTitle } from "./packPdf.ts";

// Admin-only: builds one printable activity pack for every published book that
// does not have one yet. Each pack is generated from that book's own record (its
// title, author, talk-about questions and vocabulary) and uploaded to public
// storage, then linked to the book through Printable.related_book, which is what
// the book page's "Get the printable" button reads.
//
// Re-runnable: books that already have a linked printable are skipped, so the
// same call finishes a part-built catalogue or picks up newly published titles.
//   { limit: 12 }        build the next few books (default 12, capped at 30)
//   { bookIds: [...] }   build exactly these books

const MAX_PER_CALL = 30;
const WORKERS = 4;
const COLORING = "coloring book";

function slugify(value: string): string {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

function printableFor(book: any, downloadUrl: string) {
  const base = slugify(book.slug || book.title) || `book-${book.id}`;
  const record: Record<string, any> = {
    title: packTitle(book),
    slug: `${base}-activity-pack`,
    description: `A printable activity pack for ${String(book.title || "this story").trim()}: talk-about questions, story words to practise, and a page to draw the best part.`,
    category: "Activity Sheets",
    skill: "activity sheet",
    language: "English",
    imageUrl: book.coverImageUrl || "",
    downloadUrl,
    related_book: book.id,
    isPublished: true,
    status: "published",
    sortOrder: 0,
  };
  if (book.ageRange) record.ageRange = book.ageRange;
  if (typeof book.age_min === "number") record.age_min = book.age_min;
  if (typeof book.age_max === "number") record.age_max = book.age_max;
  return record;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Admins only" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const limit = Math.min(Math.max(Number(body?.limit) || 12, 1), MAX_PER_CALL);
    const requestedIds = Array.isArray(body?.bookIds) ? body.bookIds.filter(Boolean).slice(0, MAX_PER_CALL) : [];

    const books =
      (await base44.asServiceRole.entities.Book.filter({ isPublished: true }, null, 1000)) || [];
    const linked =
      (await base44.asServiceRole.entities.Printable.filter({ related_book: { $exists: true } }, null, 2000)) ||
      [];
    const covered = new Set(linked.map((p: any) => p.related_book).filter(Boolean));

    const candidates = books.filter(
      (b: any) =>
        b &&
        b.isPublished !== false &&
        !covered.has(b.id) &&
        String(b.category || "").trim().toLowerCase() !== COLORING
    );

    const todo = requestedIds.length
      ? candidates.filter((b: any) => requestedIds.includes(b.id))
      : candidates.slice(0, limit);

    const queue = [...todo];
    const built: string[] = [];
    const failed: { title: string; reason: string }[] = [];

    const worker = async () => {
      while (queue.length) {
        const book = queue.shift();
        if (!book) continue;
        try {
          const bytes = await buildPackPdf(book);
          const name = `${slugify(book.slug || book.title) || book.id}-activity-pack.pdf`;
          const file = new File([bytes], name, { type: "application/pdf" });
          const { file_url } = await base44.asServiceRole.integrations.Core.UploadPublicFile({ file });
          if (!file_url) throw new Error("upload returned no url");
          await base44.asServiceRole.entities.Printable.create(printableFor(book, file_url));
          built.push(book.title);
        } catch (error: any) {
          console.log(`[generateBookPacks] failed for ${book.id}: ${error?.message}`);
          failed.push({ title: book.title, reason: String(error?.message || "error") });
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(WORKERS, queue.length) }, worker));

    return Response.json({
      built: built.length,
      failed: failed.slice(0, 10),
      remaining: Math.max(0, candidates.length - built.length),
      totalBooks: books.length,
    });
  } catch (error) {
    return internalError(error, "generateBookPacks");
  }
}