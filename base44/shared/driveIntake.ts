import {
  INTAKE_ROOT,
  INTAKE_FOLDERS,
  parseDriveVersion,
  validateIntakePackage,
} from './productionStages.ts';

// Shared Drive intake scanner used by both the admin "Drive Sync" page
// (driveScan) and the automated watcher (driveWatchSync). Lists the
// Books_Upload_Ready root and its NNN_Title-Name book folders, enumerates the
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
    const params = new URLSearchParams({ q, fields: `${fields},nextPageToken`, pageSize: '1000' });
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

// NNN_Title-Name -> { seq, title }. "001_The-Hidden-Map" -> "The Hidden Map".
export function parseBookFolder(name) {
  const m = String(name || '').match(/^(\d{1,4})[_\-\s]+(.+)$/);
  if (!m) return { seq: null, title: name };
  const title = m[2].replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { seq: m[1], title };
}

// Scan the intake root and return validated package previews.
// `base44` must be a client with asServiceRole (connectors + entities).
export async function scanIntakePackages(base44, options = {}) {
  const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
  const auth = { Authorization: `Bearer ${accessToken}` };

  const folders = await driveList(
    "mimeType='application/vnd.google-apps.folder' and trashed=false",
    'files(id,name,parents)',
    auth
  );

  // Intake root: a specific folder id if provided, else the folder named
  // exactly "Books_Upload_Ready".
  const root = options.rootFolderId
    ? folders.find((f) => f.id === options.rootFolderId)
    : folders.find((f) => f.name === INTAKE_ROOT);
  if (!root) {
    return { groups: [], uploadRootFound: false, total: 0, rootId: null };
  }

  // Book folders = direct children of the root.
  const bookFolders = folders.filter((f) => f.parents && f.parents[0] === root.id);

  // Subfolders of every book folder, keyed by parent (book folder id).
  const subByParent = new Map();
  for (const f of folders) {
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

  return { groups, uploadRootFound: true, total: groups.length, rootId: root.id };
}