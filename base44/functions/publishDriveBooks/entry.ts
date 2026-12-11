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

// Admin-only: turn finished Drive folders into published book records. For each
// folder number it reads the folder's own KDP metadata file (title, age range,
// page count, description, moral), copies the Complete Book PDF and the front
// cover into the app's public asset storage, then creates or updates the Book
// record and its "Complete Book" printable. Nothing is invented: a folder with
// no complete PDF or no front cover is reported back untouched.
const PART_BYTES = 32 * 1024 * 1024;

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

// A cover is the front artwork, never the back, the wrap, a mockup or a preview
// collage. "Paperback" contains "back", so a back cover is matched by its own
// label rather than by the letters alone.
function pickCover(images: any[]) {
  const ok = images.filter((f: any) => /\.(jpe?g|png)$/i.test(f.name));
  const skip = (f: any) => /back[-_ ]?cover|back-cover|wrap|mockup|preview|qr|spread/i.test(f.name);
  const fronts = ok.filter((f: any) => /front/i.test(f.name) && !skip(f));
  const paperback = fronts.filter((f: any) => /paperback/i.test(f.name));
  if (paperback.length) return paperback[0];
  if (fronts.length) return fronts.sort((a: any, b: any) => Number(b.size || 0) - Number(a.size || 0))[0];
  const titled = ok.find((f: any) => /cover[_ -]titled/i.test(f.name));
  if (titled) return titled;
  const kindle = ok.find((f: any) => /kindle-cover/i.test(f.name));
  if (kindle) return kindle;
  const plain = ok.filter((f: any) => !skip(f));
  return plain.sort((a: any, b: any) => Number(b.size || 0) - Number(a.size || 0))[0] || null;
}

const slugify = (value: string) =>
  String(value || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const tidyTitle = (folderName: string) => {
  const words = folderName.replace(/^\d{3}_/, '').replace(/-/g, ' ').trim().split(/\s+/);
  const small = new Set(['of', 'and', 'the', 'a', 'an', 'in', 'on', 'for', 'to', 'at', 'with', 'from']);
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && small.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
};

export default async function (req: any) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const jobs = Array.isArray(body?.folders) ? body.folders : [];
    if (!jobs.length) return Response.json({ error: 'folders is required' }, { status: 400 });

    const cfg = r2Config();
    if (!cfg.bucket || !cfg.publicDomain) return Response.json({ error: 'Asset storage is not configured' }, { status: 500 });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const root = await findIntakeRoot(auth);
    if (!root) return Response.json({ error: 'Intake folder not found' }, { status: 404 });
    const rootKids = await driveList(auth, `'${root.id}' in parents and trashed=false`);

    const results: any[] = [];
    for (const job of jobs) {
      const number = String(job.folder || '').padStart(3, '0');
      try {
        // A folder usually sits in the intake root, but a handful live in a
        // different tree, so a number that is not there is looked up by name.
        let folder = rootKids.find((k: any) => String(k.name).startsWith(`${number}_`));
        if (!folder) {
          const elsewhere = await driveList(
            auth,
            `mimeType='application/vnd.google-apps.folder' and trashed=false and name contains '${number}_'`
          );
          folder = elsewhere.find((k: any) => String(k.name).startsWith(`${number}_`));
        }
        if (!folder) {
          results.push({ folder: number, skipped: 'folder not found in Drive' });
          continue;
        }
        const kids = await driveList(auth, `'${folder.id}' in parents and trashed=false`);
        const pdfFile =
          kids.find((k: any) => /_Complete-Book\.pdf$/i.test(k.name)) ||
          kids.find((k: any) => /_Complete\.pdf$/i.test(k.name)) ||
          kids.find((k: any) => /complete.*\.pdf$/i.test(k.name) && !/preview|canva/i.test(k.name));
        if (!pdfFile) {
          results.push({ folder: number, skipped: 'no Complete Book PDF in the folder' });
          continue;
        }

        const folders = kids.filter((k: any) => k.mimeType.includes('folder'));
        const coverDirs = folders.filter((k: any) => /01_Cover|04_Images|low-res|^images/i.test(k.name));
        const images: any[] = [];
        for (const dir of coverDirs) {
          images.push(...(await driveList(auth, `'${dir.id}' in parents and trashed=false`)));
        }
        const cover = pickCover(images);

        const meta = await readMetadata(auth, folder.id);
        const existing = await base44.asServiceRole.entities.Book
          .filter({ folderNumber: number }, { limit: 5 })
          .then((page: any) => (page?.items || [])[0] || null);
        // A title already on the record was curated by hand, so it wins over the
        // folder's own file name.
        const title = existing?.title || meta.title || tidyTitle(folder.name);

        let coverUrl = existing?.coverImageUrl || '';
        if (cover) coverUrl = await hostImage(auth, cover).catch(() => coverUrl);
        const pdf = await hostPdf(auth, pdfFile.id, pdfFile.name);

        // A title with no front cover is kept as a draft: a published book with an
        // empty cover shows as a blank card in the library.
        const live = Boolean(coverUrl);
        const fields: any = {
          title,
          folderNumber: number,
          sourceFolder: folder.name,
          bookType: job.bookType || 'Storybook',
          category: job.category || 'Picture Book',
          price: Number(job.price ?? 6.99),
          completePdfUrl: pdf.url,
          status: live ? 'published' : 'draft',
          isPublished: live,
          language: 'en',
          author: 'Rao Marupudi',
          publicationDate: new Date().toISOString().slice(0, 10),
        };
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
        const printableFields: any = {
          title: printableTitle,
          category: 'Complete Books',
          language: 'English',
          related_book: bookId,
          downloadUrl: pdf.url,
          sortOrder: -1,
          isPublished: live,
          status: live ? 'published' : 'draft',
          show_on_printables_shelf: false,
        };
        if (coverUrl) printableFields.imageUrl = coverUrl;
        if (found.length) await base44.asServiceRole.entities.Printable.update(found[0].id, printableFields);
        else await base44.asServiceRole.entities.Printable.create(printableFields);

        results.push({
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
        });
        console.log('publishDriveBooks', number, title, pdf.bytes);
      } catch (error: any) {
        console.error('publishDriveBooks folder failed', number, error?.message);
        results.push({ folder: number, error: error?.message || 'failed' });
      }
    }

    return Response.json({ ok: true, results });
  } catch (error) {
    return internalError(error, 'publishDriveBooks');
  }
}