// Shared reader-content fetcher. Returns the protected page payload (page text,
// illustrations, narration, timings) plus a short-lived signed PDF URL for
// PDF-imported books. Used by getBookReaderContent (entitled readers) and
// getReadyBookContent (Ready-to-Publish preview). Runs as the service role:
// BookPage is admin-only at the data layer, so it cannot be listed by guests.

export async function fetchReaderContent(base44, book) {
  let pages = [];
  try {
    pages = await base44.asServiceRole.entities.BookPage.filter({ bookId: book.id, isPublished: true });
    pages.sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
  } catch {
    /* no pages yet */
  }
  // A book may ship a self-contained HTML reader split across chunk records
  // (pageNumber 0, -1, -2, ... with readerHtml). Concatenate in order
  // 0, -1, -2, ... (descending pageNumber) so chunk 0 leads; single-chunk
  // books are identical to before. Falls back to page-by-page otherwise.
  const chunkPages = pages
    .filter((p) => p.readerHtml && (p.pageNumber || 0) <= 0)
    .sort((a, b) => (b.pageNumber || 0) - (a.pageNumber || 0));
  const readerHtml = chunkPages.length ? chunkPages.map((p) => p.readerHtml).join('') : null;
  // For PDF-imported books, mint a short-lived signed URL for the private
  // source PDF so the reader can render page images client-side. Only minted
  // after access is confirmed; the raw sourcePdfUrl is never returned.
  let pdfSignedUrl = null;
  if (book.sourcePdfUrl) {
    try {
      const signed = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
        file_uri: book.sourcePdfUrl,
        expires_in: 3600,
      });
      pdfSignedUrl = signed?.signed_url || null;
    } catch {
      pdfSignedUrl = null;
    }
  }
  return {
    readerHtml,
    pdfSignedUrl,
    book: {
      id: book.id,
      title: book.title,
      author: book.author,
      category: book.category,
      coverImageUrl: book.coverImageUrl,
      pageCount: book.pageCount,
    },
    pages: pages.map((p) => ({
      id: p.id,
      pageNumber: p.pageNumber,
      pageText: p.pageText,
      illustrationUrl: p.illustrationUrl,
      narrationUrl: p.narrationUrl,
      sentenceTimings: p.sentenceTimings,
      wordTimings: p.wordTimings,
    })),
  };
}