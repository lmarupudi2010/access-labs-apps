import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import {
  bookFolderIndex,
  listFilesByBookFolder,
  pickHeroCover,
} from '../../shared/driveCovers.ts';
import { findIntakeRoot, listIntakeCoverTree } from '../../shared/driveIntake.ts';

// Refreshes the home hero's scrolling covers from Google Drive.
//
// For every published book it finds that book's folder in the "Books Upload
// Ready" tree, takes the newest cover artwork in it, copies the picture into
// the app's public storage and records it in SiteSetting.heroBookImages — the
// list the hero actually scrolls. Only the hero is touched: a book's catalogue
// cover and its reader pages are left alone.
//
// Files whose names mark them as defective (…_TITLE-DEFECT…, …_TITLE-DUP-THE…,
// …_SPURIOUS-BADGE…) are never published; a book with nothing clean keeps the
// cover it already had. Work is done in batches (`limit` books per call) so one
// run stays well inside the function timeout; call again until `remaining` is 0.
//
// Admin only: the Drive connection belongs to the site owner. The Drive reading
// itself lives in base44/shared/driveCovers.ts, shared with applyDriveCovers.

const BATCH_DEFAULT = 35;
const CONCURRENCY = 4;

async function uploadCover(base44, accessToken, fileId, bookId, mimeType) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const bytes = await res.arrayBuffer();
  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  const file = new File([bytes], `hero-${bookId}.${ext}`, { type: mimeType || 'image/jpeg' });
  const { file_url } = await base44.asServiceRole.integrations.Core.UploadPublicFile({ file });
  if (!file_url) throw new Error('upload returned no url');
  return file_url;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return Response.json({ error: 'admin only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const limit = Math.min(Math.max(Number(body.limit) || BATCH_DEFAULT, 1), 60);
    const force = body.force === true;

    const settings = (await base44.asServiceRole.entities.SiteSetting.list())[0];
    if (!settings) return Response.json({ error: 'no SiteSetting record' }, { status: 409 });
    const existing = Array.isArray(settings.heroBookImages) ? settings.heroBookImages : [];
    const byBook = new Map(existing.map((item) => [item.bookId, item]));

    const bookPage = await base44.asServiceRole.entities.Book.filter(
      { isPublished: true },
      { sort: 'title', limit: 500 }
    );
    // The hero scrolls the featured stories, so those are refreshed first: a
    // cover that changed on a featured title is the one a visitor sees.
    const featuredFirst = (a, b) => Number(b.featured === true) - Number(a.featured === true);
    // A forced run re-reads every book's cover art, so it takes the stalest
    // entries first: repeated calls then move through the shelf instead of
    // redoing the same first books.
    const staleness = (book) => {
      const stamp = Date.parse(byBook.get(book.id)?.refreshedAt || '');
      return Number.isFinite(stamp) ? stamp : 0;
    };
    const books = force
      ? [...(bookPage.items || [])].sort((a, b) => staleness(a) - staleness(b) || featuredFirst(a, b))
      : [...(bookPage.items || [])].sort(featuredFirst);

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    // The Drive tree: Books Upload Ready, Stories, the index, and the thousand
    // blocks, plus the one level of subfolders inside each book (01_Cover, …).
    const root = await findIntakeRoot(auth);
    const { bookFolders, folders } = await listIntakeCoverTree(auth, root);
    if (!root && !bookFolders.length) {
      return Response.json({ error: 'Drive root "Books Upload Ready" not found' }, { status: 404 });
    }
    const { findFolder, subByParent, folderNameById } = bookFolderIndex(folders, root?.id, bookFolders);

    // Which books still need a cover, and which of those Drive can supply.
    const missing = force ? books : books.filter((b) => !byBook.get(b.id)?.sourceFileId);
    const withFolder = [];
    const noFolder = [];
    for (const book of missing) {
      const folder = findFolder(book.title);
      if (folder) withFolder.push({ book, folder });
      else noFolder.push(book.title);
    }
    const batch = withFolder.slice(0, limit);

    // One file listing per batch: every book folder and its subfolders at once.
    const filesByFolder = await listFilesByBookFolder({
      folderIds: batch.map(({ folder }) => folder.id),
      subByParent,
      folderNameById,
      auth,
    });

    // Copy the chosen cover for each book, a few at a time.
    const refreshed = [];
    const failed = [];
    const queue = batch;
    for (let i = 0; i < queue.length; i += CONCURRENCY) {
      const slice = queue.slice(i, i + CONCURRENCY);
      const results = await Promise.allSettled(
        slice.map(async ({ book, folder }) => {
          const cover = pickHeroCover(filesByFolder.get(folder.id) || []);
          if (!cover) return { book, skipped: 'no cover art' };
          const imageUrl = await uploadCover(base44, accessToken, cover.id, book.id, cover.mimeType);
          return { book, imageUrl, cover, folderName: folder.name };
        })
      );
      for (const result of results) {
        if (result.status !== 'fulfilled') {
          failed.push(String(result.reason?.message || result.reason).slice(0, 120));
          continue;
        }
        const { book, imageUrl, cover, folderName, skipped } = result.value;
        if (skipped) {
          failed.push(`${book.title}: ${skipped}`);
          continue;
        }
        refreshed.push({
          bookId: book.id,
          imageUrl,
          title: book.title,
          slug: book.slug || '',
          author: book.author || '',
          ageRange: book.ageRange || '',
          age_min: Number.isFinite(Number(book.age_min)) ? Number(book.age_min) : undefined,
          age_max: Number.isFinite(Number(book.age_max)) ? Number(book.age_max) : undefined,
          sourceFileId: cover.id,
          refreshedAt: new Date().toISOString(),
        });
        if (refreshed.length <= 5) {
          console.log(`hero cover: ${book.title} <- ${folderName} / ${cover.name}`);
        }
      }
    }

    // Merge and save: refreshed entries replace their book's old entry, every
    // other book keeps what it had, and the list is stored in title order.
    for (const item of refreshed) byBook.set(item.bookId, item);
    const merged = Array.from(byBook.values()).sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));

    await base44.asServiceRole.entities.SiteSetting.update(settings.id, { heroBookImages: merged });

    return Response.json({
      driveRoot: root.name,
      bookFoldersInDrive: bookFolders.length,
      publishedBooks: books.length,
      batchSize: batch.length,
      refreshed: refreshed.length,
      failed: failed.slice(0, 12),
      notInDrive: noFolder.slice(0, 12),
      notInDriveCount: noFolder.length,
      totalInHero: merged.length,
      remaining: Math.max(withFolder.length - batch.length, 0),
    });
  } catch (error) {
    console.error('refreshHeroCovers failed', error);
    return internalError(error, 'refreshHeroCovers');
  }
}