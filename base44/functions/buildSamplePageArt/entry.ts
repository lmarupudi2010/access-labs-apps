import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { uploadPublicAsset, assetKey } from '../../shared/r2Storage.ts';
import { findIntakeRoot } from '../../shared/driveIntake.ts';
import { pickStoryPages } from '../../shared/bookPreview.ts';
import { decodeImage, shrink, encodeJpeg } from './image.ts';
import { sceneEntries, readEntry } from './epubImages.ts';
import { folderNameMatchesNumber, normalizeFolderNumber } from '../../shared/bookFolderNames.ts';

// Admin-only: give a storybook the three sample pages its "Look inside" and
// "Read the first pages free" boxes show.
//
// The pages come from the book's own artwork in its Drive intake folder
// (04_Images/Scene_NN), which is exactly what its Complete-Book PDF is printed
// from, so the samples are the book's real pages. Each picture is shrunk to a
// light JPEG and stored in public storage, because a sample page is public by
// design; the Complete-Book PDF itself is never touched, copied or linked, so a
// signed-out visitor still cannot reach the whole book.
//
// Only the pages the site's own rule picks are written (the opening page and two
// later pages), and only onto pages that already exist: nothing is created,
// renumbered or deleted, and a page that already has artwork is left alone.
//
// Body: { since?, limit?, bookIds?, dryRun? }
//   since    — only books added on or after this date (default 2026-12-20)
//   limit    — how many books to do in this run (default 20, max 60)
//   bookIds  — do exactly these books instead of picking them by date
//   dryRun   — report what would be done, write nothing

const TIME_BUDGET_MS = 190 * 1000;
const SAMPLE_WIDTH = 800;
const JPEG_QUALITY = 80;
const MAX_PAGES = 200;
// Story-type books only: their samples come from their own pages, and their PDF
// is the whole book. A printable is sampled by its own rules.
const STORY_TYPES = /^(storybook|novel|non-fiction|bundle\/collection)$/i;

async function driveList(auth: any, q: string, fields = 'files(id,name,mimeType,size,thumbnailLink)') {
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

// The picture itself. Drive's own thumbnail link is a small, fast copy of the
// page; the original file is only downloaded when no thumbnail exists.
async function imageBytes(auth: any, file: any) {
  const link = String(file?.thumbnailLink || '');
  if (link) {
    // Drive is asked for the sample's own width, so the picture never has to be
    // scaled in the function: decoding is the expensive step, and a small copy
    // is a fraction of the work of a full-size page.
    const sized = link.replace(/=s\d+[^=]*$/, `=s${SAMPLE_WIDTH}`);
    try {
      const res = await fetch(sized, { signal: AbortSignal.timeout(25000) });
      if (res.ok) {
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes.length) return bytes;
      }
    } catch {
      // fall through to the original file
    }
  }
  return fileBytes(auth, file);
}

// The whole of a Drive file.
async function fileBytes(auth: any, file: any) {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media&supportsAllDrives=true`,
    { headers: auth, signal: AbortSignal.timeout(120000) }
  );
  if (!res.ok) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  return bytes.length ? bytes : null;
}

// Scene_NN → its file, with a _Corrected picture replacing the original for the
// scenes the publisher re-cut.
async function sceneFiles(auth: any, imageFolder: any) {
  const map = new Map<number, any>();
  if (!imageFolder) return map;
  const kids = await driveList(auth, `'${imageFolder.id}' in parents and trashed=false`);
  for (const file of kids) {
    if (String(file.mimeType).includes('folder')) continue;
    const match = String(file.name || '').match(/scene[\s_-]*(\d{1,3})\b/i);
    if (match) map.set(Number(match[1]), file);
  }
  const corrected = kids.find(
    (k: any) => String(k.mimeType).includes('folder') && /correct/i.test(k.name)
  );
  if (corrected) {
    const fixed = await driveList(auth, `'${corrected.id}' in parents and trashed=false`);
    for (const file of fixed) {
      const match = String(file.name || '').match(/scene[\s_-]*(\d{1,3})\b/i);
      if (match) map.set(Number(match[1]), file);
    }
  }
  return map;
}

export default async function (req: any) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dryRun === true;
    const requested = Number(body?.limit);
    const limit = Number.isFinite(requested) && requested > 0 ? Math.min(Math.floor(requested), 60) : 20;
    const since = String(body?.since || '2026-12-20');
    const db = base44.asServiceRole;
    const startedAt = Date.now();

    // Which books to look at: the named ones, or the ones added since a date.
    let books: any[] = [];
    const named: string[] = Array.isArray(body?.bookIds) ? body.bookIds.filter(Boolean) : [];
    if (named.length) {
      for (const id of named) {
        const book = await db.entities.Book.get(id).catch(() => null);
        if (book) books.push(book);
      }
    } else {
      const found = await db.entities.Book.filter(
        { created_date: { $gte: since }, isPublished: true },
        { sort: 'created_date', limit: 300 }
      );
      books = found?.items || found || [];
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const root = await findIntakeRoot(auth);
    if (!root) return Response.json({ error: 'Intake folder not found' }, { status: 404 });
    const rootFolders = await driveList(
      auth,
      `'${root.id}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
      'files(id,name)'
    );

    const results: any[] = [];
    let done = 0;
    let touched = 0;
    for (const book of books) {
      if (done >= limit || Date.now() - startedAt > TIME_BUDGET_MS) break;
      const entry: any = { bookId: book.id, title: book.title, folder: book.folderNumber || null };
      if (!STORY_TYPES.test(String(book.bookType || ''))) {
        results.push({ ...entry, skipped: `bookType ${book.bookType || 'unset'}` });
        continue;
      }
      const pages = await db.entities.BookPage.filter({ bookId: book.id }, { limit: MAX_PAGES });
      const list = Array.isArray(pages) ? pages : pages?.items || [];
      const illustrated = list.filter((page: any) => String(page.illustrationUrl || '').trim()).length;
      if (illustrated >= 3) {
        results.push({ ...entry, skipped: 'already has sample pages' });
        continue;
      }
      if (!list.length) {
        results.push({ ...entry, skipped: 'no reader pages' });
        continue;
      }
      const number = normalizeFolderNumber(String(book.folderNumber || '').replace(/^0+(?=\d)/, ''));
      if (!number) {
        results.push({ ...entry, skipped: 'no folder number' });
        continue;
      }
      const folder = rootFolders.find((f: any) => folderNameMatchesNumber(f.name, number));
      if (!folder) {
        results.push({ ...entry, skipped: 'Drive folder not found' });
        continue;
      }
      const kids = await driveList(auth, `'${folder.id}' in parents and trashed=false`);
      const subfolders = kids.filter((k: any) => String(k.mimeType).includes('folder'));
      const imageFolder =
        subfolders.find((s: any) => /^0?4[_\s-]?images/i.test(s.name)) ||
        subfolders.find((s: any) => /images/i.test(s.name));

      // Where the book's page pictures live: the loose Scene_NN files when the
      // folder has them, otherwise the same pictures inside its Kindle EPUB,
      // which every folder of this batch carries even when 04_Images is empty.
      let hasPage: (n: number) => boolean = () => false;
      let pageBytes: (n: number) => Promise<Uint8Array | null> = async () => null;
      let sourceLabel = '';
      const scenes = imageFolder ? await sceneFiles(auth, imageFolder) : new Map<number, any>();
      if (scenes.size) {
        hasPage = (n: number) => scenes.has(n);
        pageBytes = (n: number) => {
          const file = scenes.get(n);
          return file ? imageBytes(auth, file) : Promise.resolve(null);
        };
        sourceLabel = 'folder images';
      } else {
        const nested: any[] = [];
        for (const sub of subfolders) {
          const inner = await driveList(auth, `'${sub.id}' in parents and trashed=false`);
          nested.push(...inner);
        }
        const epub = [...kids, ...nested].find((f: any) => /\.epub$/i.test(String(f.name || '')));
        if (!epub) {
          results.push({ ...entry, skipped: 'no page images and no Kindle edition' });
          continue;
        }
        const epubBytes = await fileBytes(auth, epub);
        const entries = epubBytes ? sceneEntries(epubBytes) : new Map<number, any>();
        if (!entries.size) {
          results.push({ ...entry, skipped: 'no scene pictures in the Kindle edition' });
          continue;
        }
        hasPage = (n: number) => entries.has(n);
        pageBytes = (n: number) => {
          const found = entries.get(n);
          return found ? readEntry(epubBytes as Uint8Array, found) : Promise.resolve(null);
        };
        sourceLabel = `Kindle edition (${epub.name})`;
      }

      // The pages the site's own rule samples: the opening page and two later
      // ones, taken over the book's whole page list so the numbers match what
      // every other title shows.
      const ordered = [...list]
        .filter((page: any) => Number(page.pageNumber) > 0)
        .sort((a: any, b: any) => Number(a.pageNumber) - Number(b.pageNumber));
      const wanted = pickStoryPages(ordered).map((page: any) => Number(page.pageNumber));
      const slug =
        book.slug ||
        String(book.title || book.id)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 60);

      // The three pages are built side by side: each is a download, a decode and
      // an upload, and doing them in turn left most of a run waiting.
      const built = await Promise.all(
        wanted.map(async (pageNumber: number) => {
          const record = ordered.find((page: any) => Number(page.pageNumber) === pageNumber);
          if (!record || !hasPage(pageNumber)) return { pageNumber, missing: true };
          if (dryRun) return { pageNumber, source: sourceLabel, dryRun: true };
          try {
            const bytes = await pageBytes(pageNumber);
            if (!bytes) throw new Error('no image data');
            const decoded = decodeImage(bytes);
            const small = shrink(decoded.data, decoded.width, decoded.height, SAMPLE_WIDTH);
            const jpegBytes = encodeJpeg(small.data, small.width, small.height, JPEG_QUALITY);
            const url = await uploadPublicAsset(
              assetKey('books', slug, `sample-page-${String(pageNumber).padStart(3, '0')}.jpg`),
              jpegBytes,
              'image/jpeg'
            );
            return { id: record.id, pageNumber, illustrationUrl: url };
          } catch (error: any) {
            entry.error = String(error?.message || error);
            return { pageNumber, missing: true };
          }
        })
      );
      const updates = built.filter((row: any) => row.illustrationUrl || row.dryRun);
      const missing = built.filter((row: any) => row.missing).map((row: any) => row.pageNumber);

      if (dryRun) {
        results.push({ ...entry, wouldWrite: updates, missing, dryRun: true });
        done += 1;
        continue;
      }
      if (updates.length) {
        await db.entities.BookPage.bulkUpdate(
          updates.map((row: any) => ({
            id: row.id,
            illustrationUrl: row.illustrationUrl,
            illustration_alt: `Page ${row.pageNumber}`,
          }))
        );
        touched += 1;
        // Only a book that really got its pages counts towards this run's limit,
        // so a title with no artwork in its folder never uses up a slot.
        done += 1;
      }
      results.push({ ...entry, source: sourceLabel, pagesWritten: updates.map((u: any) => u.pageNumber), missing });
    }

    const left = books.filter(
      (book: any) => !results.some((row) => row.bookId === book.id)
    ).length;
    console.log('buildSamplePageArt', { considered: books.length, done, touched, left });
    return Response.json({ ok: true, considered: books.length, done, touched, left, results });
  } catch (error) {
    return internalError(error, 'buildSamplePageArt');
  }
}