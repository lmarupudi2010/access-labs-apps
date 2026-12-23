// Drive intake helpers shared by the two publishers: the batch publisher
// (publishDriveBooks) and the named-number publisher (publishIntakeBooks). One
// copy, so both read a folder, choose its files and copy them the same way.

import {
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from 'npm:@aws-sdk/client-s3@3.700.0';
import { assetKey, r2Client, r2Config, uploadPublicAsset } from './r2Storage.ts';

const PART_BYTES = 32 * 1024 * 1024;

// A title compared the way a reader reads it: case, punctuation and spacing do
// not make two spellings of one title into two different books.
export const normTitle = (value: any) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export async function driveList(auth: any, q: string, fields = 'files(id,name,mimeType,size)') {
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

export async function driveText(auth: any, fileId: string) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, { headers: auth });
  return res.ok ? (await res.text()).slice(0, 20000) : '';
}

// The DESCRIPTION block of a KDP metadata file: everything after the heading,
// up to the next ALL-CAPS heading.
export function descriptionBlock(text: string) {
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

export function metaField(text: string, label: string) {
  const match = String(text || '').match(new RegExp(`^${label}:\\s*(.+)$`, 'im'));
  const value = match ? match[1].trim() : '';
  return /leave blank|^\(none\)$/i.test(value) ? '' : value;
}

// The folder's own metadata file, read into the fields the site shows.
export async function readMetadata(auth: any, folderId: string) {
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

export async function hostPdf(auth: any, fileId: string, fileName: string) {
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

export async function hostImage(auth: any, file: any) {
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