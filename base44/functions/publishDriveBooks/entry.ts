import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from 'npm:@aws-sdk/client-s3@3.700.0';
import { assetKey, r2Client, r2Config, uploadPublicAsset } from '../../shared/r2Storage.ts';
import { findIntakeRoot } from '../../shared/driveIntake.ts';
import { internalError } from '../../shared/internalError.ts';
import { slugify, tidyTitle } from '../../shared/bookFolderNames.ts';
import { pickCover, pickPdf } from '../../shared/driveBookFiles.ts';

// Admin-only batch publishing. It walks the Drive intake root for NNN_Title-Name
// folders and turns each finished one into a Book record plus its "Complete Book"
// printable: the folder's own KDP metadata file supplies title, description, age
// range and page count, and the Complete Book PDF and front cover are copied into
// the app's public asset storage.
//
// A folder is published once and never again. Any folder that already has a Book
// record is skipped for good, matched on its leading number (folderNumber), on a
// Book whose sourceFolder starts with the folder's own name, or on the address its
// title produces (a folder that would duplicate a title already on sale). Only a
// folder with no Book record at all is eligible, so a run can never overwrite or
// duplicate a live book.
//
// A folder is only eligible once it is finished: it must hold both the Complete
// Book PDF and a front cover image. Anything missing either is left alone.
//
// One exception, for a run that names its folders explicitly: a folder whose
// record is still a draft (isPublished false) is eligible, and that record is
// finished in place. Its cover and Complete Book are hosted as usual, then it is
// published. Every field it already has is left untouched. A published record is
// always skipped, and a whole-root run never touches an existing record.
//
// Body (all optional):
//   folders?  — explicit folder numbers to publish; omit to walk the whole root
//   maxBooks? — how many folders to publish in this run (default 8, max 40)
//
// A run stops before the platform's time limit and reports what is left, so it
// is safe to run again: it simply picks up the next unregistered folders.

const PART_BYTES = 32 * 1024 * 1024;
const DEFAULT_MAX_BOOKS = 8;
const MAX_MAX_BOOKS = 40;
// Copying a PDF takes tens of seconds, so a run stops well short of 5 minutes.
const TIME_BUDGET_MS = 190 * 1000;
const FOLDER_NAME = /^(\d{3})_/;

// A title compared the way a reader reads it: case, punctuation and spacing do
// not make two spellings of one title into two different books.
const normTitle = (value: any) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

async function driveList(auth: any, q: string, fields = 'files(id,name,mimeType,size)') {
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
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, { headers: auth });
    if (!res.ok) throw new Error(`Drive list failed (${res.status})`);
    const json = await res.json();
    items.push(...(json.files || []));
    pageToken = json.nextPageToken || null;
  } while (pageToken);
  return items;
}

async function driveText(auth: any, fileId: string) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, { headers: auth });
  return res.ok ? (await res.text()).slice(0, 20000) : '';
}

// The DESCRIPTION block of a KDP metadata file: everything after the heading,
// up to the next ALL-CAPS heading.
function descriptionBlock(text: string) {
  const lines = String(text || '').split(/\r?\n/);
  const start = lines.findIndex((line) => /^DESCRIPTION\s*$/i.test(line.trim()));
  if (start < 0) return '';
  const out: string[] = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^[A-Z][A-Z0-9 /&'’(),.-]{2,}$/.test(line.trim()) && line.trim().length > 3) break;
    out.push(line);
  }
  return out.join('\n').trim();
}

function metaField(text: string, label: string) {
  const match = String(text || '').match(new RegExp(`^${label}:\\s*(.+)$`, 'im'));
  const value = match ? match[1].trim() : '';
  return /leave blank|^\(none\)$/i.test(value) ? '' : value;
}

// The folder's own metadata file, read into the fields the site shows.
async function readMetadata(auth: any, folderId: string) {
  const folders = (await driveList(auth, `'${folderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`))
    .filter((f: any) => /metadata/i.test(f.name));
  let files: any[] = [];
  if (folders.length) files = await driveList(auth, `'${folders[0].id}' in parents and trashed=false`);
  const txt = files.find((f: any) => /kdp-metadata.*\.txt$/i.test(f.name)) || files.find((f: any) => /\.txt$/i.test(f.name));
  const csv = files.find((f: any) => /\.csv$/i.test(f.name));
  const meta: any = {};
  if (txt) {
    const text = await driveText(auth, txt.id);
    meta.title = metaField(text, 'Title');
    meta.subtitle = metaField(text, 'Subtitle');
    meta.description = descriptionBlock(text);
    meta.moral = metaField(text, 'Moral');
    meta.theme = metaField(text, 'Theme');
    const age = text.match(/Reading age:\s*(\d+)\s*[^0-9]+\s*(\d+)/i);
    if (age) {
      meta.age_min = Number(age[1]);
      meta.age_max = Number(age[2]);
    }
    const pages = text.match(/^\s*Pages:\s*(\d+)/im);
    if (pages) meta.pageCount = Number(pages[1]);
  }
  if (csv && (!meta.title || !meta.pageCount)) {
    const rows = (await driveText(auth, csv.id)).split(/\r?\n/);
    const head = (rows[0] || '').split(',');
    const values = (rows[1] || '').split(',');
    const get = (key: string) => {
      const index = head.findIndex((h) => h.trim().toLowerCase() === key);
      return index >= 0 ? String(values[index] || '').trim() : '';
    };
    if (!meta.title) meta.title = get('title');
    if (!meta.pageCount) meta.pageCount = Number(get('page_count')) || undefined;
    const range = get('age_range').match(/(\d+)\s*[^0-9]+\s*(\d+)/);
    if (!meta.age_min && range) {
      meta.age_min = Number(range[1]);
      meta.age_max = Number(range[2]);
    }
  }
  return meta;
}

async function hostPdf(auth: any, fileId: string, fileName: string) {
  const cfg = r2Config();
  const metaRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=size`, {
    headers: auth,
    signal: AbortSignal.timeout(30000),
  });
  if (!metaRes.ok) throw new Error(`Drive lookup failed (${metaRes.status})`);
  const size = Number((await metaRes.json()).size || 0);
  if (!size) throw new Error('Drive file has no size');

  const key = assetKey('printables', fileName);
  const s3 = r2Client();
  const created = await s3.send(new CreateMultipartUploadCommand({ Bucket: cfg.bucket, Key: key, ContentType: 'application/pdf' }));
  const uploadId = created.UploadId;
  try {
    const parts: any[] = [];
    let partNumber = 1;
    for (let start = 0; start < size; start += PART_BYTES) {
      const end = Math.min(start + PART_BYTES, size) - 1;
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: { ...auth, Range: `bytes=${start}-${end}` },
        signal: AbortSignal.timeout(120000),
      });
      if (!res.ok) throw new Error(`Drive range ${start}-${end} failed (${res.status})`);
      const chunk = new Uint8Array(await res.arrayBuffer());
      const uploaded = await s3.send(
        new UploadPartCommand({ Bucket: cfg.bucket, Key: key, UploadId: uploadId, PartNumber: partNumber, Body: chunk })
      );
      parts.push({ ETag: uploaded.ETag, PartNumber: partNumber });
      partNumber += 1;
    }
    await s3.send(
      new CompleteMultipartUploadCommand({ Bucket: cfg.bucket, Key: key, UploadId: uploadId, MultipartUpload: { Parts: parts } })
    );
    return { url: `${cfg.publicDomain}/${key}`, bytes: size };
  } catch (error: any) {
    await s3.send(new AbortMultipartUploadCommand({ Bucket: cfg.bucket, Key: key, UploadId: uploadId })).catch(() => {});
    throw error;
  }
}

async function hostImage(auth: any, file: any) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`, {
    headers: auth,
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`cover download failed (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const type = /\.png$/i.test(file.name) ? 'image/png' : 'image/jpeg';
  const key = assetKey('covers', file.name);
  return uploadPublicAsset(key, bytes, type);
}

// The folder's front cover and finished PDF are chosen by the shared picker in
// shared/driveBookFiles.ts, so every publisher picks the same way.

// A folder is finished only when both halves of the book are in it: the Complete
// Book PDF and a front cover image. Anything else is left alone.
async function isFinished(auth: any, folder: any) {
  const kids = await driveList(auth, `'${folder.id}' in parents and trashed=false`);
  if (!pickPdf(kids)) return false;
  const coverDirs = kids.filter(
    (k: any) => k.mimeType.includes('folder') && /01_Cover|04_Images|low-res|^images/i.test(k.name)
  );
  const images: any[] = [];
  for (const dir of coverDirs) {
    images.push(...(await driveList(auth, `'${dir.id}' in parents and trashed=false`)));
  }
  return Boolean(pickCover(images));
}

// One folder → one book record (and its Complete Book printable). Returns a
// result the caller reports back; a folder with no complete PDF is skipped, and
// a folder with no usable cover is saved as a draft.
async function publishFolder(base44: any, auth: any, folder: any, job: any, index: any = { slugs: new Map(), titles: new Map() }) {
  const number = String(job.folder || folder.name.match(FOLDER_NAME)?.[1] || '').padStart(3, '0');
  const kids = await driveList(auth, `'${folder.id}' in parents and trashed=false`);
  const pdfFile = pickPdf(kids);
  if (!pdfFile) return { folder: number, skipped: 'no Complete Book PDF in the folder' };

  const folders = kids.filter((k: any) => k.mimeType.includes('folder'));
  const coverDirs = folders.filter((k: any) => /01_Cover|04_Images|low-res|^images/i.test(k.name));
  const images: any[] = [];
  for (const dir of coverDirs) {
    images.push(...(await driveList(auth, `'${dir.id}' in parents and trashed=false`)));
  }
  const cover = pickCover(images);

  const meta = await readMetadata(auth, folder.id);
  // The caller may already know which record this folder belongs to (a draft it
  // is finishing), so that record is used instead of looking it up again.
  const existing =
    job.existingBook ||
    (await base44.asServiceRole.entities.Book
      .filter({ folderNumber: number }, { limit: 5 })
      .then((page: any) => (page?.items || [])[0] || null));
  // A title already on the record was curated by hand, so it wins over the
  // folder's own file name.
  const title = existing?.title || meta.title || tidyTitle(folder.name);

  // A new folder whose title is already in the catalogue is a duplicate of a book
  // we already hold, not a new one. It is skipped here, before anything is
  // uploaded or created, and the existing record is named in the report. Checked
  // again here because the folder's metadata title can differ from its own name,
  // and the title is compared as a reader reads it, not only as an address.
  if (!existing) {
    const other = index.slugs.get(slugify(title)) || index.titles.get(normTitle(title)) || null;
    if (other) {
      console.log('publishDriveBooks duplicate skipped', number, title, other.id);
      return {
        folder: number,
        skipped: `duplicate of existing book ${other.catalogNumber || other.id}`,
        duplicateOf: other.id,
        duplicateTitle: other.title || '',
      };
    }
  }

  let coverUrl = existing?.coverImageUrl || '';
  if (cover) coverUrl = await hostImage(auth, cover).catch(() => coverUrl);
  const pdf = await hostPdf(auth, pdfFile.id, pdfFile.name);

  // A title with no front cover is kept as a draft: a published book with an
  // empty cover shows as a blank card in the library.
  const live = Boolean(coverUrl);
  const finishingDraft =
    Boolean(existing) && (existing.isPublished === false || String(existing.status || '') === 'draft');
  // A published record whose Complete Book was never put on the CDN (its folder
  // was named explicitly) is finished in place as well: only its files and the
  // flag that says they are hosted change.
  const finishingMissingPdf =
    Boolean(existing) && !finishingDraft && existing.hasCompletePdf !== true;
  let fields: any = {
    title,
    folderNumber: number,
    sourceFolder: folder.name,
    bookType: job.bookType || existing?.bookType || 'Storybook',
    category: job.category || existing?.category || 'Picture Book',
    price: Number(job.price ?? existing?.price ?? 6.99),
    completePdfUrl: pdf.url,
    hasCompletePdf: true,
    status: live ? 'published' : 'draft',
    isPublished: live,
    language: 'en',
    author: existing?.author || 'Rao Marupudi',
    publicationDate: existing?.publicationDate || new Date().toISOString().slice(0, 10),
  };
  // A book already on the record was written by hand, so finishing its draft
  // keeps its title, subtitle, description, slug, price, page count and age
  // range exactly as they are: only its files and its published state change.
  if (finishingMissingPdf) {
    fields = { sourceFolder: folder.name, completePdfUrl: pdf.url, hasCompletePdf: true };
    if (coverUrl) fields.coverImageUrl = coverUrl;
  } else if (finishingDraft) {
    if (coverUrl) fields.coverImageUrl = coverUrl;
  } else {
    if (coverUrl) fields.coverImageUrl = coverUrl;
    if (meta.subtitle) fields.subtitle = meta.subtitle;
    if (meta.description) {
      fields.description = meta.description;
      fields.short_description = meta.description.split(/(?<=[.!?])\s/)[0].slice(0, 200);
    }
    if (meta.age_min && meta.age_max) {
      fields.age_min = meta.age_min;
      fields.age_max = meta.age_max;
      fields.ageRange = `Ages ${meta.age_min}-${meta.age_max}`;
    }
    if (meta.pageCount) fields.pageCount = meta.pageCount;
    if (meta.moral) fields.lesson_learned = meta.moral;
    if (meta.theme) fields.themes = meta.theme;
    fields.slug = existing?.slug || slugify(title);
  }

  let bookId = existing?.id || '';
  if (bookId) {
    await base44.asServiceRole.entities.Book.update(bookId, fields);
  } else {
    const made = await base44.asServiceRole.entities.Book.create(fields);
    bookId = made.id;
  }

  const printableTitle = `${title} - Complete Book`;
  const found = await base44.asServiceRole.entities.Printable
    .filter({ related_book: bookId, category: 'Complete Books' }, { limit: 10 })
    .then((page: any) => page?.items || []);
  // A book that is already published keeps its Complete Book live, even when its
  // own cover came from the record rather than from the folder.
  const printableLive = finishingMissingPdf ? true : live;
  const printableFields: any = {
    title: printableTitle,
    category: 'Complete Books',
    language: 'English',
    related_book: bookId,
    downloadUrl: pdf.url,
    sortOrder: -1,
    isPublished: printableLive,
    status: printableLive ? 'published' : 'draft',
    show_on_printables_shelf: false,
  };
  if (coverUrl) printableFields.imageUrl = coverUrl;
  if (found.length) await base44.asServiceRole.entities.Printable.update(found[0].id, printableFields);
  else await base44.asServiceRole.entities.Printable.create(printableFields);

  console.log('publishDriveBooks', number, title, pdf.bytes, live ? 'published' : 'draft');
  return {
    folder: number,
    bookId,
    title,
    created: !existing,
    published: live,
    needsCover: !live,
    cover: Boolean(coverUrl),
    coverFrom: cover?.name || null,
    pdf: pdf.url,
    pdfMb: +(pdf.bytes / 1048576).toFixed(1),
    pageCount: meta.pageCount || null,
  };
}

export default async function (req: any) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const explicit = Array.isArray(body?.folders)
      ? body.folders.map((f: any) => String(f?.folder ?? f ?? '').trim()).filter(Boolean)
      : [];
    const requested = Number(body?.maxBooks);
    const maxBooks = Number.isFinite(requested) && requested > 0
      ? Math.min(Math.floor(requested), MAX_MAX_BOOKS)
      : DEFAULT_MAX_BOOKS;
    const jobFor = (folder: any) =>
      (Array.isArray(body?.folders) ? body.folders.find((j: any) => String(j?.folder) === folder.number) : null) || {};

    const cfg = r2Config();
    if (!cfg.bucket || !cfg.publicDomain) return Response.json({ error: 'Asset storage is not configured' }, { status: 500 });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const root = await findIntakeRoot(auth);
    if (!root) return Response.json({ error: 'Intake folder not found' }, { status: 404 });
    const rootKids = await driveList(auth, `'${root.id}' in parents and trashed=false`);

    // The folders to consider: the numbers asked for, or every NNN_ folder in the
    // intake root in number order.
    let candidates: any[] = [];
    if (explicit.length) {
      for (const number of explicit) {
        const padded = String(number).padStart(3, '0');
        let folder = rootKids.find((k: any) => String(k.name).startsWith(`${padded}_`));
        if (!folder) {
          // A handful of folders live in another tree, so a number that is not in
          // the root is looked up by name.
          const elsewhere = await driveList(
            auth,
            `mimeType='application/vnd.google-apps.folder' and trashed=false and name contains '${padded}_'`
          );
          folder = elsewhere.find((k: any) => String(k.name).startsWith(`${padded}_`));
        }
        if (folder) candidates.push(folder);
        else candidates.push({ missing: padded });
      }
    } else {
      candidates = rootKids
        .filter((k: any) => k.mimeType.includes('folder') && FOLDER_NAME.test(String(k.name)))
        .sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
    }

    // A folder that already has a Book record is never looked at again. It is
    // matched on its leading number (folderNumber), on any Book whose sourceFolder
    // starts with the folder's own name, and on the title its name produces, both
    // as an address and as a title: a folder that would duplicate a book the
    // catalogue already holds is that book, not a new one. Whichever field a book
    // was registered under, its folder stays out of every later run.
    const registeredNumbers = new Map<string, any>();
    const registeredFolders: { source: string; book: any }[] = [];
    const registeredSlugs = new Map<string, any>();
    const registeredTitles = new Map<string, any>();
    const books = await base44.asServiceRole.entities.Book
      .filter(
        {},
        {
          fields: [
            'folderNumber',
            'sourceFolder',
            'slug',
            'title',
            'catalogNumber',
            'isPublished',
            'status',
            'hasCompletePdf',
          ],
          limit: 2000,
        }
      )
      .then((page: any) => page?.items || []);
    for (const book of books) {
      const number = String(book.folderNumber || '').trim();
      if (/^\d{1,3}$/.test(number)) registeredNumbers.set(number.padStart(3, '0'), book);
      const source = String(book.sourceFolder || '').trim();
      if (source) registeredFolders.push({ source, book });
      const slug = String(book.slug || '').trim().toLowerCase() || slugify(book.title);
      if (slug && !registeredSlugs.has(slug)) registeredSlugs.set(slug, book);
      const title = normTitle(book.title);
      if (title && !registeredTitles.has(title)) registeredTitles.set(title, book);
    }

    // The record this folder already has, if any, matched in that order.
    const registeredMatch = (folder: any) => {
      const number = String(folder.name).match(FOLDER_NAME)?.[1] || '';
      const byNumber = number ? registeredNumbers.get(String(number).padStart(3, '0')) : null;
      if (byNumber) return byNumber;
      const bySource = registeredFolders.find((row) => row.source.startsWith(String(folder.name)));
      if (bySource) return bySource.book;
      // The title and address this folder's own name would take, already held.
      const title = tidyTitle(String(folder.name));
      return registeredSlugs.get(slugify(title)) || registeredTitles.get(normTitle(title)) || null;
    };

    // A draft is an unfinished book, not a published one. When the folders are
    // named explicitly, a folder whose record is still a draft is eligible, and so
    // is a folder whose record is published but has no Complete Book on the CDN
    // yet (hasCompletePdf not true): both are finished in place. A whole-root run
    // never touches an existing record, and a published record that already has
    // its Complete Book is always skipped.
    const finishExisting = explicit.length > 0;
    const isDraft = (book: any) =>
      Boolean(book) && (book.isPublished === false || String(book.status || '') === 'draft');
    const isMissingPdf = (book: any) => Boolean(book) && book.hasCompletePdf !== true;

    const startedAt = Date.now();
    const outOfTime = () => Date.now() - startedAt > TIME_BUDGET_MS;
    const results: any[] = [];
    let attempted = 0;
    let remaining = 0;
    let skippedRegistered = 0;
    let skippedUnfinished = 0;

    for (const folder of candidates) {
      if (folder.missing) {
        results.push({ folder: folder.missing, skipped: 'folder not found in Drive' });
        continue;
      }
      const number = String(folder.name).match(FOLDER_NAME)?.[1] || '';
      const registered = registeredMatch(folder);
      // Already in the catalogue: never touched again, unless an explicitly named
      // folder's own record is still a draft, or is published without its Complete
      // Book on the CDN, in which case it is finished in place.
      const finishingDraft = Boolean(registered) && finishExisting && isDraft(registered);
      const finishingMissingPdf =
        Boolean(registered) && finishExisting && !isDraft(registered) && isMissingPdf(registered);
      if (registered && !finishingDraft && !finishingMissingPdf) {
        skippedRegistered += 1;
        continue;
      }
      if (attempted >= maxBooks || outOfTime()) {
        remaining += 1;
        continue;
      }
      // Half a book is not a book: it needs its Complete Book PDF and a cover.
      if (!(await isFinished(auth, folder))) {
        skippedUnfinished += 1;
        results.push({ folder: number, skipped: 'no Complete Book PDF or no front cover' });
        continue;
      }
      attempted += 1;
      try {
        results.push(
          await publishFolder(
            base44,
            auth,
            folder,
            { folder: number, ...jobFor({ number }), existingBook: registered || null },
            { slugs: registeredSlugs, titles: registeredTitles }
          )
        );
      } catch (error: any) {
        console.error('publishDriveBooks folder failed', number, error?.message);
        results.push({ folder: number, error: error?.message || 'failed' });
      }
    }

    const published = results.filter((r) => r.published).length;
    const drafts = results.filter((r) => r.needsCover).length;
    const failed = results.filter((r) => r.error).length;
    console.log('publishDriveBooks run', {
      scanned: candidates.length,
      skippedRegistered,
      skippedUnfinished,
      attempted,
      published,
      drafts,
      failed,
      remaining,
    });

    return Response.json({
      ok: true,
      scanned: candidates.length,
      alreadyPublished: skippedRegistered,
      skippedRegistered,
      skippedUnfinished,
      attempted,
      published,
      drafts,
      failed,
      remaining,
      finished: remaining === 0,
      results,
    });
  } catch (error) {
    return internalError(error, 'publishDriveBooks');
  }
}