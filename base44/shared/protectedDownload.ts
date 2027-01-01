import { PDFDocument } from 'npm:pdf-lib@1.17.1';
import { checkBookAccess } from './entitlements.ts';
import {
  activitySpreads,
  guestColoringPdfPageNumbers,
  guestColoringPdfPagesFromPictures,
  picturePageNumbersFromTexts,
  previewColoringPdfPagesFromPictures,
} from './coloringSample.js';
import { signPrivateFileRef } from './r2Storage.ts';
import {
  decideDownload,
  samplePageCount,
  membershipFrom,
  previewImagesOf,
  storedFileOf,
} from './downloadAccess.js';

// The server side of every full-file download: the shared download button, the
// printable counter, the story PDF and the digital purchase link all come
// through resolveDownload, so the rule in downloadAccess.js is the only one.
// The stored address leaves this module only after decideDownload allows it.
// Everyone else gets the record's preview pictures, and on request a sample
// PDF built here from the file's first pages.

const ENTITY = { printable: 'Printable', digital: 'DigitalProduct', book: 'Book' } as const;
export type DownloadKind = keyof typeof ENTITY;
export const isDownloadKind = (kind: unknown): kind is DownloadKind =>
  typeof kind === 'string' && Object.prototype.hasOwnProperty.call(ENTITY, kind);

const MAX_SAMPLE_SOURCE_BYTES = 60 * 1024 * 1024;
const SIGNED_SECONDS = 900;

const asRows = (result: any) => (Array.isArray(result) ? result : result?.items || []);

// A file in the app's own public store is written as
// https://base44.app/api/apps/<app>/files/mp/public/<app>/<file>, which answers
// 403 to a plain fetch; the media host serves the same file.
const APP_FILE_PATH = /^\/api\/apps\/[^/]+\/files\/mp\/public\/([^/]+)\/(.+)$/;
export function browserFileUrl(url: string): string {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'base44.app') {
      const match = parsed.pathname.match(APP_FILE_PATH);
      if (match) return `https://media.base44.com/files/public/${match[1]}/${match[2]}`;
    }
    if (host === 'drive.google.com' || host === 'docs.google.com') {
      const fromPath = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      const id = parsed.searchParams.get('id') || (fromPath ? fromPath[1] : '');
      if (id) return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`;
    }
    return raw;
  } catch {
    return raw;
  }
}

export async function freeBookIds(base44: any): Promise<string[]> {
  const rows = asRows(
    await base44.asServiceRole.entities.Book.filter({ isFree: true, isPublished: true }, null, 50).catch(() => [])
  );
  return rows.map((row: any) => String(row.id));
}

export async function membershipOf(base44: any, user: any) {
  if (!user) return membershipFrom({});
  const db = base44.asServiceRole;
  const [subscriptions, clubRows, plans] = await Promise.all([
    db.entities.UserSubscription.filter({ userId: user.id, status: 'active' }).catch(() => []),
    user.email ? db.entities.ClubMember.filter({ user_email: user.email, status: 'active' }).catch(() => []) : [],
    db.entities.Plans.list(null, 100).catch(() => null),
  ]);
  return membershipFrom({ subscriptions: asRows(subscriptions), clubRows: asRows(clubRows), plans: plans ? asRows(plans) : null });
}

async function purchasedProduct(base44: any, user: any, productId: string): Promise<boolean> {
  if (!user) return false;
  const rows = asRows(
    await base44.asServiceRole.entities.Base44Purchase.filter({ productId, status: 'paid' }).catch(() => [])
  );
  const email = String(user.email || '').toLowerCase();
  return rows.some(
    (p: any) => p.appUserId === user.id || (!!email && String(p.buyerEmail || '').toLowerCase() === email)
  );
}

// Loads the record and the facts the rule needs, then decides.
export async function decideFor(base44: any, user: any, kind: DownloadKind, id: string) {
  const db = base44.asServiceRole;
  const record = await db.entities[ENTITY[kind]].get(id).catch(() => null);
  if (!record) return { record: null, book: null, decision: { allowed: false, reason: 'not_found' } };

  const bookId = kind === 'book' ? record.id : kind === 'printable' ? String(record.related_book || '').trim() : '';
  const [free, membership, bookAccess, purchased, book] = await Promise.all([
    freeBookIds(base44),
    membershipOf(base44, user),
    bookId ? checkBookAccess(base44, user, bookId).catch(() => null) : null,
    kind === 'digital' ? purchasedProduct(base44, user, record.id) : false,
    kind === 'printable' && bookId ? db.entities.Book.get(bookId).catch(() => null) : null,
  ]);
  const decision = decideDownload({ kind, record, user, freeBookIds: free, membership, bookAccess, purchased, book });
  return { record, book: kind === 'book' ? record : book, decision };
}

// A link the browser can open for the full file: the stored public address as
// it is stored, or a short-lived signed link for a private reference.
export async function fullFileUrl(base44: any, kind: DownloadKind, record: any, book: any): Promise<string> {
  const { url, privateRef } = storedFileOf(kind, record, book);
  if (privateRef) {
    const signed = await signPrivateFileRef(base44, privateRef, SIGNED_SECONDS).catch(() => null);
    if (signed) return signed;
  }
  return browserFileUrl(url);
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

// The first pages of a PDF as a new PDF, for a visitor who may not have the
// whole file. Built on the server from the stored file, so its address never
// reaches the browser. Null when the file is not a readable PDF.
function coloringIndexes(total: number, pageNumbers: number[]) {
  const wanted = pageNumbers.filter((n) => n >= 1 && n <= total);
  if (wanted.length) return wanted.map((n) => n - 1);
  if (total < 4) return Array.from({ length: total }, (_, i) => i);
  // Opening pages only. A middle or last page is not a guest sample.
  const opening = [1, 2, 3, 4].filter((n) => n <= total);
  return opening.map((n) => n - 1);
}

export async function samplePdfFromUrl(source: string, title: string, maxPages = 0, pageNumbers: number[] | null = null) {
  if (!source) return null;
  try {
    const res = await fetch(source);
    if (!res.ok) return null;
    const declared = Number(res.headers.get('content-length') || 0);
    if (declared > MAX_SAMPLE_SOURCE_BYTES) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length > MAX_SAMPLE_SOURCE_BYTES) return null;
    const full = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const total = full.getPageCount();
    const indexes = pageNumbers
      ? coloringIndexes(total, pageNumbers)
      : Array.from({ length: maxPages > 0 ? Math.min(maxPages, total) : samplePageCount(total) }, (_, i) => i);
    if (!indexes.length) return null;
    const sample = await PDFDocument.create();
    const pages = await sample.copyPages(full, indexes);
    pages.forEach((page) => sample.addPage(page));
    sample.setTitle(`${title || 'Sample'} (sample pages)`);
    return { pdfBase64: toBase64(await sample.save()), pages: indexes.length, totalPages: total, pageNumbers: indexes.map((i) => i + 1) };
  } catch (error) {
    console.error('protectedDownload: sample could not be built', { title, error: String(error) });
    return null;
  }
}

async function pdfPageTexts(bytes: Uint8Array): Promise<string[]> {
  const { getResolvedPDFJS } = await import('npm:unpdf@0.12.1');
  const pdfjs = await getResolvedPDFJS();
  const doc = await pdfjs.getDocument({
    data: bytes,
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
  }).promise;
  const texts: string[] = [];
  for (let n = 1; n <= doc.numPages; n += 1) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    texts.push((content.items || []).map((item: any) => (typeof item.str === 'string' ? item.str : '')).join(' ').replace(/\s+/g, ' ').trim());
    page.cleanup();
  }
  return texts;
}

// A coloring sample is built from real picture pages. When the book has no page
// records, the PDF's own words choose those pictures. `guest` keeps the file
// inside the first two pictures. `preview` is the cover and three pictures.
export async function coloringSamplePdfFromUrl(
  source: string,
  title: string,
  pageNumbers: number[] | null,
  kind: 'guest' | 'preview' = 'guest',
) {
  if (!source) return null;
  try {
    const res = await fetch(source);
    if (!res.ok) return null;
    const declared = Number(res.headers.get('content-length') || 0);
    if (declared > MAX_SAMPLE_SOURCE_BYTES) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length > MAX_SAMPLE_SOURCE_BYTES) return null;
    let numbers = Array.isArray(pageNumbers) ? pageNumbers.filter((n) => n >= 1) : [];
    if (!numbers.length) {
      const pictures = picturePageNumbersFromTexts(await pdfPageTexts(bytes), title);
      numbers = kind === 'preview'
        ? previewColoringPdfPagesFromPictures(pictures)
        : guestColoringPdfPagesFromPictures(pictures.slice(0, 2));
    }
    if (!numbers.length) return null;
    return samplePdfFromBytes(bytes, title, numbers);
  } catch (error) {
    console.error('protectedDownload: coloring sample could not be built', { title, error: String(error) });
    return null;
  }
}

async function samplePdfFromBytes(bytes: Uint8Array, title: string, pageNumbers: number[]) {
  const full = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = full.getPageCount();
  const indexes = coloringIndexes(total, pageNumbers);
  if (!indexes.length) return null;
  const sample = await PDFDocument.create();
  const pages = await sample.copyPages(full, indexes);
  pages.forEach((page) => sample.addPage(page));
  sample.setTitle(`${title || 'Sample'} (sample pages)`);
  return { pdfBase64: toBase64(await sample.save()), pages: indexes.length, totalPages: total, pageNumbers: indexes.map((i) => i + 1) };
}

function isColoringSample(kind: DownloadKind, record: any, book: any) {
  const type = String(book?.bookType || record?.bookType || record?.category || "");
  return /coloring|activity/i.test(type);
}

async function coloringSpreads(base44: any, bookId: string) {
  if (!bookId) return { spreads: [], title: "" };
  const pages = asRows(await base44.asServiceRole.entities.BookPage.filter({ bookId }).catch(() => []));
  const spreads = pages
    .filter((page: any) => page.illustrationUrl && (page.pageNumber || 0) > 0)
    .map((page: any) => ({
      pageNumber: page.pageNumber,
      illustrationUrl: page.illustrationUrl,
      pageText: page.pageText || "",
    }));
  const book = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
  return { spreads, title: book?.title || "" };
}

export async function coloringPageNumbers(base44: any, bookId: string) {
  const { spreads, title } = await coloringSpreads(base44, bookId);
  return guestColoringPdfPageNumbers(spreads, title);
}

export async function previewColoringPageNumbers(base44: any, bookId: string) {
  const { spreads, title } = await coloringSpreads(base44, bookId);
  const pictures = activitySpreads(spreads, title).map((page: any) => page.pageNumber);
  return previewColoringPdfPagesFromPictures(pictures);
}

export async function samplePdf(base44: any, kind: DownloadKind, record: any, book: any) {
  const url = await fullFileUrl(base44, kind, record, book);
  const title = String(record?.title || "");
  if (!isColoringSample(kind, record, book)) return samplePdfFromUrl(url, title);
  const bookId = kind === "book" ? record?.id : String(record?.related_book || book?.id || "");
  const numbers = await coloringPageNumbers(base44, bookId);
  return coloringSamplePdfFromUrl(url, title, numbers, 'guest');
}

// The first page or two of a free try-it file: enough to open and print, never
// the whole pack.
const FREE_SAMPLE_PAGES = 2;
export async function freeSamplePdf(base44: any, kind: DownloadKind, record: any, book: any) {
  return samplePdfFromUrl(
    await fullFileUrl(base44, kind, record, book),
    String(record?.title || ''),
    FREE_SAMPLE_PAGES
  );
}

// The whole answer the shared download button reads.
//   allowed: { allowed: true, url, title }
//   refused: { allowed: false, reason, preview: { images }, sample? }
export async function resolveDownload(
  base44: any,
  user: any,
  kind: DownloadKind,
  id: string,
  options: { sample?: boolean } = {}
) {
  const { record, book, decision } = await decideFor(base44, user, kind, id);
  if (!record || decision.reason === 'not_found') return { status: 404, body: { allowed: false, reason: 'not_found' } };

  if (decision.allowed) {
    const url = await fullFileUrl(base44, kind, record, book);
    if (!url) return { status: 404, body: { allowed: false, reason: 'no_file' } };
    return { status: 200, body: { allowed: true, reason: decision.reason, url, title: record.title || '' } };
  }

  const body: any = {
    allowed: false,
    reason: decision.reason,
    title: record.title || '',
    preview: { images: previewImagesOf(kind, record) },
  };
  // A visitor with no account asking for a free try-it file is answered with its
  // first page or two; anyone else asking for a sample gets the usual preview.
  if (options.sample || decision.reason === 'free_sample') {
    body.sample =
      decision.reason === 'free_sample'
        ? await freeSamplePdf(base44, kind, record, book)
        : await samplePdf(base44, kind, record, book);
  }
  return { status: 200, body };
}

// Which published records have a file at all, by id only, for the shelves and
// cards that offer a download. The file field itself is hidden from client
// reads, so the browser asks here instead of looking at it.
export async function availableIds(base44: any, kind: DownloadKind): Promise<string[]> {
  const entity = base44.asServiceRole.entities[ENTITY[kind]];
  const fields =
    kind === 'book'
      ? ['id', 'completePdfUrl', 'privateFiles']
      : kind === 'digital'
        ? ['id', 'downloadUrl', 'file_uri']
        : ['id', 'downloadUrl', 'lockedDownloadUrl', 'privateFileRef'];
  const ids: string[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const result = await entity.filter(
      { isPublished: true },
      { limit: 500, fields, ...(cursor ? { cursor } : {}) }
    );
    for (const row of asRows(result)) {
      const { url, privateRef } = storedFileOf(kind, row, null);
      if (url || privateRef) ids.push(String(row.id));
    }
    if (!result?.has_more || !result?.next_cursor) break;
    cursor = result.next_cursor;
  }
  return ids;
}