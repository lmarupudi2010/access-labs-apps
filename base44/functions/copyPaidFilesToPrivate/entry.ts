import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { uploadPrivateAsset, uploadPrivateAssetFromUrl } from '../../shared/r2Storage.ts';
import { isStoryFile } from '../../shared/bookFiles.ts';
import { readMyselfS3Url } from '../../shared/readMyselfS3.ts';

// Admin-only: copy a paid book's full files into private storage.
//
// COPY ONLY. Every file is downloaded from the address it already has, uploaded
// under intake/private-books/<bookId>/<kind>, and its r2private:// reference is
// saved on the record (Book.privateFiles, Printable.privateFileRef). No public
// file is deleted, moved or overwritten, and no existing address is cleared.
//
// Safe to run again: a file that already has a private copy is skipped, and a
// run stops after a set number of files or before the time limit, reporting how
// many files are done and how many are left.
//
// WARNING: the R2 bucket serves every key on its public r2.dev domain, so an
// r2private:// copy made here is NOT private: anyone who can guess the key
// (intake/private-books/<book id>/...) can download it. Paid files are kept in
// Base44 private storage (Core.UploadPrivateFile, an mp/private/... reference
// that signPrivateFileRef signs) instead. This function only runs when the bucket
// has been made private and the caller confirms it.
//
// Body: { maxFiles?, bucketIsPrivate: true } — how many files to copy in this run
// (default 20, max 200).

const PAGE = 200;
const DEFAULT_MAX_FILES = 20;
const MAX_MAX_FILES = 200;
// Files are large: a run stops before the platform's 5 minute limit.
const TIME_BUDGET_MS = 170 * 1000;
// A file larger than this cannot be held in memory for the upload, so it is
// reported and skipped instead of killing the whole run.
const MAX_BYTES = 10 * 1024 * 1024;
// Files are copied a few at a time, so three of them may be in memory at once.
const WORKERS = 3;

const KINDS = [
  {
    key: 'completePdf',
    contentType: 'application/pdf',
    source: (book: any) => String(book.completePdfUrl || '').trim(),
  },
  {
    key: 'readForMe',
    contentType: 'text/html',
    browserFetched: true,
    source: (book: any) => String(book.readAlongUrl || '').trim(),
  },
  {
    key: 'readToMyself',
    contentType: 'text/html',
    browserFetched: true,
    source: (book: any) => String(book.readToMyselfUrl || '').trim(),
  },
  {
    key: 'readToMyselfPdf',
    contentType: 'application/pdf',
    browserFetched: true,
    source: (book: any) => readMyselfS3Url(book),
  },
];

// Every row of a query, a page at a time.
async function readAll(entity: any, query: any, fields: string[]): Promise<any[]> {
  const rows: any[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 30; page += 1) {
    const options: any = { fields, sort: 'id', limit: PAGE };
    if (cursor) options.cursor = cursor;
    const result = await entity.filter(query, options);
    const items = Array.isArray(result) ? result : result?.items || [];
    rows.push(...items);
    if (Array.isArray(result)) break;
    const next = result?.next_cursor || null;
    if (!result?.has_more || !next) break;
    cursor = next;
  }
  return rows;
}

async function contentLength(url: string): Promise<number> {
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
    });
    return Number(res.headers.get('content-length') || 0);
  } catch {
    return 0;
  }
}

// A small file is read once and stored; a large one is streamed into storage in
// parts, so a print-ready book of a few hundred MB never has to sit in memory.
async function store(key: string, source: string, contentType: string): Promise<string> {
  const size = await contentLength(source);
  if (size > MAX_BYTES) return await uploadPrivateAssetFromUrl(key, source, contentType, size);
  return await uploadPrivateAsset(key, await download(source), contentType);
}

async function download(url: string): Promise<Uint8Array> {
  const res = await fetch(url, { signal: AbortSignal.timeout(60000), redirect: 'follow' });
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const declared = Number(res.headers.get('content-length') || 0);
  if (declared > MAX_BYTES) {
    throw new Error(`too large to copy in memory (${Math.round(declared / 1024 / 1024)} MB)`);
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!bytes.length) throw new Error('downloaded an empty file');
  if (bytes.length > MAX_BYTES) throw new Error('too large to copy in memory');
  return bytes;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    if (body?.bucketIsPrivate !== true) {
      return Response.json(
        {
          error:
            'The R2 bucket is publicly readable, so a copy made here is not private. Store paid files with Core.UploadPrivateFile, or make the bucket private and send bucketIsPrivate: true.',
        },
        { status: 409 }
      );
    }
    // The HTML editions and the reader PDF are opened by the browser itself
    // (fetch for the editions, pdf.js for the PDF), so a signed storage link
    // only works once the bucket allows reads from the site's own origin. Until
    // an admin asks for them, they keep their current address.
    const includeBrowserFetched = body?.includeBrowserFetched === true;
    const requested = Number(body?.maxFiles);
    const maxFiles = Number.isFinite(requested) && requested > 0
      ? Math.min(Math.floor(requested), MAX_MAX_FILES)
      : DEFAULT_MAX_FILES;

    const startedAt = Date.now();
    const outOfTime = () => Date.now() - startedAt > TIME_BUDGET_MS;
    const db = base44.asServiceRole;

    // Paid books only. A free book keeps its public files exactly as they are.
    const books = await readAll(db.entities.Book, { isFree: { $ne: true } }, [
      'id',
      'title',
      'slug',
      'isFree',
      'completePdfUrl',
      'readAlongUrl',
      'readToMyselfUrl',
      'privateFiles',
    ]);
    const paidIds = new Set(books.map((book: any) => book.id));

    const printables = await readAll(db.entities.Printable, {}, [
      'id',
      'title',
      'category',
      'related_book',
      'isPublished',
      'downloadUrl',
      'lockedDownloadUrl',
      'privateFileRef',
    ]);

    // What is still to copy, counted before anything is copied.
    const bookWork: any[] = [];
    let alreadyPrivate = 0;
    let deferred = 0;
    for (const book of books) {
      const refs =
        book.privateFiles && typeof book.privateFiles === 'object' ? book.privateFiles : {};
      const pending: any[] = [];
      for (const kind of KINDS) {
        const source = kind.source(book);
        if (!source) continue;
        if (String(refs[kind.key] || '').trim()) {
          alreadyPrivate += 1;
          continue;
        }
        if (kind.browserFetched && !includeBrowserFetched) {
          deferred += 1;
          continue;
        }
        pending.push({ ...kind, source });
      }
      if (pending.length) bookWork.push({ book, refs, pending });
    }

    const printableWork: any[] = [];
    for (const row of printables) {
      if (!row.related_book || !paidIds.has(row.related_book)) continue;
      if (!isStoryFile(row)) continue;
      if (!String(row.lockedDownloadUrl || row.downloadUrl || '').trim()) continue;
      if (String(row.privateFileRef || '').trim()) {
        alreadyPrivate += 1;
        continue;
      }
      printableWork.push(row);
    }

    const filesToCopy =
      bookWork.reduce((count, item) => count + item.pending.length, 0) + printableWork.length;

    let copied = 0;
    const failed: any[] = [];
    const full = () => copied >= maxFiles;
    const stop = () => outOfTime() || full();

    // Each file has to come down from storage and go back up, so a few are
    // copied at a time; one at a time would leave most of a run waiting.
    const queue = [
      ...bookWork.map((item) => ({ type: 'book', item })),
      ...printableWork.map((row) => ({ type: 'printable', row })),
    ];
    const worker = async () => {
      for (;;) {
        if (stop()) return;
        const task: any = queue.shift();
        if (!task) return;
        if (task.type === 'book') {
          const { book, refs, pending } = task.item;
          const patch: Record<string, string> = {};
          for (const kind of pending) {
            if (stop()) break;
            try {
              patch[kind.key] = await store(
                `intake/private-books/${book.id}/${kind.key}`,
                kind.source,
                kind.contentType
              );
              copied += 1;
            } catch (error: any) {
              failed.push({
                bookId: book.id,
                title: book.title,
                kind: kind.key,
                error: error?.message || 'failed',
              });
            }
          }
          if (Object.keys(patch).length) {
            await db.entities.Book.update(book.id, { privateFiles: { ...refs, ...patch } });
          }
        } else {
          const row = task.row;
          try {
            const source = String(row.lockedDownloadUrl || row.downloadUrl || '').trim();
            const ref = await store(
              `intake/private-books/${row.related_book}/printable-${row.id}`,
              source,
              'application/pdf'
            );
            await db.entities.Printable.update(row.id, { privateFileRef: ref });
            copied += 1;
          } catch (error: any) {
            failed.push({
              printableId: row.id,
              title: row.title,
              kind: 'printable',
              error: error?.message || 'failed',
            });
          }
        }
      }
    };
    await Promise.all(Array.from({ length: WORKERS }, () => worker()));

    const remaining = Math.max(filesToCopy - copied, 0);
    console.log('copyPaidFilesToPrivate', {
      paidBooks: books.length,
      filesToCopy,
      copied,
      failed: failed.length,
      remaining,
    });

    return Response.json({
      ok: true,
      paidBooks: books.length,
      filesToCopy,
      alreadyPrivate,
      deferred,
      copied,
      failed,
      remaining,
      finished: remaining === 0,
      note: includeBrowserFetched
        ? 'Copy only: public files and every existing address are untouched.'
        : `${deferred} browser-fetched file(s) held back until the bucket allows reads from the site's origin; run again with includeBrowserFetched: true to copy them.` ,
    });
  } catch (error) {
    return internalError(error, 'copyPaidFilesToPrivate');
  }
}