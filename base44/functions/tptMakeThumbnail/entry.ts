import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import jpeg from 'npm:jpeg-js@0.4.4';
import { decodePng, encodePng, isPng } from './pngCodec.ts';
import { internalError } from '../../shared/internalError.ts';

// Admin-only: makes each listing's 1000x1000 square cover thumbnail from the
// printable's own preview image (centre crop, then area-average down), stores it
// and writes thumbnail_square_url. No image, no file: the record is reported back
// untouched rather than given a made-up URL.
const SIZE = 1000;
const MAX_PER_CALL = 30;

async function decodeImage(bytes) {
  if (isPng(bytes)) return decodePng(bytes);
  const img = jpeg.decode(Buffer.from(bytes), { useTArray: true });
  return { data: img.data, width: img.width, height: img.height };
}

// Centre-cropped square, then averaged down to SIZE x SIZE.
function squareThumbnail({ data, width, height }) {
  const out = new Uint8Array(SIZE * SIZE * 4);
  const side = Math.min(width, height);
  const x0 = Math.floor((width - side) / 2);
  const y0 = Math.floor((height - side) / 2);
  const stepX = side / SIZE;
  const stepY = side / SIZE;

  for (let ty = 0; ty < SIZE; ty += 1) {
    const syStart = y0 + Math.floor(ty * stepY);
    const syEnd = Math.max(syStart + 1, y0 + Math.floor((ty + 1) * stepY));
    for (let tx = 0; tx < SIZE; tx += 1) {
      const sxStart = x0 + Math.floor(tx * stepX);
      const sxEnd = Math.max(sxStart + 1, x0 + Math.floor((tx + 1) * stepX));
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      for (let sy = syStart; sy < Math.min(syEnd, y0 + side); sy += 1) {
        for (let sx = sxStart; sx < Math.min(sxEnd, x0 + side); sx += 1) {
          const i = (sy * width + sx) * 4;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count += 1;
        }
      }
      const o = (ty * SIZE + tx) * 4;
      out[o] = count ? Math.round(r / count) : 255;
      out[o + 1] = count ? Math.round(g / count) : 255;
      out[o + 2] = count ? Math.round(b / count) : 255;
      out[o + 3] = 255;
    }
  }
  return encodePng(out, SIZE, SIZE);
}

async function buildThumbnail(base44, record) {
  const source = record.preview_image;
  if (!source) return { skipped: 'no preview image' };

  const res = await fetch(source, { signal: AbortSignal.timeout(25000) });
  if (!res.ok) return { skipped: `image returned ${res.status}` };
  const bytes = new Uint8Array(await res.arrayBuffer());
  const decoded = await decodeImage(bytes);
  if (!decoded.width || !decoded.height) return { skipped: 'image could not be read' };

  const png = squareThumbnail(decoded);
  const file = new File([png], `${record.slug || record.id}-square.png`, { type: 'image/png' });
  const { file_url } = await base44.asServiceRole.integrations.Core.UploadPublicFile({ file });
  return { url: file_url, from: `${decoded.width}x${decoded.height}` };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const entities = base44.asServiceRole.entities.SafetyPrintable;

    let records = [];
    if (Array.isArray(body.ids) && body.ids.length) {
      records = (await entities.filter({ id: { $in: body.ids.slice(0, MAX_PER_CALL) } })) || [];
    } else {
      const all = (await entities.list('created_date', 500)) || [];
      records = all
        .filter((r) => r.preview_image && !r.thumbnail_square_url)
        .slice(0, Math.min(Number(body.limit) || 4, MAX_PER_CALL));
    }
    if (!records.length) return Response.json({ ok: true, built: 0, results: [] });

    const results = [];
    for (let i = 0; i < records.length; i += 3) {
      const batch = records.slice(i, i + 3);
      const settled = await Promise.allSettled(
        batch.map(async (record) => {
          const built = await buildThumbnail(base44, record);
          if (built.url) await entities.update(record.id, { thumbnail_square_url: built.url });
          return { id: record.id, title: record.title, ...built };
        })
      );
      settled.forEach((entry, index) => {
        const record = batch[index];
        if (entry.status === 'fulfilled') {
          results.push(entry.value);
        } else {
          console.error('thumbnail failed', record.id, entry.reason?.message);
          results.push({
            id: record.id,
            title: record.title,
            skipped: entry.reason?.message || 'failed',
          });
        }
      });
    }

    const built = results.filter((r) => r.url).length;
    console.log('tptMakeThumbnail', { built, attempted: results.length });
    return Response.json({ ok: true, built, results });
  } catch (error) {
    console.error('tptMakeThumbnail failed', error);
    return internalError(error, 'tptMakeThumbnail');
  }
}