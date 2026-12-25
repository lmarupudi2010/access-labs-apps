import {
  INTAKE_FOLDERS,
  parseDriveVersion,
  validateIntakePackage,
} from './productionStages.ts';
import { BOOK_FOLDER_NAME } from './bookFolderNames.ts';

// Shared Drive intake scanner used by both the admin "Drive Sync" page
// (driveScan) and the automated watcher (driveWatchSync). Lists the
// Books_Upload_Ready root and its numbered Title-Name book folders, enumerates the
// six numbered subfolders and their files, and returns validated package
// previews — no file contents are downloaded.

export function norm(s) {
  return (s || '')
    .toLowerCase()
    .replace(/['’`]/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function driveList(q, fields, auth) {
  const items = [];
  let pageToken = null;
  do {
    const params = new URLSearchParams({
      q,
      fields: `${fields},nextPageToken`,
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const r = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, { headers: auth });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      throw new Error(`Drive list failed (${r.status}) [q=${q.slice(0, 120)}]: ${t.slice(0, 160)}`);
    }
    const j = await r.json();
    items.push(...(j.files || []));
    pageToken = j.nextPageToken || null;
  } while (pageToken);
  return items;
}

// The intake root folder, found by its name in any spelling: the tree on Drive
// is called "Books Upload Ready", while older code looked for the underscored
// "Books_Upload_Ready" and so never found it at all. A narrow name search keeps
// this to one small request.
//
// Several folders carry that name — an empty one and a partial copy sit beside
// the real tree — so the root is the one that actually holds book folders: the
// folder with the most numbered Title-Name children wins.
export async function findIntakeRoot(auth) {
  const candidates = await driveList(
    "mimeType='application/vnd.google-apps.folder' and trashed=false and name contains 'Upload'",
    'files(id,name)',
    auth
  );
  const matching = candidates.filter((f) => norm(f.name) === 'books-upload-ready');
  if (!matching.length) return null;

  let best = null;
  let bestScore = -1;
  for (const folder of matching) {
    const kids = await driveList(
      `'${folder.id}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
      'files(id,name)',
      auth
    );
    const numbered = kids.filter((k) => BOOK_FOLDER_NAME.test(String(k.name || ''))).length;
    const score = numbered * 10000 + kids.length;
    if (score > bestScore) {
      bestScore = score;
      best = folder;
    }
  }
  return best;
}

// One folder's metadata, or null when it does not exist (a stale saved id).
async function driveFolder(auth, id) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${id}?fields=id,name,mimeType&supportsAllDrives=true`,
    { headers: auth }
  );
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Drive folder lookup failed (${r.status})`);
  return await r.json();
}

// {fullNumber}_Title-Name -> { seq, title }. "001_The-Hidden-Map" -> "The Hidden Map".
// The whole digit run is taken, so "10022_Title" is 10022. A B suffix such as
// "868B_Title" has a letter between the digits and the delimiter, so it stays
// unmatched rather than being read as 868.
export function parseBookFolder(name) {
  const m = String(name || '').match(/^(\d+)[_\-\s]+(.+)$/);
  if (!m) return { seq: null, title: name };
  const title = m[2].replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { seq: m[1], title };
}

// Scan the intake root and return validated package previews.
// `base44` must be a client with asServiceRole (connectors + entities).
export async function scanIntakePackages(base44, options = {}) {
  const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
  const auth = { Authorization: `Bearer ${accessToken}` };

  // Intake root: the saved folder id when it still exists, else the folder named
  // "Books Upload Ready" in any spelling.
  let root = options.rootFolderId ? await driveFolder(auth, options.rootFolderId) : null;
  if (!root) root = await findIntakeRoot(auth);
  if (!root) {
    return { groups: [], uploadRootFound: false, total: 0, rootId: null, bookFolderCount: 0 };
  }

  // Book folders = direct children of the root, asked of the root itself. Listing
  // the intake tree this way (instead of pulling every folder in the whole Drive
  // and filtering afterwards) means the set can never be cut short by a cap on a
  // whole-Drive listing: the answer is exactly the root's own children, paged to
  // the last one.
  const bookFolders = await driveList(
    `'${root.id}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    'files(id,name,parents)',
    auth
  );

  // Subfolders of every book folder (01_Cover, 02_Interior, …), one chunk of
  // parent ids per request.
  const subfolders = [];
  for (let i = 0; i < bookFolders.length; i += 20) {
    const chunk = bookFolders.slice(i, i + 20).map((f) => `'${f.id}' in parents`);
    const rows = await driveList(
      `mimeType='application/vnd.google-apps.folder' and trashed=false and (${chunk.join(' or ')})`,
      'files(id,name,parents)',
      auth
    );
    subfolders.push(...rows);
  }

  // Subfolders keyed by parent (book folder id).
  const subByParent = new Map();
  for (const f of subfolders) {
    const pid = f.parents && f.parents[0];
    if (!pid) continue;
    if (!subByParent.has(pid)) subByParent.set(pid, []);
    subByParent.get(pid).push(f);
  }

  // Collect every subfolder id (across all books) to fetch their files.
  const allSubIds = [];
  for (const subs of subByParent.values()) {
    for (const s of subs) allSubIds.push(s.id);
  }

  const parentFiles = new Map(); // subfolderId -> [files]
  if (allSubIds.length) {
    // Chunk subfolder IDs so the query URL stays well under Drive's limit.
    const CHUNK = 20;
    for (let i = 0; i < allSubIds.length; i += CHUNK) {
      const chunk = allSubIds.slice(i, i + CHUNK);
      const q = chunk.map((id) => `'${id}' in parents`).join(' or ');
      const files = await driveList(
        `trashed=false and (${q})`,
        'files(id,name,parents,size,modifiedTime)',
        auth
      );
      for (const f of files) {
        const pid = f.parents && f.parents[0];
        if (!pid) continue;
        if (!parentFiles.has(pid)) parentFiles.set(pid, []);
        parentFiles.get(pid).push(f);
      }
    }
  }

  // Match to existing books by slug of the parsed title.
  const books = await base44.asServiceRole.entities.Book.list(null, 500);
  const bookBySlug = new Map();
  for (const b of books || []) bookBySlug.set(norm(b.title), b);

  const groups = [];
  for (const bf of bookFolders) {
    const { seq, title } = parseBookFolder(bf.name);
    const subs = subByParent.get(bf.id) || [];
    const subByName = new Map(subs.map((s) => [s.name, s]));

    const foldersMap = {};
    for (const f of INTAKE_FOLDERS) {
      // Match subfolder by exact name or leading prefix (e.g. "01_Cover").
      const sub = subByName.get(f.key) || subs.find((s) => s.name.startsWith(f.key));
      if (sub) {
        foldersMap[f.key] = (parentFiles.get(sub.id) || []).map((file) => ({
          id: file.id,
          name: file.name,
          size: Number(file.size || 0),
          modified: file.modifiedTime || '',
          version: parseDriveVersion(file.name),
        }));
      } else {
        foldersMap[f.key] = [];
      }
    }

    const validation = validateIntakePackage({ folders: foldersMap });
    const slug = norm(title);
    const book = bookBySlug.get(slug) || null;

    groups.push({
      key: bf.id,
      titleId: bf.name,
      seq,
      title,
      slug,
      folders: foldersMap,
      versions: validation.versions,
      versionMatch: validation.versionMatch,
      missingFolders: validation.missingFolders,
      missingFiles: validation.missingFiles,
      audioSubstitute: validation.audioSubstitute,
      matchedBookId: book ? book.id : null,
      matchedTitle: book ? book.title : null,
      alreadyImported: !!(book && (book.importStatus === 'ready' || book.isPublished)),
    });
  }

  // Sort by sequence number then title.
  groups.sort((a, b) => (a.seq || '9999').localeCompare(b.seq || '9999') || a.title.localeCompare(b.title));

  return {
    groups,
    uploadRootFound: true,
    total: groups.length,
    rootId: root.id,
    bookFolderCount: bookFolders.length,
  };
}