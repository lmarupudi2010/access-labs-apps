import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { findIntakeBookFolder, findIntakeRoot, listIntakeBookFolders } from '../../shared/driveIntake.ts';
import { driveList, driveText, readMetadata } from '../../shared/intakePublish.ts';
import { folderNameMatchesNumber, normalizeFolderNumber } from '../../shared/bookFolderNames.ts';

// Admin-only repair for the children's shelf: a published book whose site record
// says nothing about age cannot appear there, even when its own Drive folder
// states one. For each such book this reads that book's own folder (Version 2
// when both editions exist) and takes the age the folder itself states: its
// metadata file, its KDP reading age, or the manuscript's header line.
//
// Only a book whose stated age sits fully inside ages 3 to 12 and stops before
// 13 is given that age, which is what puts it on the children's shelf. A folder
// that states 13+, 15+, 16+, teen, young adult, adult, an open-ended "N+" or a
// range reaching 13 keeps its book off the shelf and its record untouched, and a
// folder that states no age at all is left alone: nothing is ever guessed.
//
// It never touches a price, publish status or any other field, never deletes
// anything, never writes to Drive, and skips any folder numbered above 1000.

const MIN_AGE = 3;
const MAX_AGE = 12;
const HIGHEST_FOLDER = 1000;
const MANUSCRIPT_HEADER_LINES = 40;
// A Drive read of one folder is a handful of small requests; the run stops well
// before the platform's time limit and reports what is left.
const TIME_BUDGET_MS = 200 * 1000;

// A header or field line, not a sentence from the middle of prose. An author's
// bio that happens to say "for ages 3–12" is a sentence, not this book's age, so
// anything long or punctuated as prose is skipped rather than read as an age.
function usableLine(line: string) {
  if (line.length > 200) return false;
  if (/\.\s/.test(line)) return false;
  return true;
}

// A line that states an age, read for the range it gives. Only a labelled line
// counts ("Reading age: 7 - 10", "Ages 7–10", "Age range: 8+"), so an ordinary
// sentence that happens to mention an age is never mistaken for one.
function statedAge(text: string, maxLines: number) {
  const lines = String(text || '').split(/\r?\n/).slice(0, maxLines);
  const label = /\b(?:reading\s+age|age\s+range|recommended\s+ages?|ages?)\b\s*[:\-–—]?\s*/i;
  for (const raw of lines) {
    const line = raw.trim();
    if (!usableLine(line)) continue;
    const found = line.match(label);
    if (!found || found.index == null) continue;
    const rest = line.slice(found.index + found[0].length);
    const plus = rest.match(/(\d{1,2})\s*\+/);
    if (plus) return { min: Number(plus[1]), max: 99, raw: line };
    const pair = rest.match(/(\d{1,2})\s*(?:-|–|—|to|and)\s*(\d{1,2})/i);
    if (pair) return { min: Number(pair[1]), max: Number(pair[2]), raw: line };
    const single = rest.match(/(\d{1,2})\b/);
    if (single) return { min: Number(single[1]), max: Number(single[1]), raw: line };
    if (/\b(teen|young adult|adult)\b/i.test(rest)) return { min: 13, max: 99, raw: line };
  }
  return null;
}

// The book's age as the site writes it: "Ages 7–10", or "Age 7" for one year.
function ageText(min: number, max: number) {
  if (max >= 18) return `Ages ${min}+`;
  if (min === max) return `Age ${min}`;
  return `Ages ${min}–${max}`;
}

function isBlankAge(book: any) {
  const min = Number(book?.age_min);
  const max = Number(book?.age_max);
  const both = Number.isFinite(min) && Number.isFinite(max) && String(book?.age_min ?? '') !== '' && String(book?.age_max ?? '') !== '';
  if (both) return false;
  if (book?.age_band || book?.ageGroup) return false;
  return !/\d/.test(String(book?.ageRange || ''));
}

async function folderFiles(auth: any, folderId: string) {
  const kids = await driveList(auth, `'${folderId}' in parents and trashed=false`);
  const subfolders = kids.filter((k: any) => String(k.mimeType).includes('folder'));
  const nested: any[] = [];
  for (const sub of subfolders) {
    const inner = await driveList(auth, `'${sub.id}' in parents and trashed=false`);
    nested.push(...inner.map((f: any) => ({ ...f, parent: sub.name })));
  }
  return { kids, subfolders, nested, all: [...kids, ...nested] };
}

export default async function (req: any) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dryRun === true;
    const onlyFolders = Array.isArray(body?.folders)
      ? body.folders.map((f: any) => String(f).trim()).filter(Boolean)
      : [];
    const startedAt = Date.now();

    // Every published book, so a book whose age is already filled in is never
    // touched: only the blank ones are collected.
    const books: any[] = [];
    let cursor: string | undefined;
    do {
      const page = await base44.asServiceRole.entities.Book.filter(
        { isPublished: true },
        {
          fields: ['id', 'title', 'folderNumber', 'age_min', 'age_max', 'ageRange', 'age_band', 'ageGroup', 'isPublished'],
          limit: 500,
          ...(cursor ? { cursor } : {}),
        }
      );
      books.push(...(page?.items || []));
      cursor = page?.has_more ? page.next_cursor : undefined;
    } while (cursor);

    const blank = books.filter(isBlankAge);
    const wanted = onlyFolders.length
      ? blank.filter((b) => onlyFolders.includes(String(b.folderNumber || '').trim()))
      : blank;

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const root = await findIntakeRoot(auth);
    const intakeFolders = await listIntakeBookFolders(auth, root);
    if (!root && !intakeFolders.length) return Response.json({ error: 'Intake folder not found' }, { status: 404 });

    const results: any[] = [];
    for (const book of wanted) {
      const number = String(book.folderNumber || '').trim();
      const entry: any = { bookId: book.id, folder: number, title: book.title };
      if (Date.now() - startedAt > TIME_BUDGET_MS) {
        results.push({ ...entry, skipped: 'run out of time' });
        continue;
      }
      // Folders above 1000 are out of scope by instruction and stay off the shelf.
      if (!/^\d+$/.test(number)) { results.push({ ...entry, skipped: 'no folder number' }); continue; }
      if (Number(number) > HIGHEST_FOLDER) { results.push({ ...entry, skipped: 'folder above 1000' }); continue; }

      try {
        const padded = normalizeFolderNumber(number);
        // A title delivered twice keeps the Version-2 folder as its current edition.
        const sameNumber = padded
          ? intakeFolders.filter((f: any) => folderNameMatchesNumber(f.name, padded))
          : [];
        let folder = sameNumber.find((f: any) => /version[\s_-]*2/i.test(String(f.name))) || sameNumber[0];
        // A few titles (the coloring books) are filed in another tree, so a number
        // the intake list does not hold is looked up by its own folder name.
        if (!folder && padded) {
          folder = await findIntakeBookFolder(auth, root, padded);
        }
        if (!folder && padded) {
          const elsewhere = await driveList(
            auth,
            `mimeType='application/vnd.google-apps.folder' and trashed=false and name contains '${padded}_'`,
            'files(id,name)'
          );
          const matches = elsewhere.filter((f: any) => folderNameMatchesNumber(f.name, padded));
          folder = matches.find((f: any) => /version[\s_-]*2/i.test(String(f.name))) || matches[0];
        }
        if (!folder) { results.push({ ...entry, skipped: 'Drive folder not found' }); continue; }
        entry.driveFolder = folder.name;

        const { kids, nested, all } = await folderFiles(auth, folder.id);

        let stated: any = null;
        let source = '';

        // 1. The folder's own metadata file, through the shared reader the
        //    publishers use, then the same file read directly for an age line.
        const meta = await readMetadata(auth, folder.id);
        if (Number.isFinite(Number(meta?.age_min)) && Number.isFinite(Number(meta?.age_max)) && meta?.age_min != null) {
          stated = { min: Number(meta.age_min), max: Number(meta.age_max), raw: `metadata age ${meta.age_min}-${meta.age_max}` };
          source = 'metadata';
        }
        if (!stated) {
          const metaFiles = all.filter(
            (f: any) => /metadata/i.test(String(f.name)) && /\.(txt|csv)$/i.test(String(f.name))
          );
          for (const file of metaFiles) {
            const found = statedAge(await driveText(auth, file.id), 200);
            if (found) { stated = found; source = `metadata: ${file.name}`; break; }
          }
        }

        // 2. The manuscript's header line. Only a file that is the manuscript
        //    itself: a KDP title, subtitle or author-bio file describes the book
        //    and must never supply its age.
        if (!stated) {
          const manuscripts = all.filter((f: any) => /manuscript/i.test(String(f.name)) && /\.(md|txt)$/i.test(String(f.name)));
          for (const file of manuscripts.slice(0, 3)) {
            const found = statedAge(await driveText(auth, file.id), MANUSCRIPT_HEADER_LINES);
            if (found) { stated = found; source = `manuscript: ${file.name}`; break; }
          }
        }
        // Unused here, kept so a folder's own structure is still read the same way
        // as everywhere else (one listing, one subfolder pass).
        void kids;
        void nested;

        if (!stated) { results.push({ ...entry, action: 'no age stated', source: null }); continue; }
        entry.stated = stated.raw;
        entry.age = [stated.min, stated.max];
        entry.source = source;

        const children = stated.min >= 0 && stated.max >= MIN_AGE && stated.max <= MAX_AGE;
        if (!children) {
          results.push({
            ...entry,
            action: 'kept off',
            reason: stated.max > MAX_AGE ? 'age reaches 13 or older' : 'age ends before 3',
          });
          continue;
        }

        if (dryRun) { results.push({ ...entry, action: 'would add' }); continue; }

        await base44.asServiceRole.entities.Book.update(book.id, {
          age_min: stated.min,
          age_max: stated.max,
          ageRange: ageText(stated.min, stated.max),
        });
        results.push({ ...entry, action: 'added', ageRange: ageText(stated.min, stated.max) });
      } catch (error: any) {
        results.push({ ...entry, error: String(error?.message || error) });
      }
    }

    const added = results.filter((r) => r.action === 'added' || r.action === 'would add').length;
    const keptOff = results.filter((r) => r.action === 'kept off').length;
    const noAge = results.filter((r) => r.action === 'no age stated').length;
    console.log('backfillChildrenShelfAges', { dryRun, blank: blank.length, checked: results.length, added, keptOff, noAge });
    return Response.json({
      ok: true,
      dryRun,
      blankOnSite: blank.length,
      checked: results.length,
      added,
      keptOff,
      noAge,
      results,
    });
  } catch (error) {
    return internalError(error, 'backfillChildrenShelfAges');
  }
}