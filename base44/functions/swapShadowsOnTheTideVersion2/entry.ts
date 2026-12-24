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
  BOOK_800_ID,
  BOOK_800_MIN_READER_PAGES,
  BOOK_800_PRICE_USD,
  BOOK_800_VERSION2_FOLDER,
  findNamedSubfolder,
  findVersion2Folder,
  isBook800,
  pickBook800Version2Files,
  readVersion2PageCount,
} from '../../shared/shadowsOnTheTideVersion2.js';

// Admin-only Version-2 reader swap for book 800, Shadows on the Tide, only.
// It updates the existing live record and never creates a new book, so the id,
// slug, catalog number and purchase links stay as they are. Books 801–808 are
// not read or written.
//
// Drive source: Books Upload Ready / 800_Shadows-on-the-Tide-Version-2
// The live readers follow Book.readAlongUrl, Book.readToMyselfUrl and the
// BookPage rows. sourceFolder is provenance only.

const PART_BYTES = 32 * 1024 * 1024;
const TIME_BUDGET_MS = 200 * 1000;
const PAGE_BATCH = 80;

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
    signal: AbortSignal.timeout(120000),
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
  if (!size) throw new Error('Drive file has no size');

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

async function setBook800Price(base44: any, book: any) {
  const previous = {
    price: Number(book?.price),
    price_digital_usd: Number(book?.price_digital_usd),
    price_paper_usd: Number(book?.price_paper_usd),
  };
  const already =
    previous.price === BOOK_800_PRICE_USD &&
    previous.price_digital_usd === BOOK_800_PRICE_USD &&
    previous.price_paper_usd === BOOK_800_PRICE_USD;
  if (already) {
    return { changed: false, price: BOOK_800_PRICE_USD, previous };
  }
  // The library card and checkout both need every USD field the live record
  // already uses. Checkout charges `price`; the card prefers `price_digital_usd`.
  await base44.asServiceRole.entities.Book.update(BOOK_800_ID, {
    price: BOOK_800_PRICE_USD,
    price_digital_usd: BOOK_800_PRICE_USD,
    price_paper_usd: BOOK_800_PRICE_USD,
  });
  return { changed: true, price: BOOK_800_PRICE_USD, previous };
}

export default async function (req: Request): Promise<Response> {
  const startedAt = Date.now();
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dryRun === true;
    const priceOnly = body?.priceOnly === true;

    const book = await base44.asServiceRole.entities.Book.get(BOOK_800_ID).catch(() => null);
    if (!isBook800(book)) {
      return Response.json({ error: 'Book 800 record mismatch; nothing was written' }, { status: 409 });
    }

    if (priceOnly) {
      const price = dryRun
        ? {
            changed:
              Number(book.price) !== BOOK_800_PRICE_USD ||
              Number(book.price_digital_usd) !== BOOK_800_PRICE_USD ||
              Number(book.price_paper_usd) !== BOOK_800_PRICE_USD,
            price: BOOK_800_PRICE_USD,
            previous: {
              price: Number(book.price),
              price_digital_usd: Number(book.price_digital_usd),
              price_paper_usd: Number(book.price_paper_usd),
            },
            dryRun: true,
          }
        : await setBook800Price(base44, book);
      return Response.json({ ok: true, bookId: BOOK_800_ID, swap: null, price });
    }

    const swap: any = {
      ok: false,
      folder: BOOK_800_VERSION2_FOLDER,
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
      const folder = findVersion2Folder(rootKids);
      if (!folder) throw new Error(`Drive folder ${BOOK_800_VERSION2_FOLDER} not found`);

      const rootFiles = await driveList(auth, `'${folder.id}' in parents and trashed=false`);
      const coverDir = findNamedSubfolder(rootFiles, /^01_cover/i);
      const audioDir = findNamedSubfolder(rootFiles, /^03_audio/i);
      const metaDir = findNamedSubfolder(rootFiles, /^05_metadata/i);
      const [coverFiles, audioFiles, metaFiles] = await Promise.all([
        coverDir ? driveList(auth, `'${coverDir.id}' in parents and trashed=false`) : Promise.resolve([]),
        audioDir ? driveList(auth, `'${audioDir.id}' in parents and trashed=false`) : Promise.resolve([]),
        metaDir ? driveList(auth, `'${metaDir.id}' in parents and trashed=false`) : Promise.resolve([]),
      ]);

      const picked = pickBook800Version2Files({
        rootFiles: rootFiles.filter((file: any) => !String(file.mimeType || '').includes('folder')),
        coverFiles,
        audioFiles,
        metaFiles,
      });

      if (!picked.complete) swap.missing.push('Complete-Book PDF');
      if (!picked.front) swap.missing.push('front cover');
      if (!picked.readForMe) swap.missing.push('Read for Me HTML');
      if (!picked.readToMyself) swap.missing.push('Read to Myself HTML');

      swap.files = {
        frontCover: picked.front?.name || null,
        backCover: picked.back?.name || null,
        completePdf: picked.complete?.name || null,
        readForMe: picked.readForMe?.name || null,
        readToMyself: picked.readToMyself?.name || null,
        readToMyselfPdf: picked.readToMyselfPdf?.name || null,
      };

      if (!picked.readForMe || !picked.readToMyself || !picked.complete || !picked.front) {
        throw new Error(`Version-2 files missing: ${swap.missing.join(', ')}`);
      }

      const readForMeHtml = await driveText(auth, picked.readForMe.id);
      const pages = pagesFromEdition(readForMeHtml, book.title);
      swap.readerPages = pages.length;
      if (pages.length < BOOK_800_MIN_READER_PAGES) {
        throw new Error(`Version-2 Read for Me split into ${pages.length} pages; expected a full novel`);
      }

      const metaText = picked.metadata ? await driveText(auth, picked.metadata.id).catch(() => '') : '';
      const printPages = readVersion2PageCount(metaText);

      if (dryRun) {
        swap.ok = true;
        swap.dryRun = true;
        swap.printPages = printPages;
        const price = {
          changed:
            Number(book.price) !== BOOK_800_PRICE_USD ||
            Number(book.price_digital_usd) !== BOOK_800_PRICE_USD ||
            Number(book.price_paper_usd) !== BOOK_800_PRICE_USD,
          price: BOOK_800_PRICE_USD,
          previous: {
            price: Number(book.price),
            price_digital_usd: Number(book.price_digital_usd),
            price_paper_usd: Number(book.price_paper_usd),
          },
          dryRun: true,
        };
        return Response.json({ ok: true, bookId: BOOK_800_ID, swap, price });
      }

      const stored: any = {};
      stored.frontCover = await hostPublic(auth, picked.front, 'books-v2/800/cover');
      if (picked.back) stored.backCover = await hostPublic(auth, picked.back, 'books-v2/800/cover');
      stored.readForMe = await hostPublic(auth, picked.readForMe, 'books-v2/800/reader');
      stored.readToMyself = await hostPublic(auth, picked.readToMyself, 'books-v2/800/reader');

      if (Date.now() - startedAt < TIME_BUDGET_MS) {
        stored.completePdf = await hostPrivate(auth, picked.complete, 'books-v2/800/private');
      } else {
        throw new Error('Ran out of time before the Complete-Book PDF could be stored');
      }
      if (picked.readToMyselfPdf && Date.now() - startedAt < TIME_BUDGET_MS) {
        stored.readToMyselfPdf = await hostPrivate(auth, picked.readToMyselfPdf, 'books-v2/800/private');
      }

      await base44.asServiceRole.entities.BookPage.deleteMany({ bookId: BOOK_800_ID });
      for (let i = 0; i < pages.length; i += PAGE_BATCH) {
        const batch = pages.slice(i, i + PAGE_BATCH).map((page) => ({
          bookId: BOOK_800_ID,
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
        sourceFolder: BOOK_800_VERSION2_FOLDER,
        sourceFiles,
        privateFiles,
      };
      if (stored.backCover) fields.backCoverImageUrl = stored.backCover.url;
      if (printPages) fields.pageCount = printPages;
      if (metrics?.wordCount) {
        fields.word_count = metrics.wordCount;
        fields.reading_time_minutes = Math.round(metrics.wordCount / 150);
      }

      await base44.asServiceRole.entities.Book.update(BOOK_800_ID, fields);

      swap.ok = true;
      swap.wordCount = metrics?.wordCount || null;
      swap.readingTimeMinutes = fields.reading_time_minutes || null;
      swap.pageCount = fields.pageCount || book.pageCount || null;
      swap.readAlongUrl = stored.readForMe.url;
      swap.readToMyselfUrl = stored.readToMyself.url;
    } catch (error: any) {
      swap.ok = false;
      swap.error = String(error?.message || error);
    }

    // Price is a separate write, after the swap attempt, and only on book 800.
    const latest = await base44.asServiceRole.entities.Book.get(BOOK_800_ID).catch(() => book);
    const price = dryRun
      ? {
          changed:
            Number(latest.price) !== BOOK_800_PRICE_USD ||
            Number(latest.price_digital_usd) !== BOOK_800_PRICE_USD ||
            Number(latest.price_paper_usd) !== BOOK_800_PRICE_USD,
          price: BOOK_800_PRICE_USD,
          previous: {
            price: Number(latest.price),
            price_digital_usd: Number(latest.price_digital_usd),
            price_paper_usd: Number(latest.price_paper_usd),
          },
          dryRun: true,
        }
      : await setBook800Price(base44, latest);

    return Response.json({
      ok: swap.ok === true,
      bookId: BOOK_800_ID,
      title: book.title,
      swap,
      price,
      seconds: Math.round((Date.now() - startedAt) / 1000),
    });
  } catch (error) {
    return internalError(error, 'swapShadowsOnTheTideVersion2');
  }
}
