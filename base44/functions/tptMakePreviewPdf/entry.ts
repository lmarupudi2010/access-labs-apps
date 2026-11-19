import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { PDFDocument, StandardFonts, degrees, rgb } from 'npm:pdf-lib@1.17.1';
import { internalError } from '../../shared/internalError.ts';

// Admin-only: builds each listing's 3-page watermarked preview PDF from the
// first three pages of the printable's own colour PDF, stores it, and writes the
// URL to preview_pdf_url. A printable whose source cannot be read is reported
// back untouched, never given a placeholder URL.
//
//   { ids: ["..."] }  build those records
//   { limit: 3 }      build the next few records that have no preview yet
const MAX_PER_CALL = 30;

async function buildPreview(base44, record) {
  const source = record.pdf_letter_colour || record.pdf_a4_colour;
  if (!source) return { skipped: 'no colour PDF' };

  const res = await fetch(source, { signal: AbortSignal.timeout(25000) });
  if (!res.ok) return { skipped: `source returned ${res.status}` };
  const bytes = new Uint8Array(await res.arrayBuffer());

  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  if (!total) return { skipped: 'source has no pages' };

  const out = await PDFDocument.create();
  const take = Math.min(3, total);
  const copied = await out.copyPages(src, Array.from({ length: take }, (_, i) => i));
  copied.forEach((page) => out.addPage(page));

  const font = await out.embedFont(StandardFonts.HelveticaBold);
  out.getPages().forEach((page) => {
    const { width, height } = page.getSize();
    const size = Math.max(36, Math.min(width, height) / 7);
    const text = 'Preview';
    const textWidth = font.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: (width - textWidth * 0.72) / 2,
      y: height / 2 - size / 2,
      size,
      font,
      color: rgb(0.35, 0.35, 0.35),
      opacity: 0.22,
      rotate: degrees(45),
    });
    page.drawText('Preview', {
      x: 24,
      y: 18,
      size: 10,
      font,
      color: rgb(0.35, 0.35, 0.35),
      opacity: 0.7,
    });

    // A small, quiet brand mark in the opposite corner: present on every page,
    // light enough to sit under the sheet's own content.
    const mark = 'Access Labs';
    const markSize = 8;
    page.drawText(mark, {
      x: width - font.widthOfTextAtSize(mark, markSize) - 24,
      y: 18,
      size: markSize,
      font,
      color: rgb(0.35, 0.35, 0.35),
      opacity: 0.55,
    });
  });
  out.setTitle(`${record.title || 'Printable'} - Preview`);

  const outBytes = await out.save();
  const file = new File([outBytes], `${record.slug || record.id}-preview.pdf`, {
    type: 'application/pdf',
  });
  const { file_url } = await base44.asServiceRole.integrations.Core.UploadPublicFile({ file });
  return { url: file_url, pages: take, of: total };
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
      // `rebuild: true` refreshes previews that already exist, so a change to
      // the watermark reaches every printable rather than only the new ones.
      records = all
        .filter((r) => body.rebuild === true || !r.preview_pdf_url)
        .slice(0, Math.min(Number(body.limit) || 3, MAX_PER_CALL));
    }
    if (!records.length) return Response.json({ ok: true, built: 0, results: [] });

    const results = [];
    for (let i = 0; i < records.length; i += 3) {
      const batch = records.slice(i, i + 3);
      const settled = await Promise.allSettled(
        batch.map(async (record) => {
          const built = await buildPreview(base44, record);
          if (built.url) await entities.update(record.id, { preview_pdf_url: built.url });
          return { id: record.id, title: record.title, ...built };
        })
      );
      settled.forEach((entry, index) => {
        const record = batch[index];
        if (entry.status === 'fulfilled') {
          results.push(entry.value);
        } else {
          console.error('preview failed', record.id, entry.reason?.message);
          results.push({
            id: record.id,
            title: record.title,
            skipped: entry.reason?.message || 'failed',
          });
        }
      });
    }

    const built = results.filter((r) => r.url).length;
    console.log('tptMakePreviewPdf', { built, attempted: results.length });
    return Response.json({ ok: true, built, results });
  } catch (error) {
    console.error('tptMakePreviewPdf failed', error);
    return internalError(error, 'tptMakePreviewPdf');
  }
}