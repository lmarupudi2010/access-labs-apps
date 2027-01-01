import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';

// Admin-only: store ONE unpublished book's Complete PDF in private storage,
// reading it from its Google Drive file by id.
//
// publishStorybook finds its record by folder number. A storybook whose number
// is also held by a live activity book would overwrite that live record, so this
// function takes the Book id instead and refuses any record that is published.
//
// Body: { mode: "probe", bookId, driveFileId, start, length }
//   probe  read a small range of the Drive file, change nothing

const MAX_PROBE = 200000;

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await isPlatformAuthorized(req, base44))) {
      return Response.json({ error: 'Admins only' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const bookId = String(body?.bookId || '').trim();
    const driveFileId = String(body?.driveFileId || '').trim();
    if (!bookId || !/^[A-Za-z0-9_-]{10,}$/.test(driveFileId)) {
      return Response.json({ error: 'bookId and driveFileId are required' }, { status: 400 });
    }
    const book = await base44.asServiceRole.entities.Book.get(bookId).catch((e: any) =>
      e?.status === 404 ? null : Promise.reject(e)
    );
    if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });
    if (book.isPublished !== false) {
      return Response.json({ error: 'This book is published; nothing was changed' }, { status: 409 });
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const fileUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}`;
    const metaRes = await fetch(`${fileUrl}?fields=name,size,mimeType&supportsAllDrives=true`, {
      headers: auth,
      signal: AbortSignal.timeout(20000),
    });
    if (!metaRes.ok) return Response.json({ error: `Drive file not readable (${metaRes.status})` }, { status: 502 });
    const meta = await metaRes.json();
    const size = Number(meta.size) || 0;

    if (body.mode === 'probe') {
      const length = Math.min(Math.max(Number(body.length) || 1000, 1), MAX_PROBE);
      const rawStart = Number(body.start) || 0;
      const start = rawStart < 0 ? Math.max(size + rawStart, 0) : rawStart;
      const end = Math.min(start + length, size) - 1;
      const res = await fetch(`${fileUrl}?alt=media&supportsAllDrives=true`, {
        headers: { ...auth, Range: `bytes=${start}-${end}` },
        signal: AbortSignal.timeout(60000),
      });
      if (res.status !== 206) return Response.json({ error: `Drive range failed (${res.status})` }, { status: 502 });
      const bytes = new Uint8Array(await res.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      }
      const shown = binary.replace(/[^\x20-\x7e\n\r]/g, '.');
      for (let i = 0; i < shown.length; i += 3000) {
        console.log(`probe ${meta.name} size=${size} at=${start + i}\n${shown.slice(i, i + 3000)}`);
      }
      return Response.json({ ok: true, name: meta.name, size, start, got: bytes.length });
    }

    return Response.json({ error: 'Unknown mode' }, { status: 400 });
  } catch (error) {
    return internalError(error, 'storeDraftBookPdf');
  }
}
