import {
  INTAKE_FOLDERS,
  parseDriveVersion,
  validateIntakePackage,
} from './productionStages.ts';
import {
  BOOK_FOLDER_NAME,
  bookFolderNumber,
  folderNameMatchesNumber,
  normalizeFolderNumber,
} from './bookFolderNames.ts';
import { parseCsv } from './csvParse.ts';

// Thousand-block folders are named as a closed range, such as 0001-0999 or
// 10000-10999. They sit under _Book-Blocks and, on the current Drive, also as
// children of Books Upload Ready. A book folder name never matches this.
export const THOUSAND_BLOCK_NAME = /^\d{4,5}-\d{4,5}$/;
export const BOOK_BLOCKS_FOLDER = '_Book-Blocks';
export const INDEX_FILE_NAME = 'INDEX.csv';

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

async function driveDownloadText(auth, id) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`,
    { headers: auth }
  );
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    throw new Error(`Drive download failed (${r.status}): ${t.slice(0, 160)}`);
  }
  return await r.text();
}

// The intake root folder, found by its name in any spelling: the tree on Drive
// is called "Books Upload Ready", while older code looked for the underscored
// "Books_Upload_Ready" and so never found it at all. A narrow name search keeps
// this to one small request.
//
// Several folders carry that name — an empty one and a partial copy sit beside
// the real tree, and each thousand block now has its own Books Upload Ready —
// so the root is the top-level folder that actually holds book folders: nested
// copies under _Book-Blocks or a range folder are skipped, and among the rest
// the folder with the most numbered Title-Name children wins.
export async function findIntakeRoot(auth) {
  const candidates = await driveList(
    "mimeType='application/vnd.google-apps.folder' and trashed=false and name contains 'Upload'",
    'files(id,name,parents)',
    auth
  );
  const matching = candidates.filter((f) => norm(f.name) === 'books-upload-ready');
  if (!matching.length) return null;

  const topLevel = [];
  for (const folder of matching) {
    if (await isNestedIntakeCopy(auth, folder)) continue;
    topLevel.push(folder);
  }
  const pool = topLevel.length ? topLevel : matching;

  let best = null;
  let bestScore = -1;
  for (const folder of pool) {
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

export function isThousandBlockName(name) {
  return THOUSAND_BLOCK_NAME.test(String(name || '').trim());
}

export function isStoryCategoryName(name) {
  const key = norm(name);
  return key === 'stories' || key === 'books-upload-ready';
}

export function isColoringCategoryName(name) {
  const key = norm(name);
  return key === 'coloring-books' || key === 'coloringbooks' || key === 'coloring';
}

export function indexCategoryKind(category) {
  const key = norm(category);
  if (key === 'stories' || key === 'books-upload-ready') return 'story';
  if (key === 'coloring-books' || key === 'coloringbooks' || key === 'coloring') return 'coloring';
  return 'other';
}

// G:\My Drive\Books Upload Ready\1003_Title -> ['Books Upload Ready', '1003_Title']
// F:\Stories\1003_Title is not on the connected Google Drive, so callers skip it.
export function driveRelativeSegments(path) {
  const raw = String(path || '').trim().replace(/\//g, '\\');
  if (!raw) return [];
  const parts = raw.split('\\').map((part) => part.trim()).filter(Boolean);
  if (parts[0] && /^[a-zA-Z]:$/.test(parts[0])) parts.shift();
  if (parts[0] && norm(parts[0]) === 'my-drive') parts.shift();
  return parts;
}

export function isGoogleDrivePath(path) {
  const raw = String(path || '').trim();
  return /^g:/i.test(raw) || /(?:^|[\\/])my drive(?:[\\/]|$)/i.test(raw);
}

export function parseIndexRows(text) {
  const { rows } = parseCsv(text);
  return (rows || []).filter((row) => String(row.number || '').trim() || String(row.folder_name || '').trim());
}

// Where a numbered index row can sit on the connected Drive. Current flat
// folders stay first, then the planned block path, then the matching category
// folders. An F: path is never walked: Base44 reads Google Drive, which is G.
export function indexLookupTargets(row) {
  const kind = indexCategoryKind(row?.category);
  const folderName = String(row?.folder_name || '').trim();
  const block = String(row?.thousand_block || '').trim();
  const targets = [];
  const add = (segments) => {
    if (!segments?.length || !folderName) return;
    const key = segments.join('\\');
    if (!targets.some((item) => item.join('\\') === key)) targets.push(segments);
  };

  const moved = /^(yes|true|1)$/i.test(String(row?.moved || '').trim());
  const pathOrder = moved
    ? [row?.planned_path, row?.current_path]
    : [row?.current_path, row?.planned_path];
  for (const path of pathOrder) {
    if (!isGoogleDrivePath(path)) continue;
    add(driveRelativeSegments(path));
  }

  if (kind === 'story' && folderName) {
    add(['Books Upload Ready', folderName]);
    add(['Stories', folderName]);
    if (isThousandBlockName(block)) {
      add([BOOK_BLOCKS_FOLDER, block, folderName]);
      add([BOOK_BLOCKS_FOLDER, block, 'Books Upload Ready', folderName]);
      add([BOOK_BLOCKS_FOLDER, block, 'Stories', folderName]);
    }
  }
  if (kind === 'coloring' && folderName) {
    add(['Coloring books', folderName]);
    add(['Coloring Books', folderName]);
    if (isThousandBlockName(block)) {
      add([BOOK_BLOCKS_FOLDER, block, 'Coloring books', folderName]);
      add([BOOK_BLOCKS_FOLDER, block, folderName]);
    }
  }
  return { kind, folderName, targets };
}

// A copy of Books Upload Ready that lives inside a thousand block is not the
// intake root. The parent of a nested copy is the range folder itself.
async function isNestedIntakeCopy(auth, folder) {
  const parentId = folder?.parents && folder.parents[0];
  if (!parentId) return false;
  const parent = await driveFolder(auth, parentId);
  if (!parent) return false;
  if (parent.name === BOOK_BLOCKS_FOLDER || isThousandBlockName(parent.name)) return true;
  const grandId = parent.parents && parent.parents[0];
  if (!grandId) return false;
  const grand = await driveFolder(auth, grandId);
  return Boolean(grand && grand.name === BOOK_BLOCKS_FOLDER);
}

async function isNestedNamedFolder(auth, folder) {
  const parentId = folder?.parents && folder.parents[0];
  if (!parentId) return false;
  const parent = await driveFolder(auth, parentId);
  if (!parent) return false;
  if (parent.name === BOOK_BLOCKS_FOLDER || isThousandBlockName(parent.name)) return true;
  const grandId = parent.parents && parent.parents[0];
  if (!grandId) return false;
  const grand = await driveFolder(auth, grandId);
  return Boolean(grand && grand.name === BOOK_BLOCKS_FOLDER);
}

async function listChildFolders(auth, parentId) {
  return driveList(
    `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    'files(id,name,parents)',
    auth
  );
}

function numberedFolders(folders) {
  return (folders || []).filter((folder) => BOOK_FOLDER_NAME.test(String(folder.name || '')));
}

// Numbered book folders inside one thousand-block folder: books sitting
// directly in the range, books inside that range's Books Upload Ready, and
// books inside that range's Stories folder. Coloring books stay in their own
// category folder and are listed separately.
async function listBookFoldersInsideBlock(auth, block) {
  const kids = await listChildFolders(auth, block.id);
  const books = [];
  for (const kid of kids) {
    if (BOOK_FOLDER_NAME.test(String(kid.name || ''))) {
      books.push(kid);
      continue;
    }
    if (!isStoryCategoryName(kid.name)) continue;
    const nested = await listChildFolders(auth, kid.id);
    books.push(...numberedFolders(nested));
  }
  return books;
}

async function listColoringFoldersInsideBlock(auth, block) {
  const kids = await listChildFolders(auth, block.id);
  const books = [];
  for (const kid of kids) {
    if (BOOK_FOLDER_NAME.test(String(kid.name || '')) && /coloring/i.test(String(kid.name || ''))) {
      books.push(kid);
      continue;
    }
    if (!isColoringCategoryName(kid.name)) continue;
    const nested = await listChildFolders(auth, kid.id);
    books.push(...numberedFolders(nested));
  }
  return books;
}

async function listBlockRoots(auth) {
  return driveList(
    `mimeType='application/vnd.google-apps.folder' and trashed=false and name='${BOOK_BLOCKS_FOLDER}'`,
    'files(id,name,parents)',
    auth
  );
}

async function forEachThousandBlock(auth, rootId, visit) {
  const seenBlocks = new Set();
  const considerBlock = async (block) => {
    if (!block?.id || seenBlocks.has(block.id) || !isThousandBlockName(block.name)) return;
    seenBlocks.add(block.id);
    await visit(block);
  };

  if (rootId) {
    const rootKids = await listChildFolders(auth, rootId);
    for (const kid of rootKids) await considerBlock(kid);
  }

  for (const blockRoot of await listBlockRoots(auth)) {
    const ranges = await listChildFolders(auth, blockRoot.id);
    for (const range of ranges) await considerBlock(range);
  }
}

// Book folders that live in thousand-block folders, including _Book-Blocks
// ranges such as 10000-10999 and range folders that sit under the intake root.
export async function listThousandBlockBookFolders(auth, rootId) {
  const books = [];
  await forEachThousandBlock(auth, rootId, async (block) => {
    books.push(...(await listBookFoldersInsideBlock(auth, block)));
  });
  return books;
}

async function findTopLevelNamedFolder(auth, nameQuery, matcher) {
  const candidates = await driveList(
    `mimeType='application/vnd.google-apps.folder' and trashed=false and ${nameQuery}`,
    'files(id,name,parents)',
    auth
  );
  const matching = candidates.filter((folder) => matcher(folder.name));
  if (!matching.length) return null;
  const topLevel = [];
  for (const folder of matching) {
    if (await isNestedNamedFolder(auth, folder)) continue;
    topLevel.push(folder);
  }
  const pool = topLevel.length ? topLevel : matching;
  let best = null;
  let bestScore = -1;
  for (const folder of pool) {
    const kids = await listChildFolders(auth, folder.id);
    const numbered = numberedFolders(kids).length;
    const score = numbered * 10000 + kids.length;
    if (score > bestScore) {
      bestScore = score;
      best = folder;
    }
  }
  return best;
}

export async function findStoriesRoot(auth) {
  return findTopLevelNamedFolder(auth, "name='Stories'", (name) => norm(name) === 'stories');
}

export async function findColoringRoot(auth) {
  return findTopLevelNamedFolder(
    auth,
    "name contains 'Coloring'",
    (name) => isColoringCategoryName(name)
  );
}

async function findIndexFile(auth) {
  const files = await driveList(
    `name='${INDEX_FILE_NAME}' and trashed=false`,
    'files(id,name,parents)',
    auth
  );
  for (const file of files) {
    const parentId = file.parents && file.parents[0];
    if (!parentId) continue;
    const parent = await driveFolder(auth, parentId);
    if (parent && parent.name === BOOK_BLOCKS_FOLDER) return file;
  }
  return files[0] || null;
}

const indexCache = new WeakMap();

export async function readDriveIndex(auth) {
  if (auth && indexCache.has(auth)) return indexCache.get(auth);
  try {
    const file = await findIndexFile(auth);
    const rows = file?.id ? parseIndexRows(await driveDownloadText(auth, file.id)) : [];
    if (auth) indexCache.set(auth, rows);
    return rows;
  } catch {
    if (auth) indexCache.set(auth, []);
    return [];
  }
}

async function childrenOf(auth, parentId, cache) {
  const key = `children:${parentId}`;
  if (cache.has(key)) return cache.get(key);
  const kids = parentId === 'root'
    ? await driveList(
      `'root' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
      'files(id,name,parents)',
      auth
    )
    : await listChildFolders(auth, parentId);
  cache.set(key, kids);
  return kids;
}

async function findChildFolderNamed(auth, parentId, name, cache) {
  const kids = await childrenOf(auth, parentId, cache);
  const wanted = String(name || '');
  return kids.find((folder) => folder.name === wanted)
    || kids.find((folder) => norm(folder.name) === norm(wanted))
    || null;
}

async function resolveDriveSegments(auth, segments, cache) {
  let parentId = 'root';
  let folder = null;
  for (const segment of segments || []) {
    const key = `${parentId}/${norm(segment)}`;
    if (cache.has(key)) {
      folder = cache.get(key);
    } else {
      folder = await findChildFolderNamed(auth, parentId, segment, cache);
      cache.set(key, folder);
    }
    if (!folder?.id) return null;
    parentId = folder.id;
  }
  return folder;
}

async function listIndexFoldersByKind(auth, kind) {
  const rows = await readDriveIndex(auth);
  const cache = new Map();
  const found = [];
  const seenIds = new Set();
  for (const row of rows) {
    const lookup = indexLookupTargets(row);
    if (lookup.kind !== kind) continue;
    for (const segments of lookup.targets) {
      const folder = await resolveDriveSegments(auth, segments, cache);
      if (!folder?.id || seenIds.has(folder.id)) continue;
      if (!BOOK_FOLDER_NAME.test(String(folder.name || ''))) continue;
      seenIds.add(folder.id);
      found.push(folder);
      break;
    }
  }
  return found;
}

async function listCurrentColoringRoots(auth) {
  const coloring = await findColoringRoot(auth);
  if (!coloring?.id) return [];
  return numberedFolders(await listChildFolders(auth, coloring.id));
}

async function listBlockColoringFolders(auth, rootId) {
  const books = [];
  await forEachThousandBlock(auth, rootId, async (block) => {
    books.push(...(await listColoringFoldersInsideBlock(auth, block)));
  });
  return books;
}

// Keep every current root child, then add a block folder only when that book
// number is not already present at the root. A later move can take the root
// copy away; until then the root scan stays the source for that number.
export function mergeRootAndBlockBookFolders(rootFolders, blockFolders) {
  const seenIds = new Set();
  const seenNumbers = new Set();
  const merged = [];
  for (const folder of rootFolders || []) {
    if (!folder?.id || seenIds.has(folder.id)) continue;
    seenIds.add(folder.id);
    merged.push(folder);
    const number = normalizeFolderNumber(bookFolderNumber(folder.name));
    if (number) seenNumbers.add(number);
  }
  for (const folder of blockFolders || []) {
    if (!folder?.id || seenIds.has(folder.id)) continue;
    if (!BOOK_FOLDER_NAME.test(String(folder.name || ''))) continue;
    const number = normalizeFolderNumber(bookFolderNumber(folder.name));
    if (number && seenNumbers.has(number)) continue;
    seenIds.add(folder.id);
    if (number) seenNumbers.add(number);
    merged.push(folder);
  }
  return merged;
}

export async function listBlockAndIndexBookFolders(auth, rootId) {
  const [indexFolders, blockFolders] = await Promise.all([
    listIndexFoldersByKind(auth, 'story'),
    listThousandBlockBookFolders(auth, rootId),
  ]);
  return mergeRootAndBlockBookFolders(indexFolders, blockFolders);
}

const intakeListCache = new WeakMap();
const coloringListCache = new WeakMap();

export async function listIntakeBookFolders(auth, root) {
  const cacheKey = root?.id || '';
  const cached = auth && intakeListCache.get(auth);
  if (cached && cached.key === cacheKey) return cached.folders;
  const rootFolders = root?.id ? await listChildFolders(auth, root.id) : [];
  const storiesRoot = await findStoriesRoot(auth);
  const storyFolders = storiesRoot?.id ? numberedFolders(await listChildFolders(auth, storiesRoot.id)) : [];
  const current = mergeRootAndBlockBookFolders(rootFolders, storyFolders);
  const extras = await listBlockAndIndexBookFolders(auth, root?.id);
  const folders = mergeRootAndBlockBookFolders(current, extras);
  if (auth) intakeListCache.set(auth, { key: cacheKey, folders });
  return folders;
}

export async function listColoringBookFolders(auth, rootId) {
  const cacheKey = rootId || '';
  const cached = auth && coloringListCache.get(auth);
  if (cached && cached.key === cacheKey) return cached.folders;
  const current = await listCurrentColoringRoots(auth);
  const [indexFolders, blockFolders] = await Promise.all([
    listIndexFoldersByKind(auth, 'coloring'),
    listBlockColoringFolders(auth, rootId),
  ]);
  const folders = mergeRootAndBlockBookFolders(current, mergeRootAndBlockBookFolders(indexFolders, blockFolders));
  if (auth) coloringListCache.set(auth, { key: cacheKey, folders });
  return folders;
}

// Root first, then thousand-block folders, Stories, and the index. Callers that
// already search the rest of Drive keep that search as the last fallback.
export async function findIntakeBookFolder(auth, root, number) {
  const padded = normalizeFolderNumber(number);
  if (!padded) return null;
  if (root?.id) {
    const rootKids = await listChildFolders(auth, root.id);
    const atRoot = rootKids.find((folder) => folderNameMatchesNumber(folder.name, padded));
    if (atRoot) return atRoot;
  }
  const folders = await listIntakeBookFolders(auth, root);
  return folders.find((folder) => folderNameMatchesNumber(folder.name, padded)) || null;
}

export async function findColoringBookFolder(auth, number, rootId) {
  const padded = normalizeFolderNumber(number);
  if (!padded) return null;
  const folders = await listColoringBookFolders(auth, rootId);
  return folders.find((folder) => folderNameMatchesNumber(folder.name, padded)) || null;
}

export async function listImmediateChildFolders(auth, parentIds) {
  const folders = [];
  const ids = (parentIds || []).filter(Boolean);
  for (let i = 0; i < ids.length; i += 20) {
    const chunk = ids.slice(i, i + 20).map((id) => `'${id}' in parents`);
    const rows = await driveList(
      `mimeType='application/vnd.google-apps.folder' and trashed=false and (${chunk.join(' or ')})`,
      'files(id,name,parents)',
      auth
    );
    folders.push(...rows);
  }
  return folders;
}

export async function listIntakeCoverTree(auth, root) {
  const listed = await listIntakeBookFolders(auth, root);
  const bookFolders = numberedFolders(listed);
  const subfolders = await listImmediateChildFolders(auth, bookFolders.map((folder) => folder.id));
  return { bookFolders, folders: [...bookFolders, ...subfolders] };
}

// One folder's metadata, or null when it does not exist (a stale saved id).
async function driveFolder(auth, id) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${id}?fields=id,name,mimeType,parents&supportsAllDrives=true`,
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
  // "Books Upload Ready" in any spelling. A missing root is not fatal: books
  // that now live only in a block or in Stories are still listed.
  let root = options.rootFolderId ? await driveFolder(auth, options.rootFolderId) : null;
  if (!root) root = await findIntakeRoot(auth);

  // Book folders = direct children of the root, asked of the root itself, plus
  // numbered folders inside thousand-block folders, Stories, and the index.
  // Listing the intake tree this way (instead of pulling every folder in the
  // whole Drive and filtering afterwards) means the set can never be cut short
  // by a cap on a whole-Drive listing.
  const bookFolders = await listIntakeBookFolders(auth, root);
  if (!root && !bookFolders.length) {
    return { groups: [], uploadRootFound: false, total: 0, rootId: null, bookFolderCount: 0 };
  }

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
    uploadRootFound: Boolean(root) || bookFolders.length > 0,
    total: groups.length,
    rootId: root?.id || null,
    bookFolderCount: bookFolders.length,
  };
}
