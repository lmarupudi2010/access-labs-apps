import { base44 } from "@/api/base44Client";
import { extractPdfPages } from "@/lib/pdfExtract";
import { newBookPriceFields } from "@/lib/newBookPrice";

// A file name becomes the working title: the extension goes, separators become
// spaces, and each word is capitalised. The admin edits it before the batch
// starts, so this only needs to be a sensible starting point.
export function titleFromFileName(name = "") {
  return String(name)
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// One local PDF through the same pipeline the single PDF importer uses: the PDF
// is stored privately, the book is created unpublished, the job is recorded, the
// text layer is extracted in the browser, one BookPage is written per page, and
// the book is left in review. Returns { bookId, total } or { error }.
export async function intakePdfFile(file, meta, onStage = () => {}) {
  let book = null;
  let job = null;
  try {
    onStage("uploading");
    const upPdf = await base44.integrations.Core.UploadPrivateFile({ file });

    const isFree = meta.subscriptionEligible === false && !(Number(meta.price) > 0);
    book = await base44.entities.Book.create({
      title: String(meta.title || "").trim(),
      author: meta.author || "Rao Marupudi",
      language: meta.language || "en",
      ageRange: meta.ageRange || undefined,
      subscriptionEligible: meta.subscriptionEligible !== false,
      price: Number(meta.price) || 0,
      isFree,
      sourcePdfUrl: upPdf.file_uri,
      importStatus: "queued",
      isPublished: false,
      readAlongEnabled: true,
    });

    job = await base44.entities.PdfImportJob.create({
      bookId: book.id,
      fileName: file.name,
      pdfUrl: upPdf.file_uri,
      status: "processing",
      startedAt: new Date().toISOString(),
    });
    await base44.entities.Book.update(book.id, { importStatus: "processing" });

    onStage("extracting");
    const { total, pages } = await extractPdfPages(file);
    const records = pages.map((p) => ({
      bookId: book.id,
      pageNumber: p.pageNumber,
      pageText: p.pageText,
      extractedFromPdf: true,
      isPublished: false,
    }));
    if (records.length) await base44.entities.BookPage.bulkCreate(records);

    await base44.entities.Book.update(book.id, {
      pageCount: total,
      importStatus: "review",
      ...(newBookPriceFields(total, isFree) || {}),
    });
    await base44.entities.PdfImportJob.update(job.id, {
      totalPagesDetected: total,
      pagesImported: records.length,
      status: "completed",
      finishedAt: new Date().toISOString(),
    });

    return { bookId: book.id, total };
  } catch (err) {
    const message = err?.message || "Import failed.";
    if (book) {
      try {
        await base44.entities.Book.update(book.id, { importStatus: "failed" });
      } catch {}
    }
    if (job) {
      try {
        await base44.entities.PdfImportJob.update(job.id, {
          status: "failed",
          errorMessage: message,
          finishedAt: new Date().toISOString(),
        });
      } catch {}
    }
    return { error: message };
  }
}

// Publishing an imported book puts its pages and the book itself live, the same
// way the PDF review screen's Approve and publish does.
export async function publishIntakenBook(bookId) {
  await base44.entities.BookPage.updateMany({ bookId }, { $set: { isPublished: true } });
  await base44.entities.Book.update(bookId, { importStatus: "ready", isPublished: true });
}