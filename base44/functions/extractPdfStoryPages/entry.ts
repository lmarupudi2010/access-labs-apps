import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { findIntakeRoot } from '../../shared/driveIntake.ts';
import { driveList, paragraphsToHtml } from '../../shared/driveListing.ts';
import { folderNameMatchesNumber, normalizeFolderNumber } from '../../shared/bookFolderNames.ts';

// Admin-only repair for a published book whose folder holds only its Complete
// Book PDF: the reader pages are read out of that PDF's own text.
//
// It never invents a word. The text comes from the PDF the publisher delivered
// for that same book, and the report says so. Pages that carry no story words
// (the cover, the copyright page, a blank leaf) are left out, and a PDF with no
// extractable text produces nothing at all — the book is reported back empty
// rather than filled with guesses.
//
// It changes nothing else about the book: no price, isFree, isPublished or
// status is written, and nothing is ever deleted. A book that already has
// published pages is skipped, so the run is safe to repeat.

const MAX_PAGES = 160;
const MIN_WORDS = 5;
// The book's own front and back matter: real pages of the PDF, but not the
// story. A reader that opened on a copyright notice would be no reader at all,
// so the story proper is taken between these two headings.
const COPYRIGHT = /(©|\(c\)\s*\d{4}|all rights reserved|isbn|printed in the|first edition)/i;
const FRONT_MATTER = /^(about the (tale|story|book)|meet the characters|how to (read|use|share)|a note (to|for|on)|dedication|contents|also by|other books|the (american|access) adventures)/i;
const BACK_MATTER = /^(discussion questions|talk about|thinking questions|questions (to|for)|glossary|vocabulary|word (list|bank)|about the author|follow.?up activities|activity|activities|notes|key messages|reading (guide|tips)|what we learn|more (books|titles)|also by)/i;

// A title or brand page: its capitals are set letter by letter ("A M E R I C A"),
// so most of its words are single letters.
function isTitlePage(text: string) {
  const tokens = String(text || '').split(/\s+/).filter(Boolean);
  if (tokens.length < 6) return true;
  const singles = tokens.filter((t) => t.length === 1).length;
  return singles / tokens.length > 0.2;
}

const words = (value: string) => String(value || '').trim().split(/\s+/).filter(Boolean).length;

// A Complete Book PDF can run past 130 MB, which is more than a function can
// hold. Its pictures are almost all of that weight, and reading text never
// needs them, so the file is streamed once and its image streams are left out:
// what reaches the parser is the same book's words and fonts, a few megabytes
// instead of a hundred. Nothing on Drive is touched, and nothing is invented.
const LOOKBACK = 8192;

function findBytes(hay: Uint8Array, needle: string, from = 0) {
  const first = needle.charCodeAt(0);
  for (let i = from; i <= hay.length - needle.length; i += 1) {
    if (hay[i] !== first) continue;
    let ok = true;
    for (let j = 1; j < needle.length; j += 1) {
      if (hay[i + j] !== needle.charCodeAt(j)) { ok = false; break; }
    }
    if (ok) return i;
  }
  return -1;
}

function joinBytes(parts: Uint8Array[]) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

async function stripImageStreams(url: string, headers: any) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(180000) });
  if (!res.ok || !res.body) throw new Error(`PDF download failed (${res.status})`);
  const reader = res.body.getReader();
  const kept: Uint8Array[] = [];
  const decoder = new TextDecoder('latin1');
  let buf = new Uint8Array(0);
  let skipping = false;
  let dropped = 0;

  const push = (bytes: Uint8Array) => { if (bytes.length) kept.push(bytes); };

  for (;;) {
    const { done, value } = await reader.read();
    if (value && value.length) {
      buf = buf.length ? joinBytes([buf, value]) : value;
    }

    for (;;) {
      if (skipping) {
        const end = findBytes(buf, 'endstream');
        if (end < 0) {
          dropped += Math.max(0, buf.length - 16);
          buf = buf.slice(Math.max(0, buf.length - 16));
          break;
        }
        dropped += end;
        buf = buf.slice(end);
        skipping = false;
        continue;
      }
      const at = findBytes(buf, 'stream');
      if (at < 0) {
        if (buf.length > 64) {
          push(buf.slice(0, buf.length - 64));
          buf = buf.slice(buf.length - 64);
        }
        break;
      }
      // "endstream" ends with the keyword: step over it rather than treating it
      // as the start of a stream.
      if (at >= 3 && decoder.decode(buf.slice(at - 3, at)) === 'end') {
        push(buf.slice(0, at + 6));
        buf = buf.slice(at + 6);
        continue;
      }
      const dict = decoder.decode(buf.slice(Math.max(0, at - LOOKBACK), at));
      const tail = dict.slice(-1500);
      const isImage = /\/Subtype\s*\/Image/.test(tail) || /\/Filter\s*\/DCTDecode/.test(tail);
      if (!isImage) {
        push(buf.slice(0, at + 6));
        buf = buf.slice(at + 6);
        continue;
      }
      push(buf.slice(0, at + 6));
      buf = buf.slice(at + 6);
      skipping = true;
    }

    if (done) break;
  }
  push(buf);
  const out = joinBytes(kept);
  return { bytes: out, dropped };
}

// One page's items → its paragraphs. A line break inside a page is a sentence
// wrap, not a new paragraph, so runs of short lines are joined and a blank line
// starts a new paragraph. The space between two runs is taken from where they
// sit on the page: a gap wider than a fifth of the type size is a word break,
// which is what stops "rail of" arriving as "railof".
function pageParagraphs(items: any[]) {
  const lines: string[] = [];
  let current = '';
  let prevEnd: number | null = null;
  let prevSize = 1;
  for (const item of items) {
    const str = String(item?.str || '');
    const transform = item?.transform || [];
    const x = Number(transform[4]);
    const size = Math.abs(Number(transform[3])) || prevSize || 1;
    if (str) {
      if (prevEnd !== null && Number.isFinite(x)) {
        const gap = x - prevEnd;
        if (gap > size * 0.18 && !/\s$/.test(current) && !/^\s/.test(str)) current += ' ';
      }
      current += str;
      const width = Number(item?.width);
      prevEnd = Number.isFinite(x) && Number.isFinite(width) ? x + width : null;
      prevSize = size;
    }
    if (item?.hasEOL) {
      lines.push(current.trim());
      current = '';
      prevEnd = null;
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines.filter(Boolean);
}

export default async function (req: any) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const items = Array.isArray(body?.books) ? body.books.slice(0, 12) : [];
    if (!items.length) return Response.json({ error: 'books required' }, { status: 400 });
    const dryRun = body?.dryRun !== false;
    const maxPages = Math.min(Number(body?.maxPages) || MAX_PAGES, MAX_PAGES);
    const startedAt = Date.now();
    const budgetMs = Math.min(Number(body?.budgetMs) || 220000, 260000);

    // unpdf is pdf.js packaged for a server: no browser worker, no canvas, and
    // it only reads text, which is all this repair needs.
    const { getResolvedPDFJS } = await import('npm:unpdf@0.12.1');
    const pdfjs = await getResolvedPDFJS();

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

        // A book that already has pages is left alone, unless the caller asks for
        // a refresh: then the same pages are rewritten in place from the PDF.
        const replace = body?.replace === true;
        const existingPages = await base44.asServiceRole.entities.BookPage
          .filter({ bookId: book.id, isPublished: true }, { limit: 300 })
          .then((page: any) => (page?.items || []).sort((a: any, b: any) => (a.pageNumber || 0) - (b.pageNumber || 0)))
          .catch(() => []);
        if (existingPages.length && !replace) { results.push({ ...entry, skipped: 'already has pages' }); continue; }

        const padded = normalizeFolderNumber(String(item.folder || book.folderNumber || '').replace(/^0+(?=\d)/, ''));
        const folder = padded ? rootKids.find((f: any) => folderNameMatchesNumber(f.name, padded)) : null;
        if (!folder) { results.push({ ...entry, error: 'Drive folder not found' }); continue; }
        entry.driveFolder = folder.name;

        const kids = await driveList(auth, `'${folder.id}' in parents and trashed=false`);
        const pdf = kids.find((k: any) => /complete.?book/i.test(k.name) && /pdf/i.test(k.mimeType)) ||
          kids.find((k: any) => /pdf/i.test(k.mimeType));
        if (!pdf) { results.push({ ...entry, error: 'no Complete Book PDF in the folder' }); continue; }
        entry.pdf = pdf.name;

        const length = Number(pdf.size || 0);
        if (!length) { results.push({ ...entry, error: 'the PDF has no size on Drive' }); continue; }
        entry.pdfMb = +(length / 1048576).toFixed(1);
        const fileUrl = `https://www.googleapis.com/drive/v3/files/${pdf.id}?alt=media&supportsAllDrives=true`;

        // The words only: the same PDF with its pictures left out, so a 130 MB
        // book becomes a few megabytes and fits in memory.
        const stripped = await stripImageStreams(fileUrl, auth);
        entry.textOnlyMb = +(stripped.bytes.length / 1048576).toFixed(1);
        if (!stripped.bytes.length) { results.push({ ...entry, error: 'the PDF could not be read' }); continue; }

        const doc = await pdfjs.getDocument({
          data: stripped.bytes,
          isEvalSupported: false,
          disableFontFace: true,
          useSystemFonts: false,
        }).promise;
        entry.pdfPages = doc.numPages;

        const pages: { page: number; html: string; text: string }[] = [];
        const limit = Math.min(doc.numPages, maxPages);
        for (let n = 1; n <= limit; n += 1) {
          const page = await doc.getPage(n);
          const content = await page.getTextContent();
          const paragraphs = pageParagraphs(content.items || []);
          const text = paragraphs.join(' ').replace(/\s+/g, ' ').trim();
          page.cleanup();
          if (words(text) < MIN_WORDS) continue;
          if (COPYRIGHT.test(text)) continue;
          pages.push({ page: n, html: paragraphsToHtml(paragraphs), text });
        }

        // The story proper: past the title, copyright and front matter, and up to
        // the last page before the questions and notes at the back.
        let start = 0;
        while (start < pages.length && (FRONT_MATTER.test(pages[start].text) || isTitlePage(pages[start].text))) {
          start += 1;
        }
        // The back matter runs from its first heading to the end of the book.
        const backAt = pages.findIndex((p, index) => index > start && BACK_MATTER.test(p.text));
        const end = backAt > start ? backAt - 1 : pages.length - 1;
        const story = end >= start ? pages.slice(start, end + 1) : [];
        entry.dropped = { front: start, back: Math.max(pages.length - 1 - end, 0) };
        pages.length = 0;
        pages.push(...story);
        await doc.destroy();
        entry.storyPages = pages.length;


        if (!pages.length) {
          results.push({ ...entry, error: 'the PDF has no extractable story text' });
          continue;
        }
        if (dryRun) {
          results.push({
            ...entry,
            dryRun: true,
            first: pages.slice(0, 3).map((p) => ({ pdfPage: p.page, words: words(p.text), text: p.text.slice(0, 130) })),
            last: pages.slice(-3).map((p) => ({ pdfPage: p.page, words: words(p.text), text: p.text.slice(0, 130) })),
          });
          continue;
        }

        const created = pages.map((p, index) => ({
          bookId: book.id,
          pageNumber: index + 1,
          pageText: p.html,
          illustrationUrl: '',
          illustration_alt: '',
          isPublished: true,
        }));
        const made = existingPages.length
          ? await base44.asServiceRole.entities.BookPage.bulkUpdate(
              existingPages.map((page: any, index: number) => ({
                id: page.id,
                pageText: created[index]?.pageText ?? page.pageText,
                illustrationUrl: created[index]?.illustrationUrl ?? page.illustrationUrl,
              }))
            )
          : await base44.asServiceRole.entities.BookPage.bulkCreate(created);
        results.push({
          ...entry,
          pagesCreated: Array.isArray(made) ? made.length : created.length,
          source: `Complete Book PDF text: ${pdf.name}`,
        });
      } catch (error: any) {
        console.error('extractPdfStoryPages failed', item.bookId, error?.message);
        results.push({ ...entry, error: String(error?.message || error) });
      }
    }

    return Response.json({ ok: true, dryRun, attempted: results.length, results });
  } catch (error) {
    return internalError(error, 'extractPdfStoryPages');
  }
}