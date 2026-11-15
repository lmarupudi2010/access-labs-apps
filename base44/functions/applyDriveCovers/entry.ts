import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import {
  driveList,
  findIntakeRoot,
  bookFolderIndex,
  listFilesByBookFolder,
  pickCorrectedCover,
} from '../../shared/driveCovers.ts';
import { norm } from '../../shared/driveIntake.ts';

// Pulls the corrected cover artwork straight from Google Drive for the books on
// Admin → Covers to replace, instead of uploading them one at a time.
//
// For every book still on that list it finds the book's own folder in the
// "Books Upload Ready" tree and takes the cover marked as the corrected art
// (…NEW-COVER-ART…) — or, failing that, a cover-named picture that carries the
// book's own record author in its file name, which is the name the cover is
// supposed to print. Files flagged as defective (BADGE, DUP, WRONG, …) are never
// used, so a known-bad render cannot reach the site.
//
// The chosen picture is copied into the app's public storage, written to the
// book record (cards, book page, share image), copied into that book's
// hero-carousel entry, and the row is closed so it leaves the list. Admin only.
// Work runs in batches (`limit` covers per call); call again until `remaining`
// is 0. Drive reading is shared with refreshHeroCovers
// (base44/shared/driveCovers.ts).

const BATCH_DEFAULT = 10;
const CONCURRENCY = 4;

async function copyToStorage(base44, accessToken, file, bookId) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const bytes = await res.arrayBuffer();
  const type = String(file.mimeType || 'image/jpeg');
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  const upload = new File([bytes], `cover-${bookId}.${ext}`, { type });
  const { file_url } = await base44.asServiceRole.integrations.Core.UploadPublicFile({ file: upload });
  if (!file_url) throw new Error('upload returned no url');
  return file_url;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return Response.json({ error: 'admin only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const limit = Math.min(Math.max(Number(body.limit) || BATCH_DEFAULT, 1), 15);

    const rowPage = await base44.asServiceRole.entities.CoverToReplace.filter({}, { sort: 'title', limit: 400 });
    const pending = (rowPage.items || []).filter((row) => !row.resolvedAt && row.bookId);
    if (!pending.length) {
      return Response.json({ applied: [], available: 0, remaining: 0, noDriveCover: [], notInDrive: [], failed: [] });
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    const folders = await driveList(
      "mimeType='application/vnd.google-apps.folder' and trashed=false",
      'files(id,name,parents)',
      auth
    );
    const root = findIntakeRoot(folders);
    if (!root) return Response.json({ error: 'Drive root "Books Upload Ready" not found' }, { status: 404 });
    const { findFolder, subByParent, folderNameById } = bookFolderIndex(folders, root.id);

    const withFolder = [];
    const notInDrive = [];
    for (const row of pending) {
      const folder = findFolder(row.title);
      if (folder) withFolder.push({ row, folder });
      else notInDrive.push(row.title || row.bookId);
    }

    // One listing pass: every pending book folder and its subfolders at once.
    const filesByFolder = await listFilesByBookFolder({
      folderIds: withFolder.map(({ folder }) => folder.id),
      subByParent,
      folderNameById,
      auth,
    });

    // Only rows Drive can actually fix are picked, so a pass always makes
    // progress on the ones it can and never stalls on the ones it cannot.
    const usable = [];
    const noDriveCover = [];
    for (const item of withFolder) {
      const cover = pickCorrectedCover(filesByFolder.get(item.folder.id) || [], norm(item.row.recordAuthor));
      if (cover) usable.push({ ...item, cover });
      else noDriveCover.push(item.row.title || item.row.bookId);
    }

    const batch = usable.slice(0, limit);
    const applied = [];
    const failed = [];
    for (let i = 0; i < batch.length; i += CONCURRENCY) {
      const slice = batch.slice(i, i + CONCURRENCY);
      const results = await Promise.allSettled(
        slice.map(async ({ row, cover }) => {
          const imageUrl = await copyToStorage(base44, accessToken, cover, row.bookId);
          await base44.asServiceRole.entities.Book.update(row.bookId, { coverImageUrl: imageUrl });
          await base44.asServiceRole.entities.CoverToReplace.update(row.id, {
            resolvedAt: new Date().toISOString(),
            resolvedCoverUrl: imageUrl,
          });
          return { bookId: row.bookId, title: row.title, imageUrl, file: cover.name };
        })
      );
      for (const result of results) {
        if (result.status === 'fulfilled') applied.push(result.value);
        else failed.push(String(result.reason?.message || result.reason).slice(0, 140));
      }
    }

    // The hero carousel keeps its own copy of a book's cover, so it is pointed
    // at the new artwork too. Its Drive source stays as it was.
    if (applied.length) {
      const settings = (await base44.asServiceRole.entities.SiteSetting.list())[0];
      const hero = Array.isArray(settings && settings.heroBookImages) ? settings.heroBookImages : [];
      const byBookId = new Map(applied.map((a) => [a.bookId, a.imageUrl]));
      let touched = false;
      const nextHero = hero.map((entry) => {
        const imageUrl = byBookId.get(entry.bookId);
        if (!imageUrl) return entry;
        touched = true;
        return { ...entry, imageUrl, refreshedAt: new Date().toISOString() };
      });
      if (touched && settings) {
        await base44.asServiceRole.entities.SiteSetting.update(settings.id, { heroBookImages: nextHero });
      }
    }

    console.log(
      `applyDriveCovers: applied ${applied.length} of ${usable.length} available; ` +
        `${noDriveCover.length} without art in Drive, ${notInDrive.length} without a folder`
    );

    return Response.json({
      applied,
      available: usable.length,
      remaining: Math.max(usable.length - batch.length, 0),
      noDriveCover: noDriveCover.slice(0, 200),
      notInDrive: notInDrive.slice(0, 200),
      failed: failed.slice(0, 10),
    });
  } catch (error) {
    console.error('applyDriveCovers failed', error);
    return internalError(error, 'applyDriveCovers');
  }
}