import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { PDFDocument } from 'npm:pdf-lib@1.17.1';
import { internalError } from '../../shared/internalError.ts';

// Admin-only: copy files from the owner's Google Drive into public app storage.
// One call takes a small batch and returns each file's public URL, byte size and
// page count, so records can then be pointed at the stored copy.
// Read-only on Drive: nothing is created, moved or re-shared there.
const MAX_FILES = 12;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const files = Array.isArray(body.files) ? body.files.slice(0, MAX_FILES) : [];
    if (!files.length) return Response.json({ error: 'files is required' }, { status: 400 });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const results = [];

    for (const item of files) {
      const driveFileId = String(item?.driveFileId || '').trim();
      const fileName = String(item?.fileName || '').trim() || `${driveFileId}.pdf`;
      if (!driveFileId) {
        results.push({ driveFileId, error: 'missing driveFileId' });
        continue;
      }
      try {
        const driveRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media`,
          { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(240000) }
        );
        if (!driveRes.ok) {
          const detail = await driveRes.text().catch(() => '');
          console.error('publishDriveFiles drive failed', {
            driveFileId,
            status: driveRes.status,
            detail: detail.slice(0, 200),
          });
          results.push({
            driveFileId,
            error: `Drive download failed (${driveRes.status})`,
            detail: detail.slice(0, 200),
          });
          continue;
        }

        const bytes = new Uint8Array(await driveRes.arrayBuffer());
        let pageCount = null;
        try {
          const parsed = await PDFDocument.load(bytes, { ignoreEncryption: true });
          pageCount = parsed.getPageCount();
        } catch {
          pageCount = null;
        }

        const { file_url } = await base44.asServiceRole.integrations.Core.UploadPublicFile({
          file: new File([bytes], fileName, { type: 'application/pdf' }),
        });
        if (!file_url) {
          results.push({ driveFileId, error: 'Upload returned no file URL' });
          continue;
        }

        results.push({ driveFileId, fileName, url: file_url, bytes: bytes.length, pageCount });
        console.log('publishDriveFiles stored', {
          driveFileId,
          fileName,
          bytes: bytes.length,
          pageCount,
        });
      } catch (error) {
        console.error('publishDriveFiles item failed', driveFileId, error?.message);
        results.push({ driveFileId, error: error?.message || 'failed' });
      }
    }

    return Response.json({ ok: true, results });
  } catch (error) {
    return internalError(error, 'publishDriveFiles');
  }
}