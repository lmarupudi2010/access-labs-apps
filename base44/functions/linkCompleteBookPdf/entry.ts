import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { PDFDocument } from 'npm:pdf-lib@1.17.1';

// Admin-only, one book per call: copy a complete book PDF from the owner's
// Google Drive, store it publicly, and make it the book's Complete Books
// printable. Other printables (Parents and Teachers Guide) are left untouched.
const CATEGORY = 'Complete Books';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const bookId = String(body.bookId || '').trim();
    const driveFileId = String(body.driveFileId || '').trim();
    const fileName = String(body.fileName || '').trim() || `${bookId}.pdf`;
    const expectedPages = Number(body.pageCount || 0);
    if (!bookId || !driveFileId) {
      return Response.json({ error: 'bookId and driveFileId are required' }, { status: 400 });
    }

    const book = await base44.asServiceRole.entities.Book.get(bookId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });

    // 1. The file, straight from Drive.
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const driveRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media`,
      { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(240000) }
    );
    if (!driveRes.ok) {
      const detail = await driveRes.text().catch(() => '');
      console.error('linkCompleteBookPdf drive failed', { driveFileId, status: driveRes.status, detail: detail.slice(0, 200) });
      return Response.json(
        { error: `Drive download failed (${driveRes.status})`, detail: detail.slice(0, 200) },
        { status: 502 }
      );
    }
    const bytes = new Uint8Array(await driveRes.arrayBuffer());

    // 2. Readable PDF, and the page count the caller expects.
    let pageCount = 0;
    try {
      const parsed = await PDFDocument.load(bytes, { ignoreEncryption: true });
      pageCount = parsed.getPageCount();
    } catch {
      return Response.json({ error: 'The Drive file is not a readable PDF' }, { status: 422 });
    }
    if (expectedPages && pageCount !== expectedPages) {
      return Response.json(
        { error: `PDF has ${pageCount} pages, expected ${expectedPages}` },
        { status: 422 }
      );
    }

    // 3. Stored publicly, so the book page and the canvas can fetch it.
    const { file_url } = await base44.asServiceRole.integrations.Core.UploadPublicFile({
      file: new File([bytes], fileName, { type: 'application/pdf' }),
    });
    if (!file_url) return Response.json({ error: 'Upload returned no file URL' }, { status: 502 });

    // 4. The book's coloring PDF: one Complete Books printable, updated in place
    //    when the book already has one.
    const fields = {
      title: `${book.title} - Complete Book`,
      category: CATEGORY,
      language: 'English',
      related_book: bookId,
      downloadUrl: file_url,
      sortOrder: -1,
      isPublished: true,
      status: 'published',
      show_on_printables_shelf: false,
    };
    const found = await base44.asServiceRole.entities.Printable.filter(
      { related_book: bookId, category: CATEGORY },
      '-created_date',
      5
    );
    const list = Array.isArray(found) ? found : found?.items || [];
    const current = list[0];
    let printableId = current?.id || '';
    let created = false;
    if (current) {
      await base44.asServiceRole.entities.Printable.update(current.id, fields);
    } else {
      const made = await base44.asServiceRole.entities.Printable.create(fields);
      printableId = made.id;
      created = true;
    }

    // 5. The book's own page count.
    await base44.asServiceRole.entities.Book.update(bookId, { pageCount });

    console.log('linkCompleteBookPdf done', { bookId, printableId, created, pageCount, bytes: bytes.length });
    return Response.json({
      ok: true,
      bookId,
      title: book.title,
      printableId,
      created,
      downloadUrl: file_url,
      pageCount,
      bytes: bytes.length,
    });
  } catch (error) {
    console.error('linkCompleteBookPdf failed', error?.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}