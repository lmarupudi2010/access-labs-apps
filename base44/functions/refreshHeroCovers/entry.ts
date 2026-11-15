import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { norm, parseBookFolder } from '../../shared/driveIntake.ts';
import { internalError } from '../../shared/internalError.ts';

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
// Admin only: the Drive connection belongs to the site owner.

const DEFECTIVE = /(defect|badge|dup|wrong|missing|near-edge|ink-blob|spurious)/i;
const COVER_ART = /(cover|new-cover-art)/i;
const BATCH_DEFAULT = 35;
const CONCURRENCY = 4;

async function driveList(q, fields, auth) {
  const items = [];
  let pageToken = null;
  do {
    const params = new URLSearchParams({ q, fields: `${fields},nextPageToken`, pageSize: '1000' });
    if (pageToken) params.set('pageToken', pageToken);
    const r = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, { headers: auth });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      throw new Error(`Drive list failed (${r.status}): ${t.slice(0, 160)}`);
    }
    const j = await r.json();
    items.push(...(j.files || []));
    pageToken = j.nextPageToken || null;
  } while (pageToken);
  return items;
}

// The newest clean cover artwork in a book's folders. A file flagged as
// defective is dropped, so a bad render can never reach the home page. A
// picture is cover art when its own name says so, or when it sits in a folder
// named "…Cover…" (a cover folder holds the cover, whatever its files are called).
function pickCover(files) {
  const candidates = files.filter((f) => {
    const name = String(f.name || '');
    if (!String(f.mimeType || '').startsWith('image/')) return false;
    if (DEFECTIVE.test(name)) return false;
    return COVER_ART.test(name) || COVER_ART.test(String(f.folderName || ''));
  });
  if (!candidates.length) return null;
  const isNewArt = (f) => (/new-cover-art/i.test(f.name || '') ? 1 : 0);
  candidates.sort(
    (a, b) =>
      isNewArt(b) - isNewArt(a) || String(b.modifiedTime || '').localeCompare(String(a.modifiedTime || ''))
  );
  return candidates[0];
}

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
      { sort: 'title', limit: 400 }
    );
    const books = bookPage.items || [];

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    // The Drive tree: the "Books Upload Ready" root, its NNN_Title folders, and
    // the one level of subfolders inside each (01_Cover, KDP Final, …).
    const folders = await driveList(
      "mimeType='application/vnd.google-apps.folder' and trashed=false",
      'files(id,name,parents)',
      auth
    );
    const root = folders.find((f) => norm(f.name) === 'books-upload-ready' || f.name === 'Books_Upload_Ready');
    if (!root) {
      return Response.json({ error: 'Drive root "Books Upload Ready" not found' }, { status: 404 });
    }
    const bookFolders = folders.filter((f) => (f.parents || [])[0] === root.id);
    const subFoldersByParent = new Map();
    for (const f of folders) {
      const pid = (f.parents || [])[0];
      if (!pid) continue;
      if (!subFoldersByParent.has(pid)) subFoldersByParent.set(pid, []);
      subFoldersByParent.get(pid).push(f);
    }
    // A book finds its folder by name. Folder names carry the series and age
    // ("086_Amazing-Me-V01-Amazing-Little-Me-Age-3"), so an exact match is tried
    // first, then the most specific folder whose name contains the title (or is
    // contained by it). Only titles long enough to be distinctive are matched
    // loosely, so a short title cannot land on an unrelated folder.
    const folderNames = bookFolders.map((folder) => ({
      folder,
      key: norm(parseBookFolder(folder.name).title),
    }));
    const exactFolders = new Map(folderNames.map((entry) => [entry.key, entry.folder]));
    const folderNameById = new Map(folders.map((f) => [f.id, f.name]));
    function findFolder(title) {
      const key = norm(title);
      if (!key) return null;
      if (exactFolders.has(key)) return exactFolders.get(key);
      if (key.length < 8) return null;
      // A longer folder name may wrap the title in its series and age
      // ("086_Amazing-Me-V01-Amazing-Little-Me-Age-3"). The title only counts as
      // a whole run of words between dashes, so a short or partial name can
      // never attach another book's artwork.
      let best = null;
      for (const entry of folderNames) {
        const hit =
          entry.key.startsWith(key + '-') ||
          entry.key.endsWith('-' + key) ||
          entry.key.includes('-' + key + '-');
        if (!hit) continue;
        if (!best || entry.key.length > best.key.length) best = entry;
      }
      return best ? best.folder : null;
    }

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
    const ids = [];
    const ownerOf = new Map(); // drive id -> book folder id
    for (const { folder } of batch) {
      ids.push(folder.id);
      ownerOf.set(folder.id, folder.id);
      for (const sub of subFoldersByParent.get(folder.id) || []) {
        ids.push(sub.id);
        ownerOf.set(sub.id, folder.id);
      }
    }

    const filesByFolder = new Map();
    for (let i = 0; i < ids.length; i += 20) {
      const chunk = ids.slice(i, i + 20);
      const q = `trashed=false and (${chunk.map((id) => `'${id}' in parents`).join(' or ')})`;
      const files = await driveList(q, 'files(id,name,mimeType,modifiedTime,parents)', auth);
      for (const f of files) {
        const parent = (f.parents || [])[0];
        const owner = ownerOf.get(parent);
        if (!owner) continue;
        if (!filesByFolder.has(owner)) filesByFolder.set(owner, []);
        // The folder a picture sits in decides whether it counts as cover art.
        filesByFolder.get(owner).push({ ...f, folderName: folderNameById.get(parent) || '' });
      }
    }

    // Copy the chosen cover for each book, a few at a time.
    const refreshed = [];
    const failed = [];
    const queue = batch;
    for (let i = 0; i < queue.length; i += CONCURRENCY) {
      const slice = queue.slice(i, i + CONCURRENCY);
      const results = await Promise.allSettled(
        slice.map(async ({ book, folder }) => {
          const cover = pickCover(filesByFolder.get(folder.id) || []);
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