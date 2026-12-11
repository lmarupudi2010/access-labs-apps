// Cloudflare R2 asset storage for the Drive intake pipeline (01_Cover … 06_QA).
//
// One S3-compatible AWS client, built lazily inside each call so a missing
// secret can never crash a function's boot.
//   * public assets (page illustrations, narration clips, web covers) return
//     the CDN url readers render directly;
//   * private assets (interior/cover PDFs, master audio) return an
//     `r2private://<key>` reference stored on the record and resolved to a
//     short-lived presigned url on demand via getPresignedPdfUrl /
//     signPrivateFileRef.
// Files stored before this migration keep working: signPrivateFileRef falls
// back to the app's own private storage for any non-R2 reference.
//
// The SDK's default Node HTTP handler never completes a request in this
// runtime (the worker is killed instead of raising), so every client is built
// with a fetch-based request handler.

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from 'npm:@aws-sdk/client-s3@3.700.0';
import { getSignedUrl } from 'npm:@aws-sdk/s3-request-presigner@3.700.0';
import { secrets } from 'base44:runtime';

export const R2_PRIVATE_PREFIX = 'r2private://';

// Every key this app writes lives under one root, so the bucket can hold other
// content without collisions.
const KEY_ROOT = 'intake';

// Runs every S3 request through the runtime's own fetch instead of node:http.
const fetchHandler = {
  async handle(request) {
    const url = new URL(
      `${request.protocol}//${request.hostname}${request.port ? ':' + request.port : ''}${request.path}`
    );
    const query = request.query || {};
    for (const k of Object.keys(query)) {
      const v = query[k];
      if (Array.isArray(v)) v.forEach((item) => item != null && url.searchParams.append(k, String(item)));
      else if (v != null) url.searchParams.append(k, String(v));
    }
    let body = request.body;
    if (body && typeof body.getReader === 'function') {
      const chunks = [];
      const reader = body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(value);
      }
      const size = chunks.reduce((n, c) => n + c.length, 0);
      const joined = new Uint8Array(size);
      let at = 0;
      for (const c of chunks) { joined.set(c, at); at += c.length; }
      body = joined;
    }
    const res = await fetch(url, {
      method: request.method,
      headers: request.headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : body,
    });
    return {
      response: {
        statusCode: res.status,
        reason: res.statusText,
        headers: Object.fromEntries(res.headers),
        body: res.body,
      },
    };
  },
};

function config() {
  return {
    accountId: secrets.get('R2_ACCOUNT_ID'),
    accessKeyId: secrets.get('R2_ACCESS_KEY_ID'),
    secretAccessKey: secrets.get('R2_SECRET_ACCESS_KEY'),
    bucket: secrets.get('R2_BUCKET_NAME'),
    publicDomain: String(secrets.get('R2_PUBLIC_DOMAIN') || '').replace(/\/+$/, ''),
  };
}

// Exported so a function that must stream a large file in parts (multipart
// upload) can reuse the same client and configuration.
export function r2Client() {
  return client();
}

export function r2Config() {
  return config();
}

function client() {
  const c = config();
  return new S3Client({
    region: 'auto',
    endpoint: `https://${c.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    requestHandler: fetchHandler,
  });
}

// Build a url-safe key from path parts: intake/books/<title>/<folder>/<file>.
// Callers may pass either the raw parts or a key that already has the root, so
// the root segment is never repeated.
export function assetKey(...parts) {
  const text = parts
    .map((p) => String(p == null ? '' : p).trim())
    .filter((p) => p.length > 0)
    .join('/');
  const rooted = text === KEY_ROOT || text.startsWith(`${KEY_ROOT}/`) ? text : `${KEY_ROOT}/${text}`;
  return rooted
    .replace(/\s+/g, '-')
    .replace(/[^A-Za-z0-9._/-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/\/{2,}/g, '/')
    .replace(/^\/+|\/+$/g, '');
}

function toBody(buffer) {
  if (buffer instanceof Uint8Array) return buffer;
  if (typeof Blob !== 'undefined' && buffer instanceof Blob) return buffer;
  if (buffer instanceof ArrayBuffer) return new Uint8Array(buffer);
  if (ArrayBuffer.isView(buffer)) return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  return buffer;
}

async function put(key, buffer, contentType) {
  const c = config();
  if (!c.accountId || !c.accessKeyId || !c.secretAccessKey || !c.bucket) {
    throw new Error('R2 storage is not configured');
  }
  const body = toBody(buffer);
  if (!body) throw new Error('Nothing to upload to R2');
  const clean = assetKey(key);
  await client().send(
    new PutObjectCommand({
      Bucket: c.bucket,
      Key: clean,
      Body: body,
      ContentType: contentType || 'application/octet-stream',
    })
  );
  return { key: clean, publicDomain: c.publicDomain };
}

// Public asset → the permanent CDN url stored on BookPage.illustrationUrl /
// narrationUrl and Book.coverImageUrl.
export async function uploadPublicAsset(key, buffer, contentType) {
  const out = await put(key, buffer, contentType);
  if (!out.publicDomain) throw new Error('R2_PUBLIC_DOMAIN is not configured');
  return `${out.publicDomain}/${out.key}`;
}

// Private asset (protected PDFs, master audio) → a storable reference that is
// never a public url; sign it with getPresignedPdfUrl when it must be opened.
export async function uploadPrivateAsset(key, buffer, contentType) {
  const out = await put(key, buffer, contentType);
  return `${R2_PRIVATE_PREFIX}${out.key}`;
}

// Copy a remote file straight into private storage, in parts, so a file far
// larger than the runtime's memory can still be stored. The source must honour
// byte ranges, as an R2, Drive or CDN file does. Returns the storable reference.
const PART_BYTES = 8 * 1024 * 1024;

export async function uploadPrivateAssetFromUrl(key, url, contentType, size) {
  const c = config();
  if (!c.accountId || !c.accessKeyId || !c.secretAccessKey || !c.bucket) {
    throw new Error('R2 storage is not configured');
  }
  if (!size || size <= 0) throw new Error('No size to copy in parts');
  const clean = assetKey(key);
  const s3 = client();
  const created = await s3.send(
    new CreateMultipartUploadCommand({ Bucket: c.bucket, Key: clean, ContentType: contentType })
  );
  const uploadId = created.UploadId;
  const parts = [];
  try {
    let partNumber = 1;
    for (let start = 0; start < size; start += PART_BYTES) {
      const end = Math.min(start + PART_BYTES, size) - 1;
      const res = await fetch(url, {
        headers: { Range: `bytes=${start}-${end}` },
        signal: AbortSignal.timeout(180000),
      });
      if (res.status !== 206) throw new Error(`source did not return a byte range (${res.status})`);
      const chunk = new Uint8Array(await res.arrayBuffer());
      if (!chunk.length) throw new Error('source returned an empty part');
      const uploaded = await s3.send(
        new UploadPartCommand({
          Bucket: c.bucket,
          Key: clean,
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
        Bucket: c.bucket,
        Key: clean,
        UploadId: uploadId,
        MultipartUpload: { Parts: parts },
      })
    );
    return `${R2_PRIVATE_PREFIX}${clean}`;
  } catch (error) {
    await s3
      .send(new AbortMultipartUploadCommand({ Bucket: c.bucket, Key: clean, UploadId: uploadId }))
      .catch(() => {});
    throw error;
  }
}

export function isR2PrivateRef(value) {
  return typeof value === 'string' && value.startsWith(R2_PRIVATE_PREFIX);
}

export function r2KeyFrom(ref) {
  const value = String(ref || '');
  return isR2PrivateRef(value) ? value.slice(R2_PRIVATE_PREFIX.length) : value;
}

// Short-lived presigned read url for a private asset (accepts either the raw
// key or the stored `r2private://` reference).
export async function getPresignedPdfUrl(key, expiresInSeconds = 3600) {
  const c = config();
  if (!c.accountId || !c.accessKeyId || !c.secretAccessKey || !c.bucket) {
    throw new Error('R2 storage is not configured');
  }
  const clean = r2KeyFrom(key);
  if (!clean) throw new Error('No R2 key to sign');
  return await getSignedUrl(
    client(),
    new GetObjectCommand({ Bucket: c.bucket, Key: clean }),
    { expiresIn: expiresInSeconds }
  );
}

// Sign any stored private file reference: R2-backed files are presigned from
// R2, anything stored before the migration keeps using the app's own private
// storage. Returns null when the file cannot be signed.
export async function signPrivateFileRef(base44, ref, expiresInSeconds = 3600) {
  if (!ref) return null;
  if (isR2PrivateRef(ref)) {
    try {
      return await getPresignedPdfUrl(ref, expiresInSeconds);
    } catch {
      return null;
    }
  }
  try {
    const out = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
      file_uri: ref,
      expires_in: expiresInSeconds,
    });
    return (out && out.signed_url) || null;
  } catch {
    return null;
  }
}