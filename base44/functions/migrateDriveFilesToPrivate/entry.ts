import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { createCopyBudget, readAll } from '../../shared/bookFileCopy.ts';

// Admin-only: copy a book's Google Drive reader files into Base44 private
// storage, so the reader is served a short-lived signed link instead of a public
// Drive address.
//
// COPY ONLY. The Drive addresses on the record (readAlongUrl, readToMyselfUrl,
// completePdfUrl) are left exactly as they are, as the backup. Only
// Book.privateFiles is written, and only for a kind that has no private copy
// yet. No title, text, price, publication state or stored file is changed.
//
// Safe to run again: a file that already has a private copy is skipped, and a
// run stops before the platform's time limit, reporting what is left.
//
// Body: { maxFiles?, dryRun?, bookIds? }
//   maxFiles  how many files to copy in this run (default 8, max 40)
//   dryRun    list what would be copied, copy nothing
//   bookIds   limit the run to these Book records

const TIME_BUDGET_MS = 165 * 1000;
// A file larger than this cannot be held in memory for the upload.
const MAX_BYTES = 40 * 1024 * 1024;
// Each file comes down from Drive and goes back up, so a few are copied at once.
const WORKERS = 3;

const KINDS = [
  {
    key: 'readForMe',
    contentType: 'text/html',
    extension: 'html',
    html: true,
    source: (book: any) => String(book.readAlongUrl || '').trim(),
  },
  {
    key: 'readToMyself',
    contentType: 'text/html',
    extension: 'html',
    html: true,
    source: (book: any) => String(book.readToMyselfUrl || '').trim(),
  },
  {
    key: 'completePdf',
    contentType: 'application/pdf',
    extension: 'pdf',
    html: false,
    source: (book: any) => String(book.completePdfUrl || '').trim(),
  },
];

// Only a Drive address is migrated. Anything else is left alone.
const DRIVE_FILE = /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/;

// The pages Google returns instead of the file: a sign-in wall, the virus-scan
// interstitial, a quota error. A reader file is never one of these, so they are
// refused rather than stored and served to a child.
const INTERSTITIAL = [
  /accounts\.google\.com\/ServiceLogin/i,
  /Google Drive - Virus scan warning/i,
  /unable to scan this file for viruses/i,
  /too many users have viewed or downloaded this file/i,
  /Sign in to continue to Google Drive/i,
  /<title>Google Drive<\/title>/i,
];

// Drive serves a shared file directly at this address once confirm=t is given,
// which skips the interstitial that /uc?export=download shows.
function directDownloadUrl(fileId: string): string {
  return `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
}

async function fetchDriveFile(url: string, kind: any): Promise<Uint8Array> {
  const match = String(url || '').match(DRIVE_FILE);
  if (!match) throw new Error('not a Drive file address');
  const res = await fetch(directDownloadUrl(match[1]), {
    redirect: 'follow',
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const declared = Number(res.headers.get('content-length') || 0);
  if (declared > MAX_BYTES) {
    throw new Error(`too large to copy in memory (${Math.round(declared / 1024 / 1024)} MB)`);
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!bytes.length) throw new Error('downloaded an empty file');
  if (bytes.length > MAX_BYTES) throw new Error('too large to copy in memory');

  // A small file is checked before it is stored: the wrong page must never
  // become a book's reader file.
  if (bytes.length < 800) throw new Error('downloaded file is too small to be a reader file');
  const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 200000));
  if (INTERSTITIAL.some((re) => re.test(head))) {
    throw new Error('Drive returned a sign-in or warning page instead of the file');
  }
  // Some editions are a minimal HTML file (doctype, meta, style, title) with no
  // <html> or <body> wrapper, so any of the markers below is accepted.
  if (kind.html && !/<(!doctype\s+html|html|head|body|style|title|div|script)/i.test(head)) {
    throw new Error('downloaded file is not a readable HTML edition');
  }
  if (!kind.html && head.slice(0, 5) !== '%PDF-') {
    throw new Error('downloaded file is not a PDF');
  }
  return bytes;
}

async function storePrivate(
  base44: any,
  book: any,
  kind: any,
  bytes: Uint8Array
): Promise<string> {
  const name = `${book.catalogNumber || book.id}-${kind.key}.${kind.extension}`.replace(
    /[^A-Za-z0-9._-]/g,
    '-'
  );
  const upload = await base44.asServiceRole.integrations.Core.UploadPrivateFile({
    file: new File([bytes], name, { type: kind.contentType }),
  });
  const uri = String(upload?.file_uri || '').trim();
  if (!uri) throw new Error('private upload returned no uri');
  if (!uri.startsWith('mp/private/')) throw new Error(`unexpected private reference: ${uri}`);
  return uri;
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
    const dryRun = body?.dryRun === true;
    const requested = Number(body?.maxFiles);
    const maxFiles = Number.isFinite(requested) && requested > 0 ? Math.min(Math.floor(requested), 40) : 8;
    const only = Array.isArray(body?.bookIds) && body.bookIds.length
      ? new Set(body.bookIds.map((id: any) => String(id)))
      : null;

    const db = base44.asServiceRole;
    const books = await readAll(
      db.entities.Book,
      { isPublished: true },
      [
        'id',
        'title',
        'catalogNumber',
        'isFree',
        'readAlongUrl',
        'readToMyselfUrl',
        'completePdfUrl',
        'privateFiles',
      ]
    );

    // What still needs a private copy.
    const work: any[] = [];
    let alreadyPrivate = 0;
    let notDrive = 0;
    for (const book of books) {
      if (only && !only.has(book.id)) continue;
      const refs = book.privateFiles && typeof book.privateFiles === 'object' ? book.privateFiles : {};
      const pending: any[] = [];
      for (const kind of KINDS) {
        const source = kind.source(book);
        if (!source) continue;
        if (!DRIVE_FILE.test(source)) {
          notDrive += 1;
          continue;
        }
        if (String(refs[kind.key] || '').trim()) {
          alreadyPrivate += 1;
          continue;
        }
        pending.push({ ...kind, source });
      }
      if (pending.length) work.push({ book, refs, pending });
    }

    const filesToCopy = work.reduce((count, item) => count + item.pending.length, 0);

    if (dryRun) {
      return Response.json({
        ok: true,
        dryRun: true,
        booksWithDriveFiles: work.length,
        filesToCopy,
        alreadyPrivate,
        notDrive,
        plan: work.map((item) => ({
          bookId: item.book.id,
          title: item.book.title,
          isFree: item.book.isFree === true,
          files: item.pending.map((kind: any) => kind.key),
        })),
      });
    }

    let copied = 0;
    const failed: any[] = [];
    const done: any[] = [];
    const { stop } = createCopyBudget({
      timeBudgetMs: TIME_BUDGET_MS,
      maxFiles,
      count: () => copied,
    });

    const queue = work.map((item) => item);
    const worker = async () => {
      for (;;) {
        if (stop()) return;
        const item: any = queue.shift();
        if (!item) return;
        const { book, refs, pending } = item;
        const patch: Record<string, string> = {};
        for (const kind of pending) {
          if (stop()) break;
          try {
            const bytes = await fetchDriveFile(kind.source, kind);
            patch[kind.key] = await storePrivate(base44, book, kind, bytes);
            copied += 1;
            done.push({ bookId: book.id, title: book.title, kind: kind.key });
          } catch (error: any) {
            failed.push({
              bookId: book.id,
              title: book.title,
              kind: kind.key,
              error: String(error?.message || error).slice(0, 200),
            });
          }
        }
        // Only the private copy is written; the Drive address stays as backup.
        if (Object.keys(patch).length) {
          await db.entities.Book.update(book.id, { privateFiles: { ...refs, ...patch } });
        }
      }
    };
    await Promise.all(Array.from({ length: WORKERS }, () => worker()));

    const remaining = Math.max(filesToCopy - copied, 0);
    console.log('migrateDriveFilesToPrivate', {
      books: work.length,
      filesToCopy,
      copied,
      failed: failed.length,
      remaining,
    });

    return Response.json({
      ok: true,
      booksWithDriveFiles: work.length,
      filesToCopy,
      alreadyPrivate,
      notDrive,
      copied,
      failed,
      done,
      remaining,
      finished: remaining === 0,
      note: 'Copy only: Drive addresses are kept on every record.',
    });
  } catch (error) {
    return internalError(error, 'migrateDriveFilesToPrivate');
  }
}