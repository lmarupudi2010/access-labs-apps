import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';
import { signPrivateFileRef } from '../../shared/r2Storage.ts';
import { buildPageSwap, jpegPage, pagePicture, readPdfPages } from '../../shared/pdfPageSwap.ts';
import { CORRECTED_PAGES } from './correctedPages.ts';
import { STORY_PAGES } from './storyPages.ts';

// Admin-only: store ONE unpublished book's Complete PDF in private storage,
// reading it from its Google Drive file by id, with any corrected pages put in
// on the way. The Drive file itself is never changed.
//
// publishStorybook finds its record by folder number. A storybook whose number
// is also held by a live activity book would overwrite that live record, so this
// function takes the Book id instead and refuses any record that is published.
//
// Body: { mode, bookId, driveFileId, corrections?, pictures?, replaceLiveFile? }
//   mode "check"  read the PDF's layout and say which pages would change
//   mode "store"  store the corrected PDF privately and point the draft at it
//   mode "samples" put three of its scene pictures (samplePages) on the draft as
//                 the public look-inside pictures, as other storybooks have
//   mode "pages"  give the draft its online reader pages: each scene's words and
//                 picture, which the site needs before it offers a story for sale
//   mode "split"  copy the PDF into small pieces in a Drive folder (folderId), so a
//                 large book can be opened and corrected outside the site
//   mode "bundlelist" note on the draft which files a bundle's ZIP holds (productId)
//   mode "readforme" keep a Read for Me page (HTML) privately on the draft
//   corrections   key in correctedPages.ts and storyPages.ts
//   replaceLiveFile true lets "check" and "store" give a live book a corrected
//                 copy of the private PDF it already sells
//   pictures      [{ page, driveFileId }] full-page JPEGs kept in Drive
//   parts         Drive ids of a PDF kept in pieces named "<name>_part-1-of-6.bin",
//                 in order, in place of driveFileId
//
// The PDF is streamed: a 40-85 MB book never sits in memory.

const DRIVE = 'https://www.googleapis.com/drive/v3/files/';
const MAX_PICTURE_BYTES = 12 * 1024 * 1024;

function fromBase64(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const validId = (id: string) => /^[A-Za-z0-9_-]{10,}$/.test(id);

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await isPlatformAuthorized(req, base44))) {
      return Response.json({ error: 'Admins only' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const mode = String(body?.mode || '');
    const bookId = String(body?.bookId || '').trim();
    const parts = (Array.isArray(body?.parts) ? body.parts : []).map((id: unknown) => String(id).trim()).slice(0, 20);
    const driveFileId = String(parts[0] || body?.driveFileId || '').trim();
    if (!['check', 'store', 'samples', 'pages', 'split', 'readforme', 'bundlelist'].includes(mode) || !bookId || !validId(driveFileId) || !parts.every(validId)) {
      return Response.json({ error: 'mode, bookId and driveFileId are required' }, { status: 400 });
    }
    const db = base44.asServiceRole;
    const book = await db.entities.Book.get(bookId).catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)));
    if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });
    // A live book is only ever given a corrected copy of the PDF it already has.
    const replacing = body.replaceLiveFile === true && ['check', 'store'].includes(mode) && !!book.privateFiles?.completePdf;
    if (book.isPublished !== false && !replacing) {
      return Response.json({ error: 'This book is published; nothing was changed' }, { status: 409 });
    }

    const { accessToken } = await db.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const files: { id: string; name: string; size: number; at: number }[] = [];
    let size = 0;
    for (const id of parts.length ? parts : [driveFileId]) {
      const metaRes = await fetch(`${DRIVE}${id}?fields=name,size,mimeType&supportsAllDrives=true`, {
        headers: auth,
        signal: AbortSignal.timeout(20000),
      });
      if (!metaRes.ok) return Response.json({ error: `Drive file not readable (${metaRes.status})` }, { status: 502 });
      const found = await metaRes.json();
      if (!Number(found.size) || (!parts.length && found.mimeType !== (mode === 'readforme' ? 'text/html' : 'application/pdf'))) {
        return Response.json({ error: 'The Drive file is not a PDF' }, { status: 422 });
      }
      files.push({ id, name: String(found.name), size: Number(found.size), at: size });
      size += Number(found.size);
    }
    const stem = files[0].name.replace(/_part-1-of-\d+\.bin$/, '');
    if (parts.length && files.some((f, n) => f.name !== `${stem}_part-${n + 1}-of-${files.length}.bin`)) {
      return Response.json({ error: 'The pieces are not one whole file in order' }, { status: 422 });
    }
    const meta = { name: parts.length ? `${stem}.pdf` : files[0].name };
    // The file's own name must be this book's, so a wrong id can't be stored.
    const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!plain(meta.name).includes(plain(book.title))) {
      return Response.json({ error: `"${meta.name}" is not "${book.title}"` }, { status: 409 });
    }
    const media = (id: string) => `${DRIVE}${id}?alt=media&supportsAllDrives=true`;
    const readDrive = async (start: number, end: number) => {
      const out = new Uint8Array(end - start);
      for (const file of files) {
        const from = Math.max(start, file.at);
        const to = Math.min(end, file.at + file.size);
        if (from >= to) continue;
        const res = await fetch(media(file.id), {
          headers: { ...auth, Range: `bytes=${from - file.at}-${to - file.at - 1}` },
          signal: AbortSignal.timeout(60000),
        });
        if (res.status !== 206) throw new Error(`Drive range failed (${res.status})`);
        out.set(new Uint8Array(await res.arrayBuffer()), from - start);
      }
      return out;
    };

    if (mode === 'bundlelist') {
      const product = await db.entities.DigitalProduct.get(String(body.productId || ''));
      const url = await signPrivateFileRef(base44, product.file_uri, 300);
      if (!url) return Response.json({ error: "The bundle could not be opened" }, { status: 502 });
      const last = await fetch(url, { headers: { Range: 'bytes=-65000' }, signal: AbortSignal.timeout(60000) });
      const total = Number(last.headers.get('content-range')?.split('/')[1]);
      const tail = new Uint8Array(await last.arrayBuffer());
      const view = new DataView(tail.buffer);
      let end = tail.length - 22;
      while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
      if (last.status !== 206 || end < 0) return Response.json({ error: `The bundle could not be read (${last.status})` }, { status: 502 });
      const from = view.getUint32(end + 16, true);
      const res = await fetch(url, { headers: { Range: `bytes=${from}-${from + view.getUint32(end + 12, true) - 1}` }, signal: AbortSignal.timeout(60000) });
      const dir = new Uint8Array(await res.arrayBuffer());
      const rows = new DataView(dir.buffer);
      const names: string[] = [];
      for (let at = 0; at + 46 <= dir.length && rows.getUint32(at, true) === 0x02014b50; ) {
        const n = rows.getUint16(at + 28, true);
        names.push(`${new TextDecoder().decode(dir.slice(at + 46, at + 46 + n))} ${rows.getUint32(at + 24, true)}`);
        at += 46 + n + rows.getUint16(at + 30, true) + rows.getUint16(at + 32, true);
      }
      await db.entities.Book.update(book.id, { parents_note: `${total} bytes\n${names.join('\n')}`.slice(0, 15000) });
      return Response.json({ ok: true, mode, files: names.length });
    }

    if (mode === 'split') {
      const folder = String(body.folderId || '').trim();
      if (!validId(folder)) return Response.json({ error: 'folderId is required' }, { status: 400 });
      const step = 7000000;
      const count = Math.ceil(size / step);
      const made: string[] = [];
      for (let n = 0; n < count; n += 1) {
        const form = new FormData();
        const piece = `${meta.name.replace(/\.pdf$/i, '')}_part-${n + 1}-of-${count}.bin`;
        form.append('metadata', new Blob([JSON.stringify({ name: piece, parents: [folder], mimeType: 'application/octet-stream' })], { type: 'application/json' }));
        form.append('file', new Blob([await readDrive(n * step, Math.min((n + 1) * step, size))], { type: 'application/octet-stream' }));
        const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id', {
          method: 'POST',
          headers: auth,
          body: form,
          signal: AbortSignal.timeout(60000),
        });
        if (!res.ok) return Response.json({ error: `Drive would not take a piece (${res.status})`, made }, { status: 502 });
        made.push((await res.json()).id);
      }
      console.log('split', JSON.stringify({ title: book.title, size, made }));
      return Response.json({ ok: true, mode, size, made });
    }

    if (mode === 'readforme') {
      const page = await readDrive(0, size);
      const up = await db.integrations.Core.UploadPrivateFile({
        file: new File([page], `${book.slug || 'book'}_Read-for-Me.html`, { type: 'text/html' }),
      });
      const uri = String(up?.file_uri || '');
      if (!uri.startsWith('mp/private/')) throw new Error('private upload returned no file');
      await db.entities.Book.update(book.id, { privateFiles: { ...(book.privateFiles || {}), readForMe: uri }, hasReadForMe: true });
      console.log('readforme', JSON.stringify({ title: book.title, size, uri }));
      return Response.json({ ok: true, mode, uri });
    }

    if (mode === 'samples') {
      const wanted = (Array.isArray(body.samplePages) ? body.samplePages : []).map(Number).slice(0, 3);
      if (wanted.length !== 3) return Response.json({ error: 'samplePages needs three pages' }, { status: 400 });
      const pdf = await readPdfPages(size, readDrive);
      const urls: string[] = [];
      const sizes: string[] = [];
      for (const page of wanted) {
        const picture = await pagePicture(pdf, readDrive, page);
        const name = `${book.slug || 'book'}_sample-page-${page}.jpg`;
        const up = await db.integrations.Core.UploadPublicFile({ file: new File([picture.bytes], name, { type: 'image/jpeg' }) });
        if (!up?.file_url) throw new Error('sample upload returned no url');
        urls.push(up.file_url);
        sizes.push(`p${page} ${picture.info} ${Math.round(picture.bytes.length / 1024)}KB`);
      }
      await db.entities.Book.update(book.id, { galleryImages: urls });
      console.log('samples', JSON.stringify({ title: book.title, sizes, urls }));
      return Response.json({ ok: true, mode, urls });
    }

    if (mode === 'pages') {
      const scenes = STORY_PAGES[String(body.corrections || '')] || [];
      if (!scenes.length) return Response.json({ error: 'No story pages for this book' }, { status: 400 });
      const already = await db.entities.BookPage.filter({ bookId: book.id }, { limit: 1 });
      if ((Array.isArray(already) ? already : already?.items || []).length) {
        return Response.json({ error: 'This book already has reader pages; nothing was changed' }, { status: 409 });
      }
      const remade = new Map<number, string>();
      for (const picture of Array.isArray(body.pictures) ? body.pictures : []) {
        if (!validId(String(picture?.driveFileId || ''))) {
          return Response.json({ error: 'A picture has no Drive file id' }, { status: 400 });
        }
        remade.set(Number(picture.page), picture.driveFileId);
      }
      const pdf = await readPdfPages(size, readDrive);
      const rows: any[] = [];
      for (let i = 0; i < scenes.length; i += 1) {
        const { page, text } = scenes[i];
        let bytes: Uint8Array;
        if (remade.has(page)) {
          const res = await fetch(`${DRIVE}${remade.get(page)}?alt=media&supportsAllDrives=true`, {
            headers: auth,
            signal: AbortSignal.timeout(60000),
          });
          if (!res.ok) return Response.json({ error: `Picture not readable (${res.status})` }, { status: 502 });
          bytes = new Uint8Array(await res.arrayBuffer());
        } else {
          bytes = (await pagePicture(pdf, readDrive, page)).bytes;
        }
        const name = `${book.slug || 'book'}-page-${i + 1}.jpg`;
        const up = await db.integrations.Core.UploadPublicFile({ file: new File([bytes], name, { type: 'image/jpeg' }) });
        // The media host serves the picture at the size the reader asks for.
        const illustrationUrl = String(up?.file_url || '').replace(
          /^https:\/\/base44\.app\/api\/apps\/[^/]+\/files\/mp\/public\//,
          'https://media.base44.com/images/public/'
        );
        if (!illustrationUrl.startsWith('https://media.base44.com/images/public/')) throw new Error('page picture upload returned no usable address');
        rows.push({ bookId: book.id, pageNumber: i + 1, pageText: text, illustrationUrl, isPublished: true });
      }
      const made = await db.entities.BookPage.bulkCreate(rows);
      console.log('pages', JSON.stringify({ title: book.title, made: Array.isArray(made) ? made.length : rows.length, remade: [...remade.keys()] }));
      return Response.json({ ok: true, mode, pages: rows.length });
    }

    const swaps = (CORRECTED_PAGES[String(body.corrections || '')] || []).map((p: any) => ({
      page: p.page,
      pageDict: p.pageDict,
      objects: p.objects.map((o: any) => ({ dict: o.d, stream: o.s ? fromBase64(o.s) : undefined })),
    }));
    for (const picture of Array.isArray(body.pictures) ? body.pictures : []) {
      if (!validId(String(picture?.driveFileId || ''))) {
        return Response.json({ error: 'A picture has no Drive file id' }, { status: 400 });
      }
      const res = await fetch(`${DRIVE}${picture.driveFileId}?alt=media&supportsAllDrives=true`, {
        headers: auth,
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) return Response.json({ error: `Picture not readable (${res.status})` }, { status: 502 });
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length > MAX_PICTURE_BYTES) return Response.json({ error: 'Picture is too large' }, { status: 413 });
      swaps.push(jpegPage(Number(picture.page), bytes, 621, 630));
    }

    const { append, pageCount, before } = swaps.length
      ? await buildPageSwap(size, readDrive, swaps)
      : { append: new Uint8Array(0), pageCount: (await readPdfPages(size, readDrive)).pages.length, before: [] };
    const total = size + append.length;
    const summary = { title: book.title, file: meta.name, size, added: append.length, total, pageCount, changed: before };
    if (mode === 'check') {
      // How large each scene's picture is in the source file, when asked for.
      const sceneSizes: string[] = [];
      if (body.sceneSizes === true) {
        const source = await readPdfPages(size, readDrive);
        for (const { page } of STORY_PAGES[String(body.corrections || '')] || []) {
          sceneSizes.push(`p${page} ${(await pagePicture(source, readDrive, page)).info}`);
        }
        Object.assign(summary, { sceneSizes });
      }
      // How the named pages are written in the source file, for fitting tools to it.
      if (Array.isArray(body.showPages)) {
        const source = await readPdfPages(size, readDrive);
        for (const page of body.showPages.map(Number).slice(0, 8)) {
          const own = await source.objectText(source.pages[page - 1]);
          const contents = own.match(/\/Contents\s*(\[[^\]]*\]|\d+\s+0\s+R)/)?.[1] || 'none';
          const parts: string[] = [];
          for (const m of [...contents.matchAll(/(\d+)\s+0\s+R/g)].slice(0, 3)) {
            const num = Number(m[1]);
            parts.push(`${num}: ${(await source.objectText(num)).slice(0, 220)}`);
          }
          console.log('page', page, JSON.stringify({ own: own.slice(0, 700), parts }));
        }
      }
      console.log('check', JSON.stringify(summary));
      return Response.json({ ok: true, mode, ...summary });
    }

    // One multipart upload, sent as it arrives from Drive.
    const openFile = async (id: string) => {
      const source = await fetch(media(id), { headers: auth, signal: AbortSignal.timeout(280000) });
      if (!source.ok || !source.body) throw new Error(`PDF download failed (${source.status})`);
      return source.body.getReader();
    };
    const first = await openFile(files[0].id);
    const boundary = `----book${crypto.randomUUID()}`;
    const name = `${book.folderNumber || book.id}_${book.slug || 'book'}_Complete-Book_v2.pdf`.replace(/[^A-Za-z0-9._-]/g, '-');
    const encoder = new TextEncoder();
    const lead = encoder.encode(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/pdf\r\n\r\n`
    );
    const close = encoder.encode(`\r\n--${boundary}--\r\n`);
    const pipe = new (globalThis as any).FixedLengthStream(lead.length + total + close.length);
    const pump = (async () => {
      const writer = pipe.writable.getWriter();
      await writer.write(lead);
      for (const file of files) {
        const reader = file === files[0] ? first : await openFile(file.id);
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          await writer.write(value);
        }
      }
      if (append.length) await writer.write(append);
      await writer.write(close);
      await writer.close();
    })();
    // The same request the SDK's Core.UploadPrivateFile makes; the SDK needs the
    // whole file in memory, which a book this size does not fit.
    const api = req.headers.get('Base44-Api-Url') || 'https://base44.app';
    const appId = req.headers.get('Base44-App-Id') || '';
    const upload = fetch(`${api}/api/apps/${appId}/integration-endpoints/Core/UploadPrivateFile`, {
      method: 'POST',
      headers: {
        Authorization: req.headers.get('Base44-Service-Authorization') || '',
        'X-App-Id': appId,
        Accept: 'application/json',
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      body: pipe.readable,
      signal: AbortSignal.timeout(280000),
    });
    const [uploadRes] = await Promise.all([upload, pump]);
    const uploaded = await uploadRes.json().catch(() => ({}));
    const fileUri = String(uploaded?.file_uri || '');
    if (!uploadRes.ok || !fileUri.startsWith('mp/private/')) {
      console.error('store upload failed', uploadRes.status);
      return Response.json({ error: `Private upload failed (${uploadRes.status})` }, { status: 502 });
    }

    // Read the stored copy back before any record points at it.
    const signed = await signPrivateFileRef(base44, fileUri, 300);
    if (!signed) return Response.json({ error: 'Stored file could not be opened' }, { status: 502 });
    const readStored = async (start: number, end: number) => {
      const res = await fetch(signed, {
        headers: { Range: `bytes=${start}-${end - 1}` },
        signal: AbortSignal.timeout(60000),
      });
      if (res.status !== 206) throw new Error(`stored range failed (${res.status})`);
      const range = res.headers.get('content-range') || '';
      if (!range.endsWith(`/${total}`)) throw new Error(`stored size differs: ${range}`);
      return new Uint8Array(await res.arrayBuffer());
    };
    const tail = new TextDecoder('latin1').decode(await readStored(total - 64, total));
    if (!/%%EOF\s*$/.test(tail)) throw new Error('stored file has no proper end');
    if (!append.length && (await readPdfPages(total, readStored)).pages.length !== pageCount) {
      throw new Error('stored file does not open with the same pages');
    }
    // The corrected pages sit after the original bytes: they must be there exactly.
    if (append.length) {
      const stored = await readStored(size, total);
      if (stored.length !== append.length || stored.some((byte, i) => byte !== append[i])) {
        throw new Error('stored file does not hold the corrected pages');
      }
    }

    await db.entities.Book.update(book.id, {
      privateFiles: { ...(book.privateFiles || {}), completePdf: fileUri },
      hasCompletePdf: true,
      completePdfUrl: '',
    });
    const rows =
      (await db.entities.Printable.filter({ related_book: book.id, category: 'Complete Books' }, { limit: 5 })).items || [];
    const printable = {
      title: `${book.title} - Complete Book`,
      category: 'Complete Books',
      language: 'English',
      imageUrl: book.coverImageUrl,
      privateFileRef: fileUri,
      related_book: book.id,
      sortOrder: -1,
      show_on_printables_shelf: false,
    };
    if (rows[0]) await db.entities.Printable.update(rows[0].id, printable);
    else await db.entities.Printable.create({ ...printable, isPublished: false, status: 'draft' });
    console.log('store', JSON.stringify({ ...summary, previous: book.privateFiles?.completePdf || null, stored: fileUri, pagesReadBack: append.length }));
    return Response.json({ ok: true, mode, ...summary });
  } catch (error) {
    return internalError(error, 'storeDraftBookPdf');
  }
}
