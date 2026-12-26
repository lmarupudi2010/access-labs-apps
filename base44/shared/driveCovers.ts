import { norm, parseBookFolder } from './driveIntake.ts';

// Shared Google Drive helpers for the two flows that read cover artwork out of the
// "Books Upload Ready" tree: the home-hero cover refresh (refreshHeroCovers) and
// the admin "Covers to replace" pull (applyDriveCovers). One copy of the folder
// matching, so a book can never be matched to its artwork two different ways.

export const DEFECTIVE_COVER = /(defect|badge|dup|wrong|missing|near-edge|ink-blob|spurious)/i;
const COVER_ART = /cover/i;
const NEW_ART = /new-cover-art/i;

export async function driveList(q, fields, auth) {
  const items = [];
  let pageToken = null;
  do {
    const params = new URLSearchParams({ q, fields: `${fields},nextPageToken`, pageSize: '1000' });
    if (pageToken) params.set('pageToken', pageToken);
    const r = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
      headers: auth,
      signal: AbortSignal.timeout(30000),
    });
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

// The intake root: the folder named "Books Upload Ready" (any spelling of its
// separators). Null when the tree is not there.
export function findIntakeRoot(folders) {
  return folders.find((f) => norm(f.name) === 'books-upload-ready') || null;
}

// Everything needed to place a book in the tree: its own folder, and the one
// level of subfolders inside each (01_Cover, KDP Final, …).
//
// A book finds its folder by name. Folder names carry the series and age
// ("086_Amazing-Me-V01-Amazing-Little-Me-Age-3"), so an exact match is tried
// first, then the most specific folder whose name contains the title (or is
// contained by it). Only titles long enough to be distinctive are matched
// loosely, so a short title cannot land on an unrelated folder.
// A title key that survives the two spellings Drive folders use: "Bunny's Calm
// Pillow" is written as a plain "Bunnys-Calm-Pillow" folder, so the apostrophe
// is dropped before the name is normalised.
function titleKey(value) {
  return norm(String(value || '').replace(/['’`]/g, ''));
}

export function bookFolderIndex(folders, rootId, listedBooks) {
  const bookFolders = listedBooks || folders.filter((f) => (f.parents || [])[0] === rootId);
  const folderNameById = new Map(folders.map((f) => [f.id, f.name]));
  const entries = bookFolders.map((folder) => {
    const title = parseBookFolder(folder.name).title;
    return { folder, key: titleKey(title), plain: norm(title) };
  });
  const exact = new Map();
  for (const entry of entries) {
    if (!exact.has(entry.key)) exact.set(entry.key, entry.folder);
    if (entry.plain && !exact.has(entry.plain)) exact.set(entry.plain, entry.folder);
  }

  function findFolder(title) {
    const key = titleKey(title);
    if (!key) return null;
    if (exact.has(key)) return exact.get(key);
    if (key.length < 8) return null;
    let best = null;
    for (const entry of entries) {
      const hit =
        entry.key.startsWith(key + '-') ||
        entry.key.endsWith('-' + key) ||
        entry.key.includes('-' + key + '-');
      if (hit && (!best || entry.key.length > best.key.length)) best = entry;
    }
    return best ? best.folder : null;
  }

  const subByParent = new Map();
  for (const f of folders) {
    const pid = (f.parents || [])[0];
    if (!pid) continue;
    if (!subByParent.has(pid)) subByParent.set(pid, []);
    subByParent.get(pid).push(f);
  }

  return { bookFolders, findFolder, subByParent, folderNameById };
}

// One listing pass over a set of book folders and their subfolders: a map from
// book folder id to every picture in it, each carrying the name of the folder it
// actually sits in (that is what marks a picture as cover art).
export async function listFilesByBookFolder({ folderIds, subByParent, folderNameById, auth }) {
  const ids = [];
  const ownerOf = new Map();
  for (const id of folderIds) {
    ids.push(id);
    ownerOf.set(id, id);
    for (const sub of subByParent.get(id) || []) {
      ids.push(sub.id);
      ownerOf.set(sub.id, id);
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
      filesByFolder.get(owner).push({ ...f, folderName: folderNameById.get(parent) || '' });
    }
  }
  return filesByFolder;
}

function cleanImages(files) {
  return (files || []).filter(
    (f) => String(f.mimeType || '').startsWith('image/') && !DEFECTIVE_COVER.test(String(f.name || ''))
  );
}

function newest(files) {
  return (
    files
      .slice()
      .sort((a, b) => String(b.modifiedTime || '').localeCompare(String(a.modifiedTime || '')))[0] || null
  );
}

// The newest clean cover artwork in a book's folders, for the home hero. A file
// flagged as defective is dropped, so a bad render can never reach the home page.
// A picture is cover art when its own name says so, or when it sits in a folder
// named "…Cover…" (a cover folder holds the cover, whatever its files are called).
export function pickHeroCover(files) {
  const candidates = cleanImages(files).filter(
    (f) => COVER_ART.test(String(f.name || '')) || COVER_ART.test(String(f.folderName || ''))
  );
  if (!candidates.length) return null;
  const isNewArt = (f) => (NEW_ART.test(f.name || '') ? 1 : 0);
  candidates.sort(
    (a, b) =>
      isNewArt(b) - isNewArt(a) || String(b.modifiedTime || '').localeCompare(String(a.modifiedTime || ''))
  );
  return candidates[0];
}

// The corrected cover for a book whose artwork prints the wrong author name:
// the picture marked as the new art (…NEW-COVER-ART…), or failing that a
// cover-named picture that carries the book's own record author in its file
// name. Anything marked defective is ignored, so a known-bad render is never
// applied as a fix. Null when Drive has nothing usable yet.
export function pickCorrectedCover(files, authorKey) {
  const images = cleanImages(files);
  const marked = images.filter((f) => NEW_ART.test(String(f.name || '')));
  if (marked.length) return newest(marked);
  if (!authorKey) return null;
  const authored = images.filter(
    (f) =>
      (COVER_ART.test(String(f.name || '')) || COVER_ART.test(String(f.folderName || ''))) &&
      norm(f.name).includes(authorKey)
  );
  return newest(authored);
}