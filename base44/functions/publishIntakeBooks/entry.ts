import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { r2Config } from '../../shared/r2Storage.ts';
import {
  descriptionBlock,
  driveList,
  driveText,
  hostImage,
  hostPdf,
  metaField,
  normTitle,
} from '../../shared/intakePublish.ts';
import { findIntakeRoot, listThousandBlockBookFolders } from '../../shared/driveIntake.ts';
import { internalError } from '../../shared/internalError.ts';
import {
  BOOK_FOLDER_NAME,
  folderNameMatchesNumber,
  normalizeFolderNumber,
  slugify,
  tidyTitle,
} from '../../shared/bookFolderNames.ts';
import { pickCover, pickPdf } from '../../shared/driveBookFiles.ts';

// Admin-only intake publisher for a named list of folder numbers.
//
// It publishes one book per number, and only when that number's own Drive folder
// holds enough to list it:
//   - a cover or front image, and
//   - a manuscript, a reader file, or that title's Complete Book PDF.
// The price is never invented: it comes from the folder's own metadata line
// "Price plan (site): digital $X", or from an existing record that already
// states one. A folder with no site price is left unpublished and reported.
//
// An archived or unpublished record for the number is finished in place rather
// than duplicated. A published record for the number means the number is taken:
// nothing new is published under it. Series and bundle wrappers are reported as
// not a single book. For 883–892 the story folder is the only candidate, so the
// colouring folder for the same number is reported as blocked.
//
// Reader pages are made separately (backfillBookReaderPages), so this function
// only ever writes Book records.

// A run stops well short of the platform's limit and reports what it left.
const TIME_BUDGET_MS = 175 * 1000;
const FOLDER_NAME = BOOK_FOLDER_NAME;

// A folder that is a series or bundle wrapper, not one story.
const WRAPPERS = new Set(['096', '346', '372', '505', '529', '583', '806', '807', '808']);
// Numbers that also have a colouring folder: the story folder wins.
const DUAL = new Set(['883', '884', '885', '886', '887', '888', '889', '890', '891', '892']);



// The Access Labs site price the folder itself states: the digital amount of its
// "Price plan (site)" line. A paperback or hardcover figure is a print list price
// and is never used here. Returns null when the folder states no site price.
function sitePrice(text: string) {
  const body = String(text || '');
  const plan = body.match(/price\s*plan[^\n]*/i);
  if (plan) {
    const digital = plan[0].match(/digital[^0-9]{0,12}([0-9]+(?:\.[0-9]{1,2})?)/i);
    if (digital) return Number(digital[1]);
  }
  const named = body.match(/^\s*(?:site price|access labs (?:site )?price)[^0-9]{0,12}([0-9]+(?:\.[0-9]{1,2})?)/im);
  return named ? Number(named[1]) : null;
}



// Everything inside one folder, one level deep, each file remembering the
// subfolder it came from.
async function folderFiles(auth: any, folderId: string) {
  const kids = await driveList(auth, `'${folderId}' in parents and trashed=false`);
  const subs = kids.filter((k: any) => k.mimeType.includes('folder'));
  const nested: any[] = [];
  for (const sub of subs) {
    const inner = await driveList(auth, `'${sub.id}' in parents and trashed=false`);
    nested.push(...inner.map((f: any) => ({ ...f, parent: sub.name })));
  }
  return { kids, subs, all: [...kids, ...nested] };
}

function pickManuscript(files: any[]) {
  const named = files.filter(
    (f: any) => /manuscript|structured/i.test(String(f.name)) && !/guide|bible|metadata|log/i.test(String(f.name))
  );
  return (
    named.find((f: any) => /\.md$/i.test(f.name)) ||
    named.find((f: any) => /\.txt$/i.test(f.name)) ||
    files.find((f: any) => /\.md$/i.test(f.name) && !/guide|bible|metadata|readme/i.test(f.name)) ||
    null
  );
}

function pickReader(files: any[]) {
  const named = files.filter((f: any) => /(read.?along|read.?for.?me|read.?to.?myself)/i.test(String(f.name)));
  return named.find((f: any) => /\.html?$/i.test(f.name)) || named[0] || null;
}

export default async function (req: any) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const numbers = Array.isArray(body?.numbers) ? body.numbers.map((n: any) => String(n).trim()).filter(Boolean) : [];
    if (!numbers.length) return Response.json({ error: 'numbers required' }, { status: 400 });
    const doPublish = body?.publish === true;
    const requested = Number(body?.maxBooks);
    const maxBooks = Number.isFinite(requested) && requested > 0 ? Math.min(Math.floor(requested), 40) : 20;

    const cfg = r2Config();
    if (doPublish && (!cfg.bucket || !cfg.publicDomain)) {
      return Response.json({ error: 'Asset storage is not configured' }, { status: 500 });
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const root = await findIntakeRoot(auth);
    if (!root) return Response.json({ error: 'Intake folder not found' }, { status: 404 });
    const rootKids = await driveList(auth, `'${root.id}' in parents and trashed=false`);
    const rootFolders = rootKids.filter((k: any) => k.mimeType.includes('folder'));
    let blockFolders: any[] | null = null;

    // The colouring shelf, only to name the colouring title that a story number
    // already holds (883–892).
    let coloringFolders: any[] = [];
    if (numbers.some((n) => DUAL.has(normalizeFolderNumber(n)))) {
      const shelves = await driveList(
        auth,
        `name contains 'Coloring' and mimeType='application/vnd.google-apps.folder' and trashed=false`
      );
      for (const shelf of shelves.slice(0, 3)) {
        coloringFolders.push(...(await driveList(auth, `'${shelf.id}' in parents and trashed=false`)));
      }
    }

    const books = await base44.asServiceRole.entities.Book
      .filter(
        {},
        {
          fields: ['folderNumber', 'sourceFolder', 'slug', 'title', 'status', 'isPublished', 'price', 'hasCompletePdf', 'bookType', 'category'],
          limit: 2000,
        }
      )
      .then((page: any) => page?.items || []);
    const byNumber = new Map<string, any>();
    const bySlug = new Map<string, any>();
    const byTitle = new Map<string, any>();
    for (const book of books) {
      const num = String(book.folderNumber || '').trim();
      const registered = normalizeFolderNumber(num);
      if (registered) byNumber.set(registered, book);
      const slug = String(book.slug || '').trim().toLowerCase();
      if (slug) bySlug.set(slug, book);
      const title = normTitle(book.title);
      if (title) byTitle.set(title, book);
    }

    const startedAt = Date.now();
    const rows: any[] = [];

    for (const raw of numbers) {
      const number = normalizeFolderNumber(raw);
      const row: any = { number: String(raw) };

      if (!number) {
        rows.push({ ...row, status: 'blocked', note: 'not a bare folder number' });
        continue;
      }
      if (WRAPPERS.has(number)) {
        rows.push({ ...row, status: 'not_a_single_book', note: 'series or bundle wrapper' });
        continue;
      }

      let folder = rootFolders.find((k: any) => folderNameMatchesNumber(k.name, number));
      if (!folder) {
        if (!blockFolders) blockFolders = await listThousandBlockBookFolders(auth, root.id);
        folder = blockFolders.find((k: any) => folderNameMatchesNumber(k.name, number));
      }
      if (!folder) {
        const elsewhere = await driveList(
          auth,
          `mimeType='application/vnd.google-apps.folder' and trashed=false and name contains '${number}_'`
        );
        folder = elsewhere.find((k: any) => folderNameMatchesNumber(k.name, number));
      }
      if (!folder) { rows.push({ ...row, status: 'blocked', note: 'no Drive folder for this number' }); continue; }
      row.driveFolder = folder.name;

      const { kids, subs, all } = await folderFiles(auth, folder.id);
      const pdfFile = pickPdf(all);
      const images = all.filter((f: any) => /\.(jpe?g|png)$/i.test(String(f.name)));
      const cover = pickCover(images);
      const manuscript = pickManuscript(all);
      const reader = pickReader(all);

      const metaFiles = all.filter((f: any) => /kdp-metadata.*\.txt$/i.test(f.name) || (/metadata/i.test(String(f.parent || '')) && /\.txt$/i.test(f.name)));
      const metaTxt = metaFiles[0] ? await driveText(auth, metaFiles[0].id) : '';
      const meta = {
        title: metaField(metaTxt, 'Title'),
        subtitle: metaField(metaTxt, 'Subtitle'),
        author: metaField(metaTxt, 'Author'),
        description: descriptionBlock(metaTxt),
        pages: Number(metaField(metaTxt, 'Pages').match(/\d+/)?.[0] || 0) || null,
        price: sitePrice(metaTxt),
      };
      const age = metaTxt.match(/Reading age:\s*(\d+)\s*[^0-9]+\s*(\d+)/i);

      const textSource = manuscript ? 'manuscript' : reader ? 'reader file' : pdfFile ? 'Complete Book PDF' : '';
      row.title = meta.title || tidyTitle(folder.name);
      row.price = meta.price ?? null;
      row.source = [cover ? 'cover' : null, pdfFile ? 'PDF' : null, manuscript ? 'MS' : null, reader ? 'RD' : null]
        .filter(Boolean)
        .join('+') || 'nothing';

      // Enough to list it: a cover, and a text source for that same title.
      if (!cover) {
        rows.push({ ...row, status: 'blocked', note: `no cover in the folder (has ${row.source})` });
        continue;
      }
      if (!textSource) {
        rows.push({ ...row, status: 'blocked', note: `no manuscript, reader file or Complete Book PDF (has ${row.source})` });
        continue;
      }

      // The record this number already has, if any.
      const existing =
        byNumber.get(number) ||
        books.find((b: any) => String(b.sourceFolder || '').startsWith(String(folder.name))) ||
        bySlug.get(slugify(meta.title || tidyTitle(folder.name))) ||
        byTitle.get(normTitle(meta.title || tidyTitle(folder.name))) ||
        null;

      if (existing && existing.isPublished === true && String(existing.status || '') === 'published') {
        rows.push({
          ...row,
          status: 'skipped_exists',
          title: existing.title || row.title,
          bookId: existing.id,
          note: 'this number is already a published book',
        });
        continue;
      }

      const price = Number(existing?.price || 0) > 0 ? Number(existing.price) : meta.price;
      if (!price || price <= 0) {
        rows.push({ ...row, status: 'blocked', note: 'price missing: the folder states no site price' });
        continue;
      }

      if (!doPublish) {
        rows.push({ ...row, status: 'would_publish', bookId: existing?.id || null, note: `source ${textSource}` });
        continue;
      }

      if (Date.now() - startedAt > TIME_BUDGET_MS || rows.filter((r) => r.status === 'published').length >= maxBooks) {
        rows.push({ ...row, status: 'not_reached', note: 'run out of time in this pass' });
        continue;
      }

      try {
        const title = existing?.title || meta.title || tidyTitle(folder.name);
        const coverUrl = await hostImage(auth, cover);
        const pdf = pdfFile ? await hostPdf(auth, pdfFile.id, pdfFile.name) : null;

        const fields: any = {
          title,
          folderNumber: number,
          sourceFolder: folder.name,
          bookType: 'Storybook',
          category: 'Picture Book',
          price,
          coverImageUrl: coverUrl,
          status: 'published',
          isPublished: true,
          language: 'en',
          author: meta.author || existing?.author || 'Rao Marupudi',
          publicationDate: existing?.publicationDate || new Date().toISOString().slice(0, 10),
          slug: existing?.slug || slugify(title),
        };
        if (pdf) {
          fields.completePdfUrl = pdf.url;
          fields.hasCompletePdf = true;
        }
        if (meta.subtitle) fields.subtitle = meta.subtitle;
        if (meta.description) {
          fields.description = meta.description;
          fields.short_description = meta.description.split(/(?<=[.!?])\s/)[0].slice(0, 200);
        }
        if (age) {
          fields.age_min = Number(age[1]);
          fields.age_max = Number(age[2]);
          fields.ageRange = `Ages ${age[1]}-${age[2]}`;
        }
        if (meta.pages) fields.pageCount = meta.pages;

        let bookId = existing?.id || '';
        if (bookId) await base44.asServiceRole.entities.Book.update(bookId, fields);
        else {
          const made = await base44.asServiceRole.entities.Book.create(fields);
          bookId = made.id;
        }

        // The title's Complete Book printable, kept in step with the book.
        if (pdf) {
          const printableTitle = `${title} - Complete Book`;
          const found = await base44.asServiceRole.entities.Printable
            .filter({ related_book: bookId, category: 'Complete Books' }, { limit: 5 })
            .then((page: any) => page?.items || []);
          const printableFields: any = {
            title: printableTitle,
            category: 'Complete Books',
            language: 'English',
            related_book: bookId,
            downloadUrl: pdf.url,
            imageUrl: coverUrl,
            sortOrder: -1,
            isPublished: true,
            status: 'published',
            show_on_printables_shelf: false,
          };
          if (found.length) await base44.asServiceRole.entities.Printable.update(found[0].id, printableFields);
          else await base44.asServiceRole.entities.Printable.create(printableFields);
        }

        rows.push({
          ...row,
          status: 'published',
          title,
          bookId,
          price,
          created: !existing,
          note: `source ${textSource}`,
        });
      } catch (error: any) {
        console.error('publishIntakeBooks failed', number, error?.message);
        rows.push({ ...row, status: 'blocked', note: `upload failed: ${String(error?.message || error).slice(0, 120)}` });
      }
    }

    // The colouring folder that shares a story number is reported, never published.
    for (const raw of numbers) {
      const number = normalizeFolderNumber(raw);
      if (!number || !DUAL.has(number)) continue;
      const coloring = coloringFolders.find((k: any) => folderNameMatchesNumber(k.name, number));
      if (!coloring) continue;
      const storyRow = rows.find((r) => r.number === String(raw));
      rows.push({
        number: `${raw} (colouring)`,
        status: 'blocked',
        title: tidyTitle(coloring.name),
        driveFolder: coloring.name,
        note: `blocked by duplicate number: ${number} is the story folder${storyRow?.status === 'published' ? '' : ` (${storyRow?.status})`}`,
      });
    }

    const published = rows.filter((r) => r.status === 'published');
    console.log('publishIntakeBooks', { asked: numbers.length, published: published.length, publish: doPublish });

    return Response.json({
      ok: true,
      publish: doPublish,
      asked: numbers.length,
      published: published.length,
      publishedIds: published.map((r) => r.bookId),
      rows: body?.compact === true
        ? rows.map((r) => [r.number, r.status, r.title || '', r.bookId || '', r.price ?? '', r.note || ''])
        : rows,
    });
  } catch (error) {
    return internalError(error, 'publishIntakeBooks');
  }
}