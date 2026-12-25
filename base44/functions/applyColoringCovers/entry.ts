import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { driveList } from '../../shared/driveCovers.ts';
import { norm } from '../../shared/driveIntake.ts';
import { folderNameMatchesNumber, normalizeFolderNumber } from '../../shared/bookFolderNames.ts';

// Applies a coloring book's own front cover from its Drive folder to its Book
// record, one book at a time, and nothing else: only coverImageUrl is written,
// so price, isFree, isPublished, the QR fields and the private PDFs are left
// exactly as they are.
//
// The folder is found by the book's own folderNumber under "Coloring books"
// ({n}_{Title}), and the picture used is that folder's {n}_Front-Cover image
// (PNG preferred, then JPG) — never a wrap, a back cover or a QR code. A book
// with no such picture is reported and skipped, never given invented art.
//
// Body: { bookIds?: string[], limit?: number }. Without bookIds every published
// coloring book with a folderNumber is considered, so a re-run fills the gaps.
// Admin only.

const ROOT_NAMES = ['coloring-books', 'coloringbooks', 'coloring'];
const FRONT_COVER = /_front-cover\.(png|jpe?g)$/i;
const BATCH_DEFAULT = 8;

async function copyToStorage(base44, accessToken, file, bookId) {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(60000) }
  );
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const bytes = await res.arrayBuffer();
  const type = String(file.mimeType || 'image/jpeg');
  const ext = type === 'image/png' ? 'png' : 'jpg';
  const upload = new File([bytes], `cover-${bookId}.${ext}`, { type });
  const { file_url } = await base44.asServiceRole.integrations.Core.UploadPublicFile({ file: upload });
  if (!file_url) throw new Error('upload returned no url');
  return file_url;
}

function frontCoverOf(files) {
  const named = (files || []).filter((f) => FRONT_COVER.test(String(f.name || '')));
  const png = named.find((f) => /\.png$/i.test(f.name));
  return png || named[0] || null;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return Response.json({ error: 'admin only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const limit = Math.min(Math.max(Number(body.limit) || BATCH_DEFAULT, 1), 12);

    let books;
    if (Array.isArray(body.bookIds) && body.bookIds.length) {
      const ids = body.bookIds.map(String).slice(0, limit);
      books = [];
      for (const id of ids) {
        const book = await base44.asServiceRole.entities.Book.get(id).catch(() => null);
        if (book) books.push(book);
      }
    } else {
      const page = await base44.asServiceRole.entities.Book.filter(
        { bookType: 'Coloring Book' },
        { sort: 'folderNumber', limit: 200 }
      );
      books = (page.items || []).filter((b) => String(b.folderNumber || '').trim()).slice(0, limit);
    }
    if (!books.length) return Response.json({ results: [], remaining: 0 });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    const folders = await driveList(
      "mimeType='application/vnd.google-apps.folder' and trashed=false",
      'files(id,name,parents)',
      auth
    );
    const root = folders.find((f) => ROOT_NAMES.includes(norm(f.name)));
    if (!root) return Response.json({ error: 'Drive folder "Coloring books" not found' }, { status: 404 });
    const children = folders.filter((f) => (f.parents || [])[0] === root.id);

    const results = [];
    for (const book of books) {
      const number = normalizeFolderNumber(book.folderNumber);
      try {
        if (!number) {
          results.push({ bookId: book.id, title: book.title, status: 'SKIP', why: 'no folderNumber' });
          continue;
        }
        const folder = children.find((f) => folderNameMatchesNumber(f.name, number));
        if (!folder) {
          results.push({ bookId: book.id, title: book.title, number, status: 'SKIP', why: 'no Drive folder' });
          continue;
        }
        const files = await driveList(
          `'${folder.id}' in parents and trashed=false`,
          'files(id,name,mimeType,imageMediaMetadata(width,height))',
          auth
        );
        const cover = frontCoverOf(files);
        if (!cover) {
          results.push({
            bookId: book.id,
            title: book.title,
            number,
            folder: folder.name,
            status: 'SKIP',
            why: 'no front cover image',
          });
          continue;
        }
        const imageUrl = await copyToStorage(base44, accessToken, cover, book.id);
        await base44.asServiceRole.entities.Book.update(book.id, { coverImageUrl: imageUrl });
        results.push({
          bookId: book.id,
          title: book.title,
          number,
          folder: folder.name,
          source: cover.name,
          size: cover.imageMediaMetadata
            ? `${cover.imageMediaMetadata.width}x${cover.imageMediaMetadata.height}`
            : '',
          url: imageUrl,
          status: 'APPLIED',
        });
      } catch (error) {
        results.push({
          bookId: book.id,
          title: book.title,
          number,
          status: 'FAIL',
          why: String(error?.message || error).slice(0, 140),
        });
      }
    }

    const applied = results.filter((r) => r.status === 'APPLIED').length;
    console.log(`applyColoringCovers: applied ${applied} of ${books.length}`);
    return Response.json({ results, applied, total: books.length });
  } catch (error) {
    console.error('applyColoringCovers failed', error);
    return internalError(error, 'applyColoringCovers');
  }
}