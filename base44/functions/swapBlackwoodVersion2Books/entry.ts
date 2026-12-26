import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from 'npm:@aws-sdk/client-s3@3.700.0';
import {
  assetKey,
  r2Client,
  r2Config,
  uploadPublicAsset,
  R2_PRIVATE_PREFIX,
} from '../../shared/r2Storage.ts';
import { internalError } from '../../shared/internalError.ts';
import { parseReadForMeHtml } from '../../shared/readForMeHtml.ts';
import { pagesFromReaderHtml, textOf } from '../../shared/readerHtmlPages.ts';
import { computeMetrics } from '../../shared/readingLevel.ts';
import {
  BLACKWOOD_PRICE_USD,
  archivedDuplicateDescription,
  archivedDuplicateSlug,
  blackwoodBook,
  findDriveFolder,
  findNamedSubfolder,
  isLiveBlackwoodBook,
  missingSwapFiles,
  pickBlackwoodVersion2Files,
  readVersion2PageCount,
  storefrontPriceFields,
  writesStorefrontDigitalPrice,
} from '../../shared/blackwoodVersion2Books.js';

// Admin-only Version-2 reader swap for books 801–808. One book per call.
// Book 800 is refused. The live card keeps its id, slug, catalog number and
// purchase links. If the swap cannot finish, the best current Version-2 state
// is published at $19.99 and the missing pieces are reported.
// Books 802–808 also set price_digital_usd, which the book page and the
// displayed checkout price read. priceOnly writes those price fields alone.
//
// Drive source: Books Upload Ready / <Version-2 or 805 full-length folder>
// Live readers follow readAlongUrl, readToMyselfUrl and BookPage rows.

const PART_BYTES = 32 * 1024 * 1024;
const TIME_BUDGET_MS = 200 * 1000;
const PAGE_BATCH = 80;
const MAX_PUBLIC_BYTES = 16 * 1024 * 1024;

async function driveList(auth: any, q: string, fields = 'files(id,name,mimeType,size,parents)') {
  const items: any[] = [];
  let pageToken: string | null = null;
  do {
    const params = new URLSearchParams({
      q,
      fields: `${fields},nextPageToken`,
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
      headers: auth,
      signal: AbortSignal.timeout(40000),
    });
    if (!res.ok) throw new Error(`Drive list failed (${res.status})`);
    const json = await res.json();
    items.push(...(json.files || []));
    pageToken = json.nextPageToken || null;
  } while (pageToken);
  return items;
}

async function driveBytes(auth: any, fileId: string) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: auth,
    signal: AbortSignal.timeout(180000),
  });
  if (!res.ok) throw new Error(`Drive download failed (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

async function driveText(auth: any, fileId: string) {
  const bytes = await driveBytes(auth, fileId);
  return new TextDecoder().decode(bytes);
}

async function hostPublic(auth: any, file: any, keyPrefix: string) {
  const bytes = await driveBytes(auth, file.id);
  if (bytes.length > MAX_PUBLIC_BYTES) throw new Error(`${file.name} is too large to host`);
  const type = /\.html?$/i.test(file.name)
    ? 'text/html; charset=utf-8'
    : /\.png$/i.test(file.name)
      ? 'image/png'
      : 'image/jpeg';
  const url = await uploadPublicAsset(assetKey(keyPrefix, file.name), bytes, type);
  return { url, bytes: bytes.length };
}

async function hostPrivate(auth: any, file: any, keyPrefix: string) {
  const cfg = r2Config();
  if (!cfg.bucket) throw new Error('Asset storage is not configured');
  const sizeRes = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?fields=size`, {
    headers: auth,
    signal: AbortSignal.timeout(30000),
  });
  if (!sizeRes.ok) throw new Error(`size lookup failed (${sizeRes.status})`);
  const size = Number((await sizeRes.json()).size || 0);
  if (!size) throw new Error(`${file.name} has no size`);

  const key = assetKey(keyPrefix, file.name);
  const s3 = r2Client();
  const created = await s3.send(
    new CreateMultipartUploadCommand({ Bucket: cfg.bucket, Key: key, ContentType: 'application/pdf' })
  );
  const uploadId = created.UploadId;
  try {
    const parts: any[] = [];
    let partNumber = 1;
    for (let start = 0; start < size; start += PART_BYTES) {
      const end = Math.min(start + PART_BYTES, size) - 1;
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`, {
        headers: { ...auth, Range: `bytes=${start}-${end}` },
        signal: AbortSignal.timeout(180000),
      });
      if (!res.ok) throw new Error(`Drive range ${start}-${end} failed (${res.status})`);
      const chunk = new Uint8Array(await res.arrayBuffer());
      const uploaded = await s3.send(
        new UploadPartCommand({
          Bucket: cfg.bucket,
          Key: key,
          UploadId: uploadId,
          PartNumber: partNumber,
          Body: chunk,
        })
      );
      parts.push({ ETag: uploaded.ETag, PartNumber: partNumber });
      partNumber += 1;
    }
    await s3.send(
      new CompleteMultipartUploadCommand({
        Bucket: cfg.bucket,
        Key: key,
        UploadId: uploadId,
        MultipartUpload: { Parts: parts },
      })
    );
    return { ref: `${R2_PRIVATE_PREFIX}${key}`, bytes: size };
  } catch (error: any) {
    await s3
      .send(new AbortMultipartUploadCommand({ Bucket: cfg.bucket, Key: key, UploadId: uploadId }))
      .catch(() => {});
    throw error;
  }
}

function pagesFromEdition(html: string, title: string) {
  const authored = pagesFromReaderHtml(html, title);
  if (authored && authored.length) {
    return authored
      .map((row: any, index: number) => ({
        pageNumber: index + 1,
        pageText: textOf(row),
      }))
      .filter((row) => row.pageText);
  }
  return parseReadForMeHtml(html, { title }).map((page) => ({
    pageNumber: page.pageNumber,
    pageText: page.pageText,
  }));
}

async function publishAtPrice(base44: any, spec: any, book: any, dryRun: boolean, publish = true) {
  const fields: any = storefrontPriceFields(spec.number, { publish });
  if (dryRun) {
    return {
      dryRun: true,
      previousPrice: Number(book.price),
      previousDigitalPrice: Number(book.price_digital_usd),
      price: BLACKWOOD_PRICE_USD,
      price_digital_usd: writesStorefrontDigitalPrice(spec.number)
        ? BLACKWOOD_PRICE_USD
        : book.price_digital_usd ?? null,
      previousPublished: book.isPublished === true,
    };
  }
  await base44.asServiceRole.entities.Book.update(spec.liveId, fields);
  return {
    previousPrice: Number(book.price),
    previousDigitalPrice: Number(book.price_digital_usd),
    price: BLACKWOOD_PRICE_USD,
    price_digital_usd: fields.price_digital_usd ?? book.price_digital_usd ?? null,
    published: publish ? true : book.isPublished === true,
  };
}

async function retireDuplicate(base44: any, duplicate: any, dryRun: boolean) {
  if (!duplicate?.id) return null;
  const row = await base44.asServiceRole.entities.Book.get(duplicate.id).catch(() => null);
  if (!row) return { id: duplicate.id, missing: true };
  if (String(row.folderNumber || '').trim() !== String(duplicate.folderNumber)) {
    return { id: duplicate.id, skipped: 'folder number mismatch' };
  }
  const fields = {
    isPublished: false,
    status: 'draft',
    slug: archivedDuplicateSlug(row.slug || duplicate.slug),
    description: archivedDuplicateDescription(row.description),
  };
  if (!dryRun) await base44.asServiceRole.entities.Book.update(duplicate.id, fields);
  return { id: duplicate.id, slug: fields.slug, unpublished: true, dryRun };
}

async function freeCollidingSlug(base44: any, colliding: any, dryRun: boolean) {
  if (!colliding?.id) return null;
  const row = await base44.asServiceRole.entities.Book.get(colliding.id).catch(() => null);
  if (!row) return { id: colliding.id, missing: true };
  if (String(row.folderNumber || '').trim() !== String(colliding.folderNumber)) {
    return { id: colliding.id, skipped: 'folder number mismatch' };
  }
  if (row.isPublished === true) {
    return { id: colliding.id, skipped: 'colliding record is published' };
  }
  const fields = {
    slug: archivedDuplicateSlug(row.slug || colliding.slug),
    isPublished: false,
    status: 'draft',
  };
  if (!dryRun) await base44.asServiceRole.entities.Book.update(colliding.id, fields);
  return { id: colliding.id, slug: fields.slug, dryRun };
}

export default async function (req: Request): Promise<Response> {
  const startedAt = Date.now();
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const number = String(body?.book ?? body?.folder ?? body?.number ?? '').trim();
    if (number === '800') {
      return Response.json({ error: 'Book 800 is out of scope' }, { status: 400 });
    }
    const spec = blackwoodBook(number);
    if (!spec) {
      return Response.json({ error: 'book must be one of 801 through 808' }, { status: 400 });
    }
    const dryRun = body?.dryRun === true;
    const priceOnly = body?.priceOnly === true;

    const book = await base44.asServiceRole.entities.Book.get(spec.liveId).catch(() => null);
    if (!isLiveBlackwoodBook(book, spec)) {
      return Response.json({ error: `Live record mismatch for book ${spec.number}; nothing was written` }, { status: 409 });
    }

    // Price-only writes the storefront fields and leaves readers, covers, and
    // Drive files alone. Books 800 and 801 are refused.
    if (priceOnly) {
      if (!writesStorefrontDigitalPrice(spec.number)) {
        return Response.json({ error: 'priceOnly is only for books 802 through 808' }, { status: 400 });
      }
      const price = await publishAtPrice(base44, spec, book, dryRun, false);
      return Response.json({
        ok: true,
        book: spec.number,
        bookId: spec.liveId,
        title: spec.title,
        priceOnly: true,
        price,
        seconds: Math.round((Date.now() - startedAt) / 1000),
      });
    }

    const swap: any = {
      ok: false,
      folder: spec.driveFolder,
      missing: [] as string[],
    };

    try {
      const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
      const auth = { Authorization: `Bearer ${accessToken}` };

      const rootRes = await driveList(
        auth,
        "mimeType='application/vnd.google-apps.folder' and name='Books Upload Ready' and trashed=false"
      );
      const root = rootRes[0];
      if (!root) throw new Error('Drive folder "Books Upload Ready" not found');

      const rootKids = await driveList(auth, `'${root.id}' in parents and trashed=false`);
      const folder = findDriveFolder(rootKids, spec.driveFolder);
      if (!folder) throw new Error(`Drive folder ${spec.driveFolder} not found`);

      const rootFiles = await driveList(auth, `'${folder.id}' in parents and trashed=false`);
      const coverDir = findNamedSubfolder(rootFiles, /^01_cover/i);
      const audioDir = findNamedSubfolder(rootFiles, /^03_audio/i);
      const metaDir = findNamedSubfolder(rootFiles, /^05_metadata/i);
      const [coverFiles, audioFiles, metaFiles] = await Promise.all([
        coverDir ? driveList(auth, `'${coverDir.id}' in parents and trashed=false`) : Promise.resolve([]),
        audioDir ? driveList(auth, `'${audioDir.id}' in parents and trashed=false`) : Promise.resolve([]),
        metaDir ? driveList(auth, `'${metaDir.id}' in parents and trashed=false`) : Promise.resolve([]),
      ]);

      const picked = pickBlackwoodVersion2Files({
        rootFiles: rootFiles.filter((file: any) => !String(file.mimeType || '').includes('folder')),
        coverFiles,
        audioFiles,
        metaFiles,
      });
      swap.missing = missingSwapFiles(picked);
      swap.files = {
        frontCover: picked.front?.name || null,
        backCover: picked.back?.name || null,
        completePdf: picked.complete?.name || null,
        readForMe: picked.readForMe?.name || null,
        readToMyself: picked.readToMyself?.name || null,
        readToMyselfPdf: picked.readToMyselfPdf?.name || null,
      };
      if (swap.missing.length) {
        throw new Error(`Version-2 files missing: ${swap.missing.join(', ')}`);
      }

      const readForMeHtml = await driveText(auth, picked.readForMe.id);
      const pages = pagesFromEdition(readForMeHtml, spec.title);
      swap.readerPages = pages.length;
      if (pages.length < spec.minReaderPages) {
        throw new Error(`Version-2 Read for Me split into ${pages.length} pages; expected a full novel`);
      }

      const metaText = picked.metadata ? await driveText(auth, picked.metadata.id).catch(() => '') : '';
      const printPages = readVersion2PageCount(metaText);

      if (dryRun) {
        swap.ok = true;
        swap.dryRun = true;
        swap.printPages = printPages;
      } else {
        const stored: any = {};
        stored.frontCover = await hostPublic(auth, picked.front, `books-v2/${spec.number}/cover`);
        if (picked.back) stored.backCover = await hostPublic(auth, picked.back, `books-v2/${spec.number}/cover`);
        stored.readForMe = await hostPublic(auth, picked.readForMe, `books-v2/${spec.number}/reader`);
        stored.readToMyself = await hostPublic(auth, picked.readToMyself, `books-v2/${spec.number}/reader`);

        if (Date.now() - startedAt >= TIME_BUDGET_MS) {
          throw new Error('Ran out of time before the Complete-Book PDF could be stored');
        }
        stored.completePdf = await hostPrivate(auth, picked.complete, `books-v2/${spec.number}/private`);
        if (picked.readToMyselfPdf && Date.now() - startedAt < TIME_BUDGET_MS) {
          stored.readToMyselfPdf = await hostPrivate(auth, picked.readToMyselfPdf, `books-v2/${spec.number}/private`);
        }

        await base44.asServiceRole.entities.BookPage.deleteMany({ bookId: spec.liveId });
        for (let i = 0; i < pages.length; i += PAGE_BATCH) {
          const batch = pages.slice(i, i + PAGE_BATCH).map((page) => ({
            bookId: spec.liveId,
            pageNumber: page.pageNumber,
            pageText: page.pageText,
            isPublished: true,
          }));
          await base44.asServiceRole.entities.BookPage.bulkCreate(batch);
        }

        const metrics = computeMetrics(pages.map((page) => page.pageText).join('\n'));
        const existingPrivate =
          book.privateFiles && typeof book.privateFiles === 'object' ? book.privateFiles : {};
        const privateFiles: any = {
          ...existingPrivate,
          completePdf: stored.completePdf.ref,
        };
        if (stored.readToMyselfPdf) privateFiles.readToMyselfPdf = stored.readToMyselfPdf.ref;

        const sourceFiles = [
          `Front cover: ${stored.frontCover.url}`,
          stored.backCover && `Back cover: ${stored.backCover.url}`,
          `Complete book: ${stored.completePdf.ref}`,
          `Read for Me: ${stored.readForMe.url}`,
          `Read to Myself: ${stored.readToMyself.url}`,
          stored.readToMyselfPdf && `Read to Myself PDF: ${stored.readToMyselfPdf.ref}`,
        ].filter(Boolean);

        const fields: any = {
          coverImageUrl: stored.frontCover.url,
          completePdfUrl: '',
          hasCompletePdf: true,
          hasReadForMe: true,
          hasReadToMyself: true,
          readAlongEnabled: true,
          readAlongUrl: stored.readForMe.url,
          readToMyselfUrl: stored.readToMyself.url,
          versionNumber: '2',
          sourceFolder: spec.driveFolder,
          sourceFiles,
          privateFiles,
        };
        if (stored.backCover) fields.backCoverImageUrl = stored.backCover.url;
        if (printPages) fields.pageCount = printPages;
        if (metrics?.wordCount) {
          fields.word_count = metrics.wordCount;
          fields.reading_time_minutes = Math.round(metrics.wordCount / 150);
        }
        await base44.asServiceRole.entities.Book.update(spec.liveId, fields);
        swap.ok = true;
        swap.wordCount = metrics?.wordCount || null;
        swap.readingTimeMinutes = fields.reading_time_minutes || null;
        swap.pageCount = fields.pageCount || book.pageCount || null;
        swap.readAlongUrl = stored.readForMe.url;
        swap.readToMyselfUrl = stored.readToMyself.url;
      }
    } catch (error: any) {
      swap.ok = false;
      swap.error = String(error?.message || error);
    }

    const latest = await base44.asServiceRole.entities.Book.get(spec.liveId).catch(() => book);
    const price = await publishAtPrice(base44, spec, latest, dryRun);
    const duplicate = spec.duplicate ? await retireDuplicate(base44, spec.duplicate, dryRun) : null;
    const colliding = spec.colliding ? await freeCollidingSlug(base44, spec.colliding, dryRun) : null;

    return Response.json({
      ok: swap.ok === true,
      book: spec.number,
      bookId: spec.liveId,
      title: spec.title,
      swap,
      price,
      duplicate,
      colliding,
      seconds: Math.round((Date.now() - startedAt) / 1000),
    });
  } catch (error) {
    return internalError(error, 'swapBlackwoodVersion2Books');
  }
}
