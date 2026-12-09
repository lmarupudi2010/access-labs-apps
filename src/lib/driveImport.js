import { base44 } from "@/api/base44Client";
import { extractPdfPages } from "@/lib/pdfExtract";
import { renderCoverPdfFirstPage } from "@/lib/driveCover";
import { newBookPriceFields } from "@/lib/newBookPrice";

// Client-side Drive import. The backend proxies Drive file bytes to us
// (driveFetchFile); we then run the SAME pipeline as the manual upload flow —
// private storage + pdf.js extraction (with automatic folio-stripping) +
// BookPage records + PdfImportJob — so the review screen flow is reused.

async function fetchDriveFile(fileId, fallbackName) {
  const res = await base44.functions.fetch("driveFetchFile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileId }),
  });
  if (!res.ok) {
    let msg = `Download failed (${res.status})`;
    try {
      const j = await res.json();
      if (j.error) msg = j.error;
    } catch {}
    throw new Error(msg);
  }
  const blob = await res.blob();
  return new File([blob], fallbackName || "drive.pdf", { type: "application/pdf" });
}

export async function importDriveBook({ group, bookId, createNew, reimport, onProgress }) {
  if (!group.interior) throw new Error("No interior PDF in this Drive folder.");

  // 1. Interior PDF → private storage (archival source, never rendered to readers).
  const interiorFile = await fetchDriveFile(group.interior.id, group.interior.name);
  const upInt = await base44.integrations.Core.UploadPrivateFile({ file: interiorFile });
  const interiorUri = upInt.file_uri;

  // 2. Cover PDF → private storage + first-page render → public cover image.
  let coverUri = "";
  let coverUrl = "";
  if (group.cover) {
    try {
      const coverFile = await fetchDriveFile(group.cover.id, group.cover.name);
      const upCover = await base44.integrations.Core.UploadPrivateFile({ file: coverFile });
      coverUri = upCover.file_uri;
      const png = await renderCoverPdfFirstPage(coverFile);
      const upImg = await base44.integrations.Core.UploadPublicFile({ file: png });
      coverUrl = upImg.file_url;
    } catch {
      // Cover is optional; continue without a rendered cover image.
    }
  }

  // 3. Resolve the target Book (existing or new). An existing book keeps its price.
  let book;
  const createdNow = createNew || !bookId;
  if (createdNow) {
    book = await base44.entities.Book.create({
      title: group.title,
      author: "Rao Marupudi",
      language: "en",
      sourcePdfUrl: interiorUri,
      sourceCoverPdfUrl: coverUri,
      coverImageUrl: coverUrl,
      importStatus: "processing",
      isPublished: false,
      readAlongEnabled: true,
    });
  } else {
    book = await base44.entities.Book.get(bookId);
    if (reimport) {
      const old = await base44.entities.BookPage.filter({ bookId });
      if (old && old.length) {
        for (const p of old) {
          try {
            await base44.entities.BookPage.delete(p.id);
          } catch {}
        }
      }
    }
    const patch = {
      sourcePdfUrl: interiorUri,
      sourceCoverPdfUrl: coverUri,
      importStatus: "processing",
    };
    if (coverUrl) patch.coverImageUrl = coverUrl;
    await base44.entities.Book.update(bookId, patch);
    book = { id: bookId };
  }

  // 4. PdfImportJob (processing).
  const job = await base44.entities.PdfImportJob.create({
    bookId: book.id,
    fileName: group.interior.name,
    pdfUrl: interiorUri,
    status: "processing",
    startedAt: new Date().toISOString(),
  });

  // 5. Extract text layer with folio-stripping (shared pipeline).
  const { total, pages } = await extractPdfPages(interiorFile, (c, t) =>
    onProgress && onProgress(c, t)
  );
  const records = pages.map((p) => ({
    bookId: book.id,
    pageNumber: p.pageNumber,
    pageText: p.pageText,
    extractedFromPdf: true,
    isPublished: false,
  }));
  if (records.length) await base44.entities.BookPage.bulkCreate(records);

  // 6. Finalize → review (admin trims front matter, then publishes).
  await base44.entities.Book.update(book.id, {
    pageCount: total,
    importStatus: "review",
    ...(createdNow ? newBookPriceFields(total, false) || {} : {}),
  });
  await base44.entities.PdfImportJob.update(job.id, {
    totalPagesDetected: total,
    pagesImported: records.length,
    status: "completed",
    finishedAt: new Date().toISOString(),
  });

  return { bookId: book.id, total };
}