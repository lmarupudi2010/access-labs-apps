import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from 'npm:@aws-sdk/client-s3@3.700.0';
import { assetKey, r2Client, r2Config } from '../../shared/r2Storage.ts';

// Admin-only: copy one large PDF from the owner's Google Drive into the app's own
// asset storage and return its public URL. The file is fetched from Drive and
// uploaded in 8 MB parts, so a print-ready book of ~100 MB never has to sit in
// memory as one buffer.
const PART_BYTES = 8 * 1024 * 1024;

export default async function (req) {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth
    .me()
    .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const driveFileId = String(body.driveFileId || '').trim();
  const fileName = String(body.fileName || '').trim() || `${driveFileId}.pdf`;
  if (!driveFileId) return Response.json({ error: 'driveFileId is required' }, { status: 400 });

  const cfg = r2Config();
  if (!cfg.accountId || !cfg.accessKeyId || !cfg.secretAccessKey || !cfg.bucket || !cfg.publicDomain) {
    return Response.json({ error: 'Asset storage is not configured' }, { status: 500 });
  }

  const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
  const driveBase = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}`;

  const metaRes = await fetch(`${driveBase}?fields=size`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(30000),
  });
  if (!metaRes.ok) {
    console.error('hostDrivePdf metadata failed', driveFileId, metaRes.status);
    return Response.json({ error: `Drive lookup failed (${metaRes.status})` }, { status: 502 });
  }
  const size = Number((await metaRes.json()).size || 0);
  if (!size) return Response.json({ error: 'Drive file has no size' }, { status: 422 });

  const key = assetKey('printables', fileName);
  const s3 = r2Client();
  let uploadId = '';
  try {
    const created = await s3.send(
      new CreateMultipartUploadCommand({ Bucket: cfg.bucket, Key: key, ContentType: 'application/pdf' })
    );
    uploadId = created.UploadId;

    const parts = [];
    let partNumber = 1;
    for (let start = 0; start < size; start += PART_BYTES) {
      const end = Math.min(start + PART_BYTES, size) - 1;
      const res = await fetch(driveBase + '?alt=media', {
        headers: { Authorization: `Bearer ${accessToken}`, Range: `bytes=${start}-${end}` },
        signal: AbortSignal.timeout(120000),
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

    const url = `${cfg.publicDomain}/${key}`;
    console.log('hostDrivePdf stored', { driveFileId, fileName, size, parts: parts.length });
    return Response.json({ ok: true, fileName, url, bytes: size });
  } catch (error) {
    if (uploadId) {
      await s3
        .send(new AbortMultipartUploadCommand({ Bucket: cfg.bucket, Key: key, UploadId: uploadId }))
        .catch(() => {});
    }
    console.error('hostDrivePdf failed', error?.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}