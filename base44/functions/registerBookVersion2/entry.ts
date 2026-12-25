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
import { folderNameMatchesNumber, normalizeFolderNumber } from '../../shared/bookFolderNames.ts';

// Admin-only, one book per call: register the Version-2 files of a book that is
// already on the site. It updates the existing Book record and never creates a
// new one, so the book keeps its id, slug, catalog number, price and every
// purchase link a reader or buyer already holds.
//
// Files come from Drive:  Books Upload Ready / <NNN_Title> / Version-2 /
//   <NNN>_<Title>_V2_Complete-Book.pdf      → private storage (buyers only)
//   01_Cover/*_V2_Front-Cover.jpg           → public  → coverImageUrl
//   01_Cover/*_V2_Back-Cover.jpg            → public  → backCoverImageUrl
//   01_Cover/*_V2_Cover-Wrap.pdf            → private → sourceCoverPdfUrl (+ privateFiles.coverWrap when schema allows); coverWrapPdfUrl stays empty
//   01_Cover/*_V2_Kindle-Cover*.jpg         → public  → sourceFiles only
//   03_Audio/*_Read-for-Me.html  (or *Read-Along.html) → public → readAlongUrl
//   *_Read-to-Myself_Classroom-Reader.html  → public  → readToMyselfUrl
//   *_Read-to-Myself_Classroom-Reader.pdf   → private (buyers only)
//   05_Metadata/*_KDP-Metadata.txt          → page count + trim size
//
// Storage keys are derived from the file name, so running the same book again
// overwrites the same objects instead of piling up copies: a run that stops
// short of the time limit is safe to repeat.

const PART_BYTES = 32 * 1024 * 1024;
// The platform cuts a call at 5 minutes; this stops well before that.
const TIME_BUDGET_MS = 200 * 1000;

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

async function driveText(auth: any, fileId: string) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: auth,
    signal: AbortSignal.timeout(60000),
  });
  return res.ok ? (await res.text()).slice(0, 40000) : '';
}

// A small file (cover art, reader HTML) taken whole, then stored publicly.
async function hostPublic(auth: any, file: any, keyPrefix: string, contentType?: string) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`, {
    headers: auth,
    signal: AbortSignal.timeout(240000),
  });
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const type =
    contentType ||
    (/\.html?$/i.test(file.name) ? 'text/html' : /\.pdf$/i.test(file.name) ? 'application/pdf'
      : /\.png$/i.test(file.name) ? 'image/png' : 'image/jpeg');
  const url = await uploadPublicAsset(assetKey(keyPrefix, file.name), bytes, type);
  return { url, bytes: bytes.length };
}

// Print cover wrap: Base44 private storage (mp/private/...), never a public URL.
async function hostPrivateFile(auth: any, base44: any, file: any) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`, {
    headers: auth,
    signal: AbortSignal.timeout(240000),
  });
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const buf = await res.arrayBuffer();
  const type = /\.pdf$/i.test(file.name) ? 'application/pdf' : 'application/octet-stream';
  const upload = new File([new Blob([buf], { type })], file.name, { type });
  const up = await base44.asServiceRole.integrations.Core.UploadPrivateFile({ file: upload });
  const ref = String(up?.file_uri || up?.fileUri || '').trim();
  if (!ref.startsWith('mp/private/')) throw new Error('UploadPrivateFile did not return mp/private/…');
  return { ref, bytes: buf.byteLength };
}

// A large file copied in parts, so a 100 MB PDF never has to sit in memory.
// Returns the storable private reference (never a public address).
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

const isImage = (f: any) => /\.(jpe?g|png)$/i.test(f.name);
const isPdf = (f: any) => /\.pdf$/i.test(f.name);

// The five files the record points at, picked by name so a working file can
// never be mistaken for a finished one.
function pickFiles(kids: any[], cover: any[], audio: any[], meta: any[], interior: any[]) {
  const front =
    cover.find((f) => /front[-_ ]?cover/i.test(f.name) && isImage(f) && !/kindle/i.test(f.name)) ||
    cover.find((f) => /cover-art/i.test(f.name) && isImage(f)) ||
    null;
  const back = cover.find((f) => /back[-_ ]?cover/i.test(f.name) && isImage(f)) || null;
  const wrap = cover.find((f) => /cover[-_ ]?wrap/i.test(f.name) && isPdf(f)) || null;
  const kindle = cover.find((f) => /kindle[-_ ]?cover/i.test(f.name) && isImage(f)) || null;

  const complete =
    kids.find((f) => /complete[-_ ]?book\.pdf$/i.test(f.name) && isPdf(f)) ||
    kids.find((f) => /_complete\.pdf$/i.test(f.name) && isPdf(f)) ||
    null;

  const readForMe =
    audio.find((f) => /read[-_ ]?for[-_ ]?me\.html$/i.test(f.name) && !/before-/i.test(f.name)) ||
    audio.find((f) => /read[-_ ]?along\.html$/i.test(f.name) && !/before-/i.test(f.name)) ||
    kids.find((f) => /read[-_ ]?for[-_ ]?me\.html$/i.test(f.name) && !/before-/i.test(f.name)) ||
    null;

  const rtmHtml =
    kids.find((f) => /read[-_ ]?to[-_ ]?myself.*\.html$/i.test(f.name)) ||
    audio.find((f) => /read[-_ ]?to[-_ ]?myself.*\.html$/i.test(f.name)) ||
    null;
  const rtmPdf =
    kids.find((f) => /read[-_ ]?to[-_ ]?myself.*\.pdf$/i.test(f.name)) || null;

  const metadata = meta.find((f) => /kdp[-_ ]?metadata.*\.txt$/i.test(f.name)) || meta.find((f) => /\.txt$/i.test(f.name)) || null;
  const interiorPdf = interior.find((f) => /interior.*\.pdf$/i.test(f.name) && isPdf(f)) || null;

  return { front, back, wrap, kindle, complete, readForMe, rtmHtml, rtmPdf, metadata, interiorPdf };
}

// The page count and trim size the Version-2 metadata states.
function readPrintFacts(text: string, interiorName: string) {
  const pages = String(text || '').match(/^\s*Pages:\s*(\d+)/im);
  const trim = String(text || '').match(/^\s*Trim:\s*([0-9.]+\s*x\s*[0-9.]+)/im);
  const fromName = String(interiorName || '').match(/(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)/i);
  return {
    pageCount: pages ? Number(pages[1]) : null,
    trimSize: trim ? trim[1].replace(/\s+/g, '') : fromName ? `${fromName[1]}x${fromName[2]}` : null,
  };
}

export default async function (req: Request): Promise<Response> {
  const startedAt = Date.now();
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const rawNumber = String(body?.folder ?? body?.number ?? '').trim();
    if (!rawNumber) return Response.json({ error: 'folder (book number, e.g. "001") is required' }, { status: 400 });
    const number = normalizeFolderNumber(rawNumber);
    if (!number) return Response.json({ error: 'folder (book number, e.g. "001") is required' }, { status: 400 });

    // 1. The existing record, found by our own book number.
    const page = await base44.asServiceRole.entities.Book.filter({ folderNumber: number }, { limit: 5 });
    const book = (page?.items || [])[0];
    if (!book) return Response.json({ error: `No Book record with folderNumber ${number}` }, { status: 404 });
    if (body?.bookId && String(body.bookId) !== book.id) {
      return Response.json({ error: `Record id mismatch: folder ${number} is ${book.id}` }, { status: 409 });
    }

    // 2. The book's own folder and its Version-2 subfolder in Drive.
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    const rootRes = await driveList(
      auth,
      "mimeType='application/vnd.google-apps.folder' and name='Books Upload Ready' and trashed=false"
    );
    const root = rootRes[0];
    if (!root) return Response.json({ error: 'Drive folder "Books Upload Ready" not found' }, { status: 404 });

    const rootKids = await driveList(auth, `'${root.id}' in parents and trashed=false`);
    let folder = rootKids.find((k: any) => k.mimeType.includes('folder') && folderNameMatchesNumber(k.name, number));
    if (!folder) {
      const elsewhere = await driveList(
        auth,
        `mimeType='application/vnd.google-apps.folder' and trashed=false and name contains '${number}_'`
      );
      folder = elsewhere.find((k: any) => folderNameMatchesNumber(k.name, number));
    }
    if (!folder) return Response.json({ error: `Drive folder ${number}_… not found` }, { status: 404 });

    const bookKids = await driveList(auth, `'${folder.id}' in parents and trashed=false`);
    const v2 = bookKids.find(
      (k: any) => k.mimeType.includes('folder') && /version[\s_-]*2/i.test(String(k.name))
    );
    if (!v2) return Response.json({ error: `No Version-2 folder inside ${folder.name}` }, { status: 404 });

    // 3. Everything inside Version-2, one level of subfolders included.
    const v2Kids = await driveList(auth, `'${v2.id}' in parents and trashed=false`);
    const sub = (pattern: RegExp) =>
      v2Kids.filter((k: any) => k.mimeType.includes('folder') && pattern.test(String(k.name)));
    const listIn = async (dir: any) => (dir ? driveList(auth, `'${dir.id}' in parents and trashed=false`) : []);

    const [coverFiles, audioFiles, metaFiles, interiorFiles] = await Promise.all([
      listIn(sub(/^01_cover/i)[0]),
      listIn(sub(/^03_audio/i)[0]),
      listIn(sub(/^05_metadata/i)[0]),
      listIn(sub(/^02_interior/i)[0]),
    ]);

    const picked = pickFiles(v2Kids, coverFiles, audioFiles, metaFiles, interiorFiles);
    if (!picked.complete) {
      return Response.json({ error: 'No Complete-Book PDF found in Version-2' }, { status: 422 });
    }
    if (!picked.front) {
      return Response.json({ error: 'No front cover found in Version-2/01_Cover' }, { status: 422 });
    }

    // 4. Upload. Public artwork and reader pages; private complete PDF and the
    //    Read to Myself PDF, which only a buyer's account may reach.
    const stored: any = {};
    const failures: string[] = [];

    const keep = async (label: string, work: () => Promise<any>) => {
      try {
        stored[label] = await work();
      } catch (error: any) {
        failures.push(`${label}: ${error?.message || 'failed'}`);
      }
    };

    await keep('frontCover', () => hostPublic(auth, picked.front, `books-v2/${number}/cover`));
    if (picked.back) await keep('backCover', () => hostPublic(auth, picked.back, `books-v2/${number}/cover`));
    if (picked.wrap) await keep('coverWrap', () => hostPrivateFile(auth, base44, picked.wrap));
    if (picked.kindle) await keep('kindleCover', () => hostPublic(auth, picked.kindle, `books-v2/${number}/cover`));
    if (picked.readForMe) await keep('readForMe', () => hostPublic(auth, picked.readForMe, `books-v2/${number}/reader`));
    if (picked.rtmHtml) await keep('readToMyself', () => hostPublic(auth, picked.rtmHtml, `books-v2/${number}/reader`));

    if (Date.now() - startedAt < TIME_BUDGET_MS) {
      await keep('completePdf', () => hostPrivate(auth, picked.complete, `books-v2/${number}/private`));
    }
    if (picked.rtmPdf && Date.now() - startedAt < TIME_BUDGET_MS) {
      await keep('readToMyselfPdf', () => hostPrivate(auth, picked.rtmPdf, `books-v2/${number}/private`));
    }

    // A run that ran out of time (or hit a failed copy) leaves the record as it
    // was, so the next run starts from a consistent state.
    if (!stored.completePdf) {
      return Response.json({
        ok: false,
        folder: number,
        title: book.title,
        bookId: book.id,
        incomplete: true,
        stored: Object.keys(stored),
        failures,
        note: 'Nothing was written to the record. Run this book again to finish the copy.',
      });
    }

    // 5. Page count and trim size, from the Version-2 metadata.
    const metaText = picked.metadata ? await driveText(auth, picked.metadata.id).catch(() => '') : '';
    const facts = readPrintFacts(metaText, picked.interiorPdf?.name || picked.complete.name);

    // 6. The record. Only the Version-2 fields are written: title, subtitle,
    //    series, slug, catalogue number, price, status and links stay as they are.
    const existingPrivate =
      book.privateFiles && typeof book.privateFiles === 'object' ? book.privateFiles : {};
    const privateFiles: any = {
      ...existingPrivate,
      completePdf: stored.completePdf.ref,
    };
    if (stored.coverWrap) privateFiles.coverWrap = stored.coverWrap.ref;
    if (stored.readToMyselfPdf) privateFiles.readToMyselfPdf = stored.readToMyselfPdf.ref;

    const sourceFiles = [
      stored.frontCover && `Front cover: ${stored.frontCover.url}`,
      stored.backCover && `Back cover: ${stored.backCover.url}`,
      stored.coverWrap && `Cover wrap: ${stored.coverWrap.ref}`,
      stored.kindleCover && `Kindle cover: ${stored.kindleCover.url}`,
      `Complete book: ${stored.completePdf.ref}`,
      stored.readForMe && `Read for Me: ${stored.readForMe.url}`,
      stored.readToMyself && `Read to Myself: ${stored.readToMyself.url}`,
      stored.readToMyselfPdf && `Read to Myself PDF: ${stored.readToMyselfPdf.ref}`,
    ].filter(Boolean) as string[];

    const fields: any = {
      coverImageUrl: stored.frontCover.url,
      completePdfUrl: '',
      // Print wrap stays private; never leave a public address for anonymous reads.
      coverWrapPdfUrl: '',
      hasCompletePdf: true,
      hasReadForMe: Boolean(stored.readForMe),
      hasReadToMyself: Boolean(stored.readToMyself),
      readAlongEnabled: true,
      versionNumber: '2',
      publicationDate: new Date().toISOString().slice(0, 10),
      privateFiles,
      sourceFiles,
      sourceFolder: `${root.name}/${folder.name}/${v2.name}`,
    };
    // Live schema accepts sourceCoverPdfUrl today; privateFiles.coverWrap lands once published.
    if (stored.coverWrap) fields.sourceCoverPdfUrl = stored.coverWrap.ref;
    if (stored.backCover) fields.backCoverImageUrl = stored.backCover.url;
    if (stored.readForMe) fields.readAlongUrl = stored.readForMe.url;
    if (stored.readToMyself) fields.readToMyselfUrl = stored.readToMyself.url;
    if (facts.pageCount) fields.pageCount = facts.pageCount;
    if (facts.trimSize) fields.trimSize = facts.trimSize;

    await base44.asServiceRole.entities.Book.update(book.id, fields);

    console.log('registerBookVersion2 done', number, book.title, Object.keys(stored), failures);

    return Response.json({
      ok: true,
      folder: number,
      bookId: book.id,
      title: book.title,
      version: '2',
      cover: stored.frontCover.url,
      backCover: stored.backCover?.url || null,
      completePdf: stored.completePdf.ref,
      readAlong: stored.readForMe?.url || null,
      readToMyself: stored.readToMyself?.url || null,
      pageCount: facts.pageCount,
      trimSize: facts.trimSize,
      sourceFolder: fields.sourceFolder,
      failures,
      files: {
        frontCover: picked.front?.name,
        backCover: picked.back?.name || null,
        coverWrap: picked.wrap?.name || null,
        kindleCover: picked.kindle?.name || null,
        completePdf: picked.complete.name,
        readForMe: picked.readForMe?.name || null,
        readToMyself: picked.rtmHtml?.name || null,
        readToMyselfPdf: picked.rtmPdf?.name || null,
      },
      seconds: Math.round((Date.now() - startedAt) / 1000),
    });
  } catch (error) {
    return internalError(error, 'registerBookVersion2');
  }
}