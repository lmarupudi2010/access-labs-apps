import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { uploadPublicAsset, assetKey } from '../../shared/r2Storage.ts';
import { findIntakeRoot } from '../../shared/driveIntake.ts';
import { parseReadForMeHtml } from '../../shared/readForMeHtml.ts';
import {
  decodeHtml,
  decodeImage,
  imgOf,
  pagesFromReaderHtml,
  textOf,
} from '../../shared/readerHtmlPages.ts';

// Admin-only repair: give a published book the reader pages it is missing.
//
// For each book it opens that book's own numbered folder in Books Upload Ready
// and takes the page content from what the publisher already put there:
//   1. the folder's illustrated reader file (Read-for-Me / Read-Along /
//      Read-to-Myself), which carries one entry per page — its words, and its
//      picture as a data URI that is uploaded so the reader can show it; the
//      file itself is hosted too, and the book is marked as having a Read for Me
//      edition.
//   2. otherwise the manuscript in 05_Metadata, whose `### Scene NN` blocks are
//      the book's own page-by-page text.
// Nothing is invented: a book with neither source is reported back untouched.
//
// It never changes price, isFree, isPublished, status or any other book field,
// never deletes anything, and is safe to run again: a book that already has
// published pages is skipped.

const MAX_PAGES = 140;
const ART_CONCURRENCY = 5;
const MAX_HTML_BYTES = 12 * 1024 * 1024;

async function driveList(auth: any, q: string, fields = 'files(id,name,mimeType,size)') {
  const items: any[] = [];
  let pageToken: string | null = null;
  do {
    const params = new URLSearchParams({
      q,
      fields: `${fields},nextPageToken`,
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
      headers: auth,
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`Drive list failed (${res.status})`);
    const json = await res.json();
    items.push(...(json.files || []));
    pageToken = json.nextPageToken || null;
  } while (pageToken);
  return items;
}

// A file's own text. A reader kept as a Google Doc cannot be downloaded with
// alt=media, so it is exported as HTML instead.
async function driveText(auth: any, file: any) {
  const isDoc = /google-apps\.document/i.test(String(file?.mimeType || ''));
  const url = isDoc
    ? `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/html`
    : `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`;
  const res = await fetch(url, { headers: auth, signal: AbortSignal.timeout(60000) });
  return res.ok ? await res.text() : '';
}

function escapeHtml(value: string) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// One `<p>` per paragraph, markdown emphasis removed. The reader's own page
// text is stored as HTML (that is the shape every existing page uses).
function toPageHtml(text: string) {
  const clean = String(text || '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|$)/g, '$1$2')
    .replace(/^\s*[-•]\s+/gm, '');
  return clean
    .split(/\n\s*\n/)
    .map((para) => para.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((para) => `<p>${escapeHtml(para)}</p>`)
    .join('');
}

// The manuscript's own page-by-page blocks: `### Scene 07 - Title (pages 18-19)`
// followed by that page's words. Any other heading closes the block.
function pagesFromManuscript(markdown: string) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const startRe = /^\s{0,3}(?:#{1,4}\s*)?(?:\*\*)?(?:Scene|Chapter|Page)\s+(\d{1,3})\b/i;
  const pages: { number: number; text: string }[] = [];
  let current: { number: number; text: string } | null = null;
  for (const line of lines) {
    if (startRe.test(line)) {
      if (current && current.text.trim()) pages.push(current);
      current = { number: pages.length + 1, text: '' };
      continue;
    }
    if (/^\s{0,3}#{1,4}\s+\S/.test(line)) {
      if (current && current.text.trim()) pages.push(current);
      current = null;
      continue;
    }
    if (current) current.text += `${line}\n`;
  }
  if (current && current.text.trim()) pages.push(current);
  return pages;
}

// The book's page pictures in 04_Images, by scene number. A `_Corrected` folder
// inside it wins, because those are the art the publisher re-cut.
async function sceneImages(auth: any, imageFolder: any) {
  if (!imageFolder) return new Map<number, any>();
  const kids = await driveList(auth, `'${imageFolder.id}' in parents and trashed=false`);
  const map = new Map<number, any>();
  const remember = (files: any[]) => {
    for (const file of files) {
      const m = String(file.name || '').match(/scene[\s_-]*(\d{1,3})\b/i);
      if (!m) continue;
      const n = Number(m[1]);
      // A corrected picture replaces the original for that scene.
      if (!map.has(n)) map.set(n, file);
    }
  };
  remember(kids.filter((k: any) => !k.mimeType.includes('folder')));
  // The publisher's re-cut art sits in a `_Corrected` folder beside the originals,
  // so it wins for the scenes it covers and the rest keep their own picture.
  const corrected = kids.find((k: any) => k.mimeType.includes('folder') && /correct/i.test(k.name));
  if (corrected) {
    const fixed = await driveList(auth, `'${corrected.id}' in parents and trashed=false`);
    for (const file of fixed) {
      const m = String(file.name || '').match(/scene[\s_-]*(\d{1,3})\b/i);
      if (m) map.set(Number(m[1]), file);
    }
  }
  return map;
}

async function mapLimit(items: any[], limit: number, fn: (item: any, index: number) => Promise<any>) {
  const out: any[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const i = cursor++;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

// Every reader file in the folder, best first: a real HTML Read-for-Me file, then
// a Read-Along, then the classroom Read-to-Myself, then anything else.
function readerFiles(files: any[]) {
  const named = files.filter((f) => /(read.?along|read.?for.?me|read.?to.?myself)/i.test(String(f.name)));
  const plain = named.filter((f) => /\.html$/i.test(String(f.name)) && /text\/html/i.test(String(f.mimeType || '')));
  const readers = plain.length ? plain : named;
  const rank = (f: any) =>
    /read.?for.?me/i.test(f.name) ? 0 : /read.?along/i.test(f.name) ? 1 : /read.?to.?myself/i.test(f.name) ? 2 : 3;
  return [...readers].sort((a, b) => rank(a) - rank(b));
}

export default async function (req: any) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const items = Array.isArray(body?.books) ? body.books.slice(0, 80) : [];
    if (!items.length) return Response.json({ error: 'books required' }, { status: 400 });
    const dryRun = body?.dryRun === true;
    const withArt = body?.art !== false;
    const budgetMs = Math.min(Number(body?.budgetMs) || 210000, 260000);
    const startedAt = Date.now();

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const root = await findIntakeRoot(auth);
    if (!root) return Response.json({ error: 'Intake folder not found' }, { status: 404 });
    const rootKids = await driveList(
      auth,
      `'${root.id}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
      'files(id,name)'
    );

    const results: any[] = [];
    for (const item of items) {
      const entry: any = { bookId: item.bookId, folder: String(item.folder || ''), title: item.title || '' };
      if (Date.now() - startedAt > budgetMs) {
        results.push({ ...entry, skipped: 'run out of time' });
        continue;
      }
      try {
        const book = await base44.asServiceRole.entities.Book
          .get(item.bookId)
          .catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)));
        if (!book) { results.push({ ...entry, error: 'book not found' }); continue; }
        entry.title = book.title;
        if (book.isPublished !== true) { results.push({ ...entry, skipped: 'not published' }); continue; }
        if (String(book.bookType || '') !== 'Storybook') {
          results.push({ ...entry, skipped: `bookType ${book.bookType || 'unset'}` });
          continue;
        }
        const number = String(item.folder || book.folderNumber || '').replace(/^0+(?=\d)/, '');
        if (!number || Number(number) > 1000) {
          results.push({ ...entry, skipped: 'folder number missing or above 1000' });
          continue;
        }

        const existing = await base44.asServiceRole.entities.BookPage
          .filter({ bookId: book.id, isPublished: true }, { limit: 1 })
          .then((page: any) => (page?.items || [])[0] || null)
          .catch(() => null);
        if (existing) { results.push({ ...entry, skipped: 'already has pages' }); continue; }

        const padded = String(number).padStart(3, '0');
        const folder = rootKids.find((f: any) => String(f.name).startsWith(`${padded}_`));
        if (!folder) { results.push({ ...entry, error: 'Drive folder not found' }); continue; }
        entry.driveFolder = folder.name;

        const kids = await driveList(auth, `'${folder.id}' in parents and trashed=false`);
        const subfolders = kids.filter((k: any) => k.mimeType.includes('folder'));
        const nested: any[] = [];
        for (const sub of subfolders) {
          const inner = await driveList(auth, `'${sub.id}' in parents and trashed=false`);
          nested.push(...inner.map((f: any) => ({ ...f, parent: sub.name })));
        }
        const allFiles = [...kids, ...nested];

        const metaFolder = subfolders.find((s: any) => /^0?5[_\s-]?metadata/i.test(s.name)) ||
          subfolders.find((s: any) => /metadata/i.test(s.name));
        const imageFolder = subfolders.find((s: any) => /^0?4[_\s-]?images/i.test(s.name)) ||
          subfolders.find((s: any) => /images/i.test(s.name));

        const readerCandidates = readerFiles(allFiles);
        let readerFile: any = null;
        const metaFiles = nested.filter((f: any) => !metaFolder || f.parent === metaFolder.name);
        // A manuscript is this book's own only when its name carries the book's
        // folder number or its title: a stray file copied in from another title
        // must never become this book's story text.
        const titleKey = String(book.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        const isOwn = (file: any) => {
          const name = String(file.name || '').toLowerCase();
          return name.includes(`${String(number).padStart(3, '0')}_`) || (titleKey.length > 6 && name.includes(titleKey.slice(0, 24)));
        };
        const manuscriptFile =
          metaFiles.find((f: any) => /Manuscript\.md$/i.test(f.name) && isOwn(f)) ||
          metaFiles.find((f: any) => /Manuscript\.txt$/i.test(f.name) && isOwn(f)) ||
          metaFiles.find((f: any) => /Structured-Manuscript\.txt$/i.test(f.name) && isOwn(f)) ||
          metaFiles.find((f: any) => /\.md$/i.test(f.name) && !/guide|bible|metadata/i.test(f.name) && isOwn(f));

        let rows: any[] = [];
        let source = '';
        let readerHtmlText = '';

        // The first reader file that really yields pages is the one used, and the
        // one hosted — a folder can hold more than one reader, and only some of
        // them carry usable page content.
        for (const candidate of readerCandidates) {
          const html = await driveText(auth, candidate);
          if (!html) continue;
          const parsed = pagesFromReaderHtml(html, book.title);
          let found = parsed
            ? parsed
                .slice(0, MAX_PAGES)
                .map((row) => ({ text: textOf(row), img: imgOf(row), alt: String(row.alt || '').trim() }))
                .filter((r) => r.text || r.img)
            : [];
          let label = `reader html: ${candidate.name}`;
          if (!found.length) {
            // A chapter-book reader keeps its words as ordinary markup rather than
            // a per-page payload: split that markup into pages the same way the
            // reader already does for an unsplit edition.
            const chapters = parseReadForMeHtml(html, { title: book.title });
            if (chapters.length) {
              found = chapters
                .slice(0, MAX_PAGES)
                .map((page) => ({ text: page.pageText, img: '', alt: '' }))
                .filter((r) => r.text);
              label = `reader html (chapters): ${candidate.name}`;
            }
          }
          if (found.length) {
            rows = found;
            source = label;
            readerFile = candidate;
            readerHtmlText = html;
            break;
          }
        }

        if (!rows.length && manuscriptFile) {
          const md = await driveText(auth, manuscriptFile);
          const scenes = pagesFromManuscript(md);
          const images = withArt ? await sceneImages(auth, imageFolder) : new Map();
          rows = scenes
            .slice(0, MAX_PAGES)
            .map((scene) => ({
              text: toPageHtml(scene.text),
              scene: scene.number,
              img: '',
              alt: '',
            }))
            .filter((r) => r.text);
          source = `manuscript: ${manuscriptFile.name}`;
          entry.scenes = scenes.length;
          entry.sceneImages = images.size;
        }

        if (!rows.length) {
          results.push({ ...entry, error: 'no reader html and no manuscript scenes', readerFile: readerFile?.name || null, manuscript: manuscriptFile?.name || null });
          continue;
        }
        if (dryRun) {
          results.push({
            ...entry,
            source,
            rows: rows.length,
            withText: rows.filter((r) => r.text).length,
            withImage: rows.filter((r) => r.img).length,
            readerHtml: readerFile?.name || null,
            manuscript: manuscriptFile?.name || null,
            imageFolder: imageFolder?.name || null,
            dryRun: true,
          });
          continue;
        }

        const slug = book.slug || String(book.title || book.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

        // Host each page's own picture so the reader can show it.
        const art = await mapLimit(rows, ART_CONCURRENCY, async (row, index) => {
          if (!row.img) return null;
          const decoded = decodeImage(row.img);
          if (!decoded) return null;
          try {
            const name = `page-${String(index + 1).padStart(3, '0')}.${decoded.ext}`;
            return await uploadPublicAsset(assetKey('books', slug, name), decoded.bytes, decoded.mime);
          } catch {
            return null;
          }
        });

        const created = rows.map((row, index) => ({
          bookId: book.id,
          pageNumber: index + 1,
          pageText: row.text || '',
          illustrationUrl: art[index] || '',
          illustration_alt: row.alt || '',
          isPublished: true,
        }));

        const made = await base44.asServiceRole.entities.BookPage.bulkCreate(created);

        // A Read for Me / Read-Along file is hosted too, and the book is marked
        // as having that edition — only when the folder really holds one.
        let editionUrl = '';
        if (readerFile) {
          try {
            const bytes = new TextEncoder().encode(readerHtmlText || '');
            if (bytes.length && bytes.length <= MAX_HTML_BYTES) {
              editionUrl = await uploadPublicAsset(
                assetKey('books', slug, String(readerFile.name).replace(/[^A-Za-z0-9._-]+/g, '-')),
                bytes,
                'text/html; charset=utf-8'
              );
            }
          } catch {
            editionUrl = '';
          }
          if (editionUrl) {
            await base44.asServiceRole.entities.Book.update(book.id, {
              readAlongUrl: editionUrl,
              hasReadForMe: true,
            });
          }
        }

        results.push({
          ...entry,
          source,
          pagesCreated: Array.isArray(made) ? made.length : created.length,
          withArt: art.filter(Boolean).length,
          hasReadForMe: Boolean(editionUrl),
          readAlongUrl: editionUrl || null,
        });
      } catch (error: any) {
        results.push({ ...entry, error: String(error?.message || error) });
      }
    }

    const done = results.filter((r) => r.pagesCreated).length;
    console.log('backfillBookReaderPages', { attempted: results.length, done });
    return Response.json({ ok: true, attempted: results.length, done, results });
  } catch (error) {
    return internalError(error, 'backfillBookReaderPages');
  }
}