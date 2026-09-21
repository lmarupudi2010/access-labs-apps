import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

// Admin-only: scan the owner's Google Drive ("Books to Upload" folder and its
// subfolders) for book PDFs. Each book is encoded in its filename:
//   <Title>_INTERIOR.pdf          -> interior (extracted into BookPage records)
//   <Title>_COVER-WRAP.pdf        -> cover (stored + first page rendered)
//   <Title>_PUBLISHING-GUIDE.pdf  -> ignored
// Files are grouped by parsed title and matched to existing Book records by
// slug. Returns a preview list only — no file contents are downloaded and no
// Drive folder IDs leak to guest APIs (this endpoint is admin-gated).

function norm(s) {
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
      throw new Error(`Drive list failed (${r.status}): ${t.slice(0, 200)}`);
    }
    const j = await r.json();
    items.push(...(j.files || []));
    pageToken = j.nextPageToken || null;
  } while (pageToken);
  return items;
}

// Parse a Drive PDF filename into { kind, title }. kind is interior/cover/guide.
function parsePdf(name) {
  const base = name.replace(/\.pdf$/i, '');
  const lower = base.toLowerCase();
  const types = [
    { re: /publishing[-_ ]?guide/, kind: 'guide' },
    { re: /cover[-_ ]?wrap/, kind: 'cover' },
    { re: /interior/, kind: 'interior' },
  ];
  let kind = null;
  let cut = -1;
  for (const t of types) {
    const m = lower.match(t.re);
    if (m) { kind = t.kind; cut = m.index; break; }
  }
  if (!kind) return null;
  if (kind === 'guide') return { kind: 'guide' };
  let titlePart = base.slice(0, cut);
  titlePart = titlePart.replace(/^0*\d+[_\-\s]+/, ''); // leading sequence number
  titlePart = titlePart.replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { kind, title: titlePart };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'admin only' }, { status: 403 });
    }
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    const folders = await driveList(
      "mimeType='application/vnd.google-apps.folder' and trashed=false",
      'files(id,name,parents)',
      auth
    );
    const folderById = new Map(folders.map((f) => [f.id, f]));

    // Upload root = any folder whose name normalizes to include "upload".
    const rootIds = new Set();
    for (const f of folders) {
      if (norm(f.name).includes('upload')) rootIds.add(f.id);
    }
    const uploadRootFound = rootIds.size > 0;

    function underRoot(folderId) {
      let cur = folderById.get(folderId);
      let depth = 0;
      while (cur && depth < 12) {
        if (rootIds.has(cur.id)) return true;
        const pid = cur.parents && cur.parents[0];
        cur = pid ? folderById.get(pid) : null;
        depth++;
      }
      return false;
    }

    const pdfs = await driveList(
      "mimeType='application/pdf' and trashed=false",
      'files(id,name,parents,size,modifiedTime)',
      auth
    );

    const groups = new Map(); // slug -> { title, slug, interior: [], cover: [] }
    for (const p of pdfs) {
      const parentId = p.parents && p.parents[0];
      if (!parentId || !underRoot(parentId)) continue;
      const parsed = parsePdf(p.name);
      if (!parsed || parsed.kind === 'guide' || !parsed.title) continue;
      const slug = norm(parsed.title);
      if (!slug) continue;
      if (!groups.has(slug)) {
        groups.set(slug, { title: parsed.title, slug, interior: [], cover: [] });
      }
      const g = groups.get(slug);
      const entry = { id: p.id, name: p.name, size: Number(p.size || 0), modified: p.modifiedTime || '' };
      g[parsed.kind].push(entry);
    }

    const books = await base44.asServiceRole.entities.Book.list(null, 500);
    const bookBySlug = new Map();
    for (const b of books || []) {
      bookBySlug.set(norm(b.title), b);
    }

    const byNewest = (a, b) => (b.modified || '').localeCompare(a.modified || '');
    const out = [];
    for (const g of groups.values()) {
      const interior = (g.interior.slice().sort(byNewest))[0] || null;
      const cover = (g.cover.slice().sort(byNewest))[0] || null;
      if (!interior) continue; // nothing to import without an interior PDF
      const book = bookBySlug.get(g.slug) || null;
      const alreadyImported = !!(book && (book.importStatus === 'ready' || book.isPublished));
      out.push({
        key: g.slug,
        title: g.title,
        interior,
        cover,
        matchedBookId: book ? book.id : null,
        matchedTitle: book ? book.title : null,
        alreadyImported,
      });
    }

    return Response.json({ groups: out, uploadRootFound, total: out.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}