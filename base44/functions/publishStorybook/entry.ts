import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { PDFDocument } from 'npm:pdf-lib@1.17.1';
import { internalError } from '../../shared/internalError.ts';
import { driveList } from '../../shared/driveCovers.ts';
import { findIntakeRoot } from '../../shared/driveIntake.ts';
import { folderNameMatchesNumber, normalizeFolderNumber, slugify, tidyTitle } from '../../shared/bookFolderNames.ts';
import { pickCover, pickPdf } from '../../shared/driveBookFiles.ts';

// Registers ONE storybook from its own folder in "Books Upload Ready", the way
// the live storybooks are built: a Book record whose full PDF is stored privately
// (mp/private/...), plus its linked "Complete Book" Printable.
//
// Two modes:
//   default      — create or update the book (cover + Complete PDF + catalog).
//   privatePdf   — repair only: re-store the Complete PDF privately and point the
//                  record at it. No other field, price or text is touched. Used
//                  for a book whose PDF still sits in the old r2private:// bucket.
//
// Rules this follows:
//  - The price already on a book is never changed. A new book gets $4.99 up to
//    10 pages, $6.99 beyond; at 100 pages or more it is left without a price and
//    reported, so nobody guesses a novel's price.
//  - The full PDF is stored privately, never as a public URL.
//  - The read-along door is /read/{slug}, never a coloring canvas.
//  - Nothing is invented: a folder with no front cover or no Complete PDF is
//    reported and skipped.
//
// Body: { folderNumber: "801", bookType?, category?, title?, slug?, mode? }
// Admin only. Idempotent: a second run updates the same record.

const PRICE_SHORT = 4.99;
const PRICE_STANDARD = 6.99;
const SHORT_BOOK_PAGES = 10;
const GUESS_LIMIT_PAGES = 100;

// A named file in the folder or in one of its numbered subfolders.
function findNamed(files: any[], pattern: RegExp) {
  return files.find((f: any) => pattern.test(String(f.name))) || null;
}

async function nextCatalogNumber(base44: any) {
  const rows = (await base44.asServiceRole.entities.Book.filter(
    { catalogNumber: { $regex: '^ST-' } },
    { sort: '-catalogNumber', limit: 1 }
  )).items || [];
  const current = Number(String(rows[0]?.catalogNumber || '').replace(/\D/g, '')) || 0;
  return `ST-${String(current + 1).padStart(4, '0')}`;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return Response.json({ error: 'admin only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const number = normalizeFolderNumber(body.folderNumber);
    if (!number) return Response.json({ error: 'folderNumber is required' }, { status: 400 });
    const privateOnly = body.mode === 'privatePdf';

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    const root = await findIntakeRoot(auth);
    if (!root) return Response.json({ error: 'Intake folder not found' }, { status: 404 });
    const rootKids = await driveList(
      `'${root.id}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
      'files(id,name)',
      auth
    );
    const folder = rootKids.find((f: any) => folderNameMatchesNumber(f.name, number));
    if (!folder) return Response.json({ error: `Drive folder ${number}_ not found` }, { status: 404 });

    // A folder that was reworked keeps its current files in Version-2.
    const top = await driveList(`'${folder.id}' in parents and trashed=false`, 'files(id,name,mimeType,size)', auth);
    const v2 = top.find((k: any) => /^version-2$/i.test(String(k.name)) && k.mimeType.includes('folder'));
    const base = v2
      ? await driveList(`'${v2.id}' in parents and trashed=false`, 'files(id,name,mimeType,size)', auth)
      : top;

    const existing = (await base44.asServiceRole.entities.Book.filter({ folderNumber: number }, { limit: 5 }))
      .items?.[0] || null;

    const pdfFile = pickPdf(base);
    if (!pdfFile) return Response.json({ folder: folder.name, skipped: 'no Complete-Book PDF' });

    // The Complete PDF, stored privately. Read once, then handed to private storage.
    const pdfRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(pdfFile.id)}?alt=media`,
      { headers: auth, signal: AbortSignal.timeout(240000) }
    );
    if (!pdfRes.ok) return Response.json({ error: `PDF download failed (${pdfRes.status})` }, { status: 502 });
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());

    let pageCount = Number(existing?.pageCount) || 0;
    if (!privateOnly) {
      try {
        pageCount = (await PDFDocument.load(pdfBytes, { ignoreEncryption: true })).getPageCount();
      } catch {
        return Response.json({ error: 'The Drive file is not a readable PDF' }, { status: 422 });
      }
    }

    const pdfUpload = await base44.asServiceRole.integrations.Core.UploadPrivateFile({
      file: new File([pdfBytes], `${number}-${slugify(folder.name)}.pdf`, { type: 'application/pdf' }),
    });
    if (!pdfUpload?.file_uri) return Response.json({ error: 'PDF upload returned no uri' }, { status: 502 });
    const fileUri = pdfUpload.file_uri;

    // ── Repair only: point the record (and its Complete Book file) at the private
    //    copy, then stop. No price, title, text or publication state is touched.
    if (privateOnly) {
      if (!existing) return Response.json({ error: `No book record for folder ${number}` }, { status: 404 });
      await base44.asServiceRole.entities.Book.update(existing.id, {
        privateFiles: { ...(existing.privateFiles || {}), completePdf: fileUri },
        hasCompletePdf: true,
        completePdfUrl: '',
      });
      const rows = (await base44.asServiceRole.entities.Printable.filter(
        { related_book: existing.id, category: 'Complete Books' },
        { limit: 5 }
      )).items || [];
      for (const row of rows) {
        await base44.asServiceRole.entities.Printable.update(row.id, {
          privateFileRef: fileUri,
          downloadUrl: '',
          lockedDownloadUrl: '',
        });
      }
      console.log('publishStorybook privatePdf', number, existing.title, +(pdfBytes.length / 1048576).toFixed(1));
      return Response.json({
        ok: true,
        mode: 'privatePdf',
        folder: folder.name,
        bookId: existing.id,
        title: existing.title,
        pdfFrom: pdfFile.name,
        pdfMb: +(pdfBytes.length / 1048576).toFixed(1),
        privateRef: fileUri.slice(0, 24),
        printablesUpdated: rows.length,
      });
    }

    // ── Full register. The cover artwork sits in 01_Cover (04_Images as a fallback).
    const folderDirs = (k: any) => k.mimeType.includes('folder');
    const coverDir = base.find((k: any) => folderDirs(k) && /^01_cover$/i.test(String(k.name)));
    const imageDir = base.find((k: any) => folderDirs(k) && /^(04_images|images|low-res)$/i.test(String(k.name)));
    const readDir = async (dir: any) =>
      dir ? await driveList(`'${dir.id}' in parents and trashed=false`, 'files(id,name,mimeType,size)', auth) : [];
    // The cover folder wins; the images folder is only a fallback.
    const coverFile =
      pickCover(await readDir(coverDir)) || pickCover([...base, ...(await readDir(imageDir))]);
    if (!coverFile) return Response.json({ folder: folder.name, skipped: 'no front cover image' });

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

    const title = existing?.title || body.title || tidyTitle(folder.name);
    const slug = existing?.slug || body.slug || slugify(title);
    const bookType = body.bookType || existing?.bookType || 'Storybook';
    const category = body.category || existing?.category || 'Picture Book';

    // A price already on the record is kept. A new one follows the page rule; a
    // book of 100 pages or more is left without a price for a human to set.
    const keptPrice = Number(existing?.price) > 0 ? Number(existing.price) : 0;
    const needsPrice = !keptPrice;
    const tooLongToGuess = pageCount >= GUESS_LIMIT_PAGES;
    const price = keptPrice || (tooLongToGuess ? 0 : pageCount <= SHORT_BOOK_PAGES ? PRICE_SHORT : PRICE_STANDARD);

    // What actually exists on Drive, listed as real relative paths.
    const audioDir = base.find((k: any) => /^03_audio$/i.test(String(k.name)) && k.mimeType.includes('folder'));
    const audioFiles = audioDir
      ? await driveList(`'${audioDir.id}' in parents and trashed=false`, 'files(id,name)', auth)
      : [];
    const readForMe = findNamed([...base, ...audioFiles], /read-for-me\.html$/i);
    const readToMyself = findNamed(base, /read-to-myself.*\.html$/i);
    const guide = findNamed(base, /parents-and-teachers-guide\.pdf$/i);

    const prefix = v2 ? 'Version-2/' : '';
    const sourceFiles = [
      `Cover: ${prefix}${coverFile.name}`,
      `Complete Book: ${prefix}${pdfFile.name}`,
    ];
    if (readForMe) sourceFiles.push(`Read for Me: ${prefix}${audioDir ? '03_Audio/' : ''}${readForMe.name}`);
    if (readToMyself) sourceFiles.push(`Read to Myself: ${prefix}${readToMyself.name}`);
    if (guide) sourceFiles.push(`Guide: ${prefix}${guide.name}`);

    const catalogNumber = existing?.catalogNumber || (await nextCatalogNumber(base44));

    const fields: any = {
      title,
      slug,
      folderNumber: number,
      sourceFolder: folder.name,
      bookType,
      category,
      pageCount,
      isFree: false,
      isPublished: price > 0,
      status: price > 0 ? 'published' : 'draft',
      language: existing?.language || 'en',
      author: existing?.author || 'Rao Marupudi',
      coverImageUrl: coverUpload.file_url,
      completePdfUrl: '',
      hasCompletePdf: true,
      hasReadForMe: Boolean(readForMe),
      hasReadToMyself: Boolean(readToMyself),
      readAlongEnabled: true,
      privateFiles: { ...(existing?.privateFiles || {}), completePdf: fileUri },
      sourceFiles,
      catalogNumber,
      catalogCategory: 'Stories',
      publicationDate: existing?.publicationDate || new Date().toISOString().slice(0, 10),
    };
    if (price > 0) fields.price = price;

    let bookId = existing?.id || '';
    if (bookId) await base44.asServiceRole.entities.Book.update(bookId, fields);
    else bookId = (await base44.asServiceRole.entities.Book.create(fields)).id;

    const printableFields: any = {
      title: `${title} - Complete Book`,
      category: 'Complete Books',
      language: 'English',
      related_book: bookId,
      privateFileRef: fileUri,
      imageUrl: coverUpload.file_url,
      sortOrder: -1,
      isPublished: price > 0,
      status: price > 0 ? 'published' : 'draft',
      show_on_printables_shelf: false,
    };
    const printableRows = (await base44.asServiceRole.entities.Printable.filter(
      { related_book: bookId, category: 'Complete Books' },
      { limit: 5 }
    )).items || [];
    let printableId = printableRows[0]?.id || '';
    if (printableId) await base44.asServiceRole.entities.Printable.update(printableId, printableFields);
    else printableId = (await base44.asServiceRole.entities.Printable.create(printableFields)).id;

    const saved = await base44.asServiceRole.entities.Book.get(bookId);
    console.log('publishStorybook', number, title, { pageCount, price, bookType, pdfMb: +(pdfBytes.length / 1048576).toFixed(1) });

    return Response.json({
      ok: true,
      folder: folder.name,
      usedVersion2: Boolean(v2),
      bookId,
      title,
      slug,
      bookType,
      category,
      pageCount,
      price,
      priceFlag: tooLongToGuess && needsPrice ? `${pageCount} pages — no price set, a human must choose it` : null,
      catalogNumber,
      created: !existing,
      coverFrom: coverFile.name,
      coverUrl: saved.coverImageUrl,
      pdfFrom: pdfFile.name,
      pdfMb: +(pdfBytes.length / 1048576).toFixed(1),
      printableId,
      readForMe: Boolean(readForMe),
      readToMyself: Boolean(readToMyself),
      guide: Boolean(guide),
      readDoor: `/read/${slug}`,
      isPublished: saved.isPublished,
      status: saved.status,
    });
  } catch (error) {
    return internalError(error, 'publishStorybook');
  }
}