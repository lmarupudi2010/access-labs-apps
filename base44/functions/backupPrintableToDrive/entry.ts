import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';

// Copies one activity sheet into a dedicated Google Drive folder.
//
// Called by the "Printable Drive Backup" workflow when a Printable is created or
// updated, and can be run by an admin to back-fill an older sheet. The call is
// idempotent: a sheet with no file yet is skipped, and a sheet already backed up
// is skipped, so re-runs never duplicate the folder or the file.
//
// Google Drive access is builder-owned (shared connector), so the folder and the
// copied file both belong to the app's own Drive account.

const FOLDER_NAME = 'Access Labs Apps - Activity Sheets';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

const EXT_BY_TYPE = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'application/zip': '.zip',
};

function authHeaders(accessToken) {
  return { Authorization: `Bearer ${accessToken}` };
}

// Find the backup folder by name, creating it on first use. With the drive.file
// scope the app only sees files it created, which is exactly this folder.
async function ensureFolder(headers) {
  const query = encodeURIComponent(
    `name = '${FOLDER_NAME.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetch(
    `${DRIVE_API}/files?q=${query}&fields=files(id,name)&pageSize=1&spaces=drive`,
    { headers, signal: AbortSignal.timeout(15000) }
  );
  if (searchRes.ok) {
    const found = await searchRes.json().catch(() => ({}));
    const existing = (found.files || [])[0];
    if (existing) return existing.id;
  }

  const createRes = await fetch(`${DRIVE_API}/files?fields=id,name`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
    signal: AbortSignal.timeout(15000),
  });
  const created = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !created.id) {
    throw new Error(`Could not open the Drive folder (${createRes.status}): ${JSON.stringify(created).slice(0, 300)}`);
  }
  return created.id;
}

function safeFileName(printable, contentType, sourceUrl) {
  const base = (printable.title || printable.slug || 'activity-sheet')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  let ext = EXT_BY_TYPE[(contentType || '').split(';')[0].trim().toLowerCase()];
  if (!ext) {
    const urlExt = (sourceUrl || '').split('?')[0].match(/\.[a-z0-9]{2,5}$/i);
    ext = urlExt ? urlExt[0].toLowerCase() : '.pdf';
  }
  const stamp = '';
  return `${base}${stamp}${ext}`;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const printableId = body.printableId || body.printable_id || (body.data && body.data.id);

    if (!printableId) {
      return Response.json({ error: 'printableId is required' }, { status: 400 });
    }

    // The endpoint is public, so only an admin (or the platform calling on the
    // workflow creator's behalf, which resolves to an admin) may run it.
    if (!(await isPlatformAuthorized(req, base44))) {
      console.error('[backupPrintableToDrive] unauthorized caller');
      return Response.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const printable = await base44.asServiceRole.entities.Printable.get(printableId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!printable) return Response.json({ error: 'Not found' }, { status: 404 });

    if (!printable.downloadUrl) return Response.json({ status: 'skipped', reason: 'no_file' });
    if (printable.drive_file_id) {
      return Response.json({ status: 'skipped', reason: 'already_backed_up', fileId: printable.drive_file_id });
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    if (!accessToken) throw new Error('Google Drive is not connected');
    const headers = authHeaders(accessToken);

    const folderId = await ensureFolder(headers);

    const fileRes = await fetch(printable.downloadUrl, { signal: AbortSignal.timeout(60000) });
    if (!fileRes.ok) {
      throw new Error(`Could not read the sheet file (${fileRes.status})`);
    }
    const contentType = fileRes.headers.get('content-type') || 'application/pdf';
    const bytes = new Uint8Array(await fileRes.arrayBuffer());
    if (bytes.length === 0) throw new Error('The sheet file is empty');

    const fileName = safeFileName(printable, contentType, printable.downloadUrl);

    // Multipart upload: file metadata plus the bytes in one request.
    const boundary = `b44drive${crypto.randomUUID()}`;
    const encoder = new TextEncoder();
    const metadata = JSON.stringify({ name: fileName, parents: [folderId], mimeType: contentType });
    const head = encoder.encode(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
        `--${boundary}\r\nContent-Type: ${contentType}\r\n\r\n`
    );
    const tail = encoder.encode(`\r\n--${boundary}--`);
    const payload = new Uint8Array(head.length + bytes.length + tail.length);
    payload.set(head, 0);
    payload.set(bytes, head.length);
    payload.set(tail, head.length + bytes.length);

    const uploadRes = await fetch(
      `${UPLOAD_API}/files?uploadType=multipart&fields=id,name,webViewLink`,
      {
        method: 'POST',
        headers: { ...headers, 'Content-Type': `multipart/related; boundary=${boundary}` },
        body: payload,
        signal: AbortSignal.timeout(120000),
      }
    );
    const uploaded = await uploadRes.json().catch(() => ({}));
    if (!uploadRes.ok || !uploaded.id) {
      console.error('[backupPrintableToDrive] upload failed', uploadRes.status, uploaded);
      throw new Error(`Drive upload failed (${uploadRes.status})`);
    }

    const driveUrl = uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`;
    const backedUpAt = new Date().toISOString();
    await base44.asServiceRole.entities.Printable.update(printableId, {
      drive_file_id: uploaded.id,
      drive_backup_url: driveUrl,
      drive_backed_up_at: backedUpAt,
    });

    console.log('[backupPrintableToDrive] backed up', printableId, uploaded.name, folderId);
    return Response.json({
      status: 'backed_up',
      fileId: uploaded.id,
      fileName: uploaded.name,
      folderId,
      driveUrl,
      backedUpAt,
    });
  } catch (error) {
    console.error('[backupPrintableToDrive] failed', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}