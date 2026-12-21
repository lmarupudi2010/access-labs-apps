import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { PDFDocument } from 'npm:pdf-lib@1.17.1';
import { internalError } from '../../shared/internalError.ts';
import { driveList } from '../../shared/driveCovers.ts';
import { norm } from '../../shared/driveIntake.ts';
import { slugify, tidyTitle } from '../../shared/bookFolderNames.ts';

// Publishes ONE coloring book from its own Drive folder, the way the live
// coloring books are built: a Book record, its DigitalProduct (the store's
// download) and its linked "Complete Book" Printable (what the on-screen
// coloring canvas and the book page read).
//
// The folder supplies everything: {n}_{Title} under "Coloring books", its
// {n}_Front-Cover image and its Complete PDF. Nothing is invented — a folder
// without a front cover or without a complete PDF is reported and skipped.
//
// Rules this follows:
//  - The price already on a book is never changed. Only a book with no price is
//    given one, by the page rule: $4.99 up to 10 pages, $6.99 beyond.
//  - A coloring book of 3 pages or fewer is free; every longer one is paid.
//  - The full PDF is stored privately (mp/private/...), never as a public URL,
//    and is signed by the server for a buyer, a plan or an admin.
//  - The QR target is the coloring canvas (/color/{slug}/1), never a reader.
//
// Body: { folderNumber: "570" }. Admin only. Idempotent: a second run updates
// the same records instead of creating duplicates.

const ROOT_NAMES = ['coloring-books', 'coloringbooks', 'coloring'];
const FOLDER = /^(\d{3})_/;
const FRONT_COVER = /_front-cover\.(png|jpe?g)$/i;
const FREE_MAX_PAGES = 3;
const SITE = 'https://accesslabsapps.com';

// The finished book, never a cover, a guide, a preview or a Canva working file
// while a print-ready one exists.
function pickPdf(files: any[]) {
  const pdfs = files.filter((f: any) => /\.pdf$/i.test(String(f.name)));
  const skip = (f: any) => /cover|guide|preview|thumbnail|qr|spread|wrap/i.test(String(f.name));
  const clean = pdfs.filter((f: any) => !skip(f));
  return (
    clean.find((f: any) => /_complete\.pdf$/i.test(f.name)) ||
    clean.find((f: any) => /_complete-book\.pdf$/i.test(f.name)) ||
    clean.find((f: any) => /complete.*\.pdf$/i.test(f.name) && !/canva/i.test(f.name)) ||
    clean.find((f: any) => /complete.*\.pdf$/i.test(f.name)) ||
    clean.find((f: any) => /_interior\.pdf$/i.test(f.name) && !/canva/i.test(f.name)) ||
    clean.find((f: any) => /_interior\.pdf$/i.test(f.name)) ||
    null
  );
}

function pickCover(files: any[]) {
  const named = files.filter((f: any) => FRONT_COVER.test(String(f.name)));
  const png = named.find((f: any) => /\.png$/i.test(f.name));
  return png || named[0] || null;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return Response.json({ error: 'admin only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const number = String(body.folderNumber || '').trim().padStart(3, '0');
    if (!/^\d{3}$/.test(number)) return Response.json({ error: 'folderNumber is required' }, { status: 400 });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    const folders = await driveList(
      "mimeType='application/vnd.google-apps.folder' and trashed=false",
      'files(id,name,parents)',
      auth
    );
    const root = folders.find((f: any) => ROOT_NAMES.includes(norm(f.name)));
    if (!root) return Response.json({ error: 'Drive folder "Coloring books" not found' }, { status: 404 });
    const folder = folders.find(
      (f: any) => (f.parents || [])[0] === root.id && String(f.name).startsWith(`${number}_`)
    );
    if (!folder) return Response.json({ error: `Drive folder ${number}_ not found` }, { status: 404 });

    const files = await driveList(
      `'${folder.id}' in parents and trashed=false`,
      'files(id,name,mimeType,size)',
      auth
    );
    const coverFile = pickCover(files);
    const pdfFile = pickPdf(files);
    if (!coverFile || !pdfFile) {
      return Response.json({
        folder: folder.name,
        skipped: !coverFile ? 'no front cover image' : 'no complete PDF',
      });
    }

    // 1. The cover, public (it is the card artwork).
    const coverRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(coverFile.id)}?alt=media`,
      { headers: auth, signal: AbortSignal.timeout(60000) }
    );
    if (!coverRes.ok) return Response.json({ error: `cover download failed (${coverRes.status})` }, { status: 502 });
    const coverType = /\.png$/i.test(coverFile.name) ? 'image/png' : 'image/jpeg';
    const coverUpload = await base44.asServiceRole.integrations.Core.UploadPublicFile({
      file: new File([await coverRes.arrayBuffer()], `cover-${number}.${coverType === 'image/png' ? 'png' : 'jpg'}`, {
        type: coverType,
      }),
    });
    if (!coverUpload?.file_url) return Response.json({ error: 'cover upload returned no url' }, { status: 502 });

    // 2. The complete PDF: read once for its page count, then stored privately.
    const pdfRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(pdfFile.id)}?alt=media`,
      { headers: auth, signal: AbortSignal.timeout(180000) }
    );
    if (!pdfRes.ok) return Response.json({ error: `PDF download failed (${pdfRes.status})` }, { status: 502 });
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
    let pageCount = 0;
    try {
      pageCount = (await PDFDocument.load(pdfBytes, { ignoreEncryption: true })).getPageCount();
    } catch {
      return Response.json({ error: 'The Drive file is not a readable PDF' }, { status: 422 });
    }
    const pdfUpload = await base44.asServiceRole.integrations.Core.UploadPrivateFile({
      file: new File([pdfBytes], `${number}-${slugify(folder.name)}.pdf`, { type: 'application/pdf' }),
    });
    if (!pdfUpload?.file_uri) return Response.json({ error: 'PDF upload returned no uri' }, { status: 502 });
    const fileUri = pdfUpload.file_uri;

    // 3. The Book. An existing price is kept as it is.
    const existing = (await base44.asServiceRole.entities.Book.filter({ folderNumber: number }, { limit: 5 }))
      .items?.[0] || null;
    const title = existing?.title || tidyTitle(folder.name);
    const slug = existing?.slug || slugify(title);
    const price = Number(existing?.price) > 0 ? Number(existing.price) : pageCount <= 10 ? 4.99 : 6.99;
    const isFree = pageCount <= FREE_MAX_PAGES;

    const fields: any = {
      title,
      slug,
      folderNumber: number,
      sourceFolder: folder.name,
      bookType: 'Coloring Book',
      category: 'Coloring Book',
      pageCount,
      price,
      isFree,
      isPublished: true,
      status: 'published',
      language: existing?.language || 'en',
      author: existing?.author || 'Rao Marupudi',
      coverImageUrl: coverUpload.file_url,
      hasCompletePdf: true,
      privateFiles: { ...(existing?.privateFiles || {}), completePdf: fileUri },
      coloring_qr_url: `${SITE}/color/${slug}/1`,
      publicationDate: existing?.publicationDate || new Date().toISOString().slice(0, 10),
    };
    if (!existing) {
      fields.themes = 'Coloring Book';
      fields.theme_tags = ['Coloring'];
    }

    let bookId = existing?.id || '';
    if (bookId) await base44.asServiceRole.entities.Book.update(bookId, fields);
    else bookId = (await base44.asServiceRole.entities.Book.create(fields)).id;

    // 4. The store's download: one DigitalProduct per title, matched by title.
    const productFields: any = {
      title,
      category: 'Coloring Book',
      price_usd: price,
      isFree,
      isPublished: true,
      status: isFree ? 'free' : 'on_sale',
      file_uri: fileUri,
      imageUrl: coverUpload.file_url,
      page_count: pageCount,
      file_format: 'PDF, US Letter',
      age_range: existing?.ageRange || undefined,
    };
    const productRows = (await base44.asServiceRole.entities.DigitalProduct.filter({ title }, { limit: 5 })).items || [];
    let productId = productRows[0]?.id || '';
    if (productId) await base44.asServiceRole.entities.DigitalProduct.update(productId, productFields);
    else productId = (await base44.asServiceRole.entities.DigitalProduct.create(productFields)).id;

    // 5. The linked Complete Book file: the coloring canvas and the book page
    //    read this, and the server signs it only for a buyer, a plan or an admin.
    const printableFields: any = {
      title: `${title} - Complete Book`,
      category: 'Complete Books',
      language: 'English',
      related_book: bookId,
      privateFileRef: fileUri,
      imageUrl: coverUpload.file_url,
      sortOrder: -1,
      isPublished: true,
      status: 'published',
      show_on_printables_shelf: false,
    };
    const printableRows =
      (await base44.asServiceRole.entities.Printable.filter(
        { related_book: bookId, category: 'Complete Books' },
        { limit: 5 }
      )).items || [];
    let printableId = printableRows[0]?.id || '';
    if (printableId) await base44.asServiceRole.entities.Printable.update(printableId, printableFields);
    else printableId = (await base44.asServiceRole.entities.Printable.create(printableFields)).id;

    const saved = await base44.asServiceRole.entities.Book.get(bookId);
    console.log('publishColoringBook', number, title, { pageCount, price, isFree, pdfMb: +(pdfBytes.length / 1048576).toFixed(1) });

    return Response.json({
      ok: true,
      folder: folder.name,
      bookId,
      title,
      slug,
      pageCount,
      price,
      isFree,
      created: !existing,
      coverFrom: coverFile.name,
      coverUrl: saved.coverImageUrl,
      pdfFrom: pdfFile.name,
      pdfMb: +(pdfBytes.length / 1048576).toFixed(1),
      productId,
      printableId,
      qr: saved.coloring_qr_url,
      isPublished: saved.isPublished,
      status: saved.status,
    });
  } catch (error) {
    return internalError(error, 'publishColoringBook');
  }
}