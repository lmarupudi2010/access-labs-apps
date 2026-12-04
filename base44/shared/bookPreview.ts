// The three sample pages a book shows in "Look inside" and in the book page's
// "Three sample pages" block. One set of rules, shared by the preview function
// so a book can never show the same page twice, another book's picture, or an
// empty box.

export type Spread = { pageNumber: number; illustrationUrl: string; label?: string };

const plain = (value: any) =>
  String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Pages that are not a page of the book itself: the title page, the "This Book
// Belongs To" page, the guide / tips pages and the back cover.
const FRONT_MATTER = [
  /belongs to/i,
  /this book is/i,
  /copyright/i,
  /all rights reserved/i,
  /isbn/i,
  /coloring tips/i,
  /colouring tips/i,
  /color tips/i,
  /how to use/i,
  /how each picture works/i,
  /get ready to draw/i,
  /what is in this book/i,
  /in this book/i,
  /a note to/i,
  /parent guide/i,
  /teacher guide/i,
  /tips for/i,
];

const BACK_MATTER = [
  /also by/i,
  /more (coloring|colouring|activity) books/i,
  /more books/i,
  /about the author/i,
  /about the publisher/i,
  /thank you for/i,
  /back cover/i,
  /check out/i,
  /visit us/i,
];

// A page whose picture lives under another book's intake folder is that book's
// picture, never this one's.
function fromAnotherBook(url: string, slug: string): boolean {
  const match = String(url || "").match(/\/intake\/books\/([^/]+)\//i);
  if (!match) return false;
  let folder = match[1];
  try {
    folder = decodeURIComponent(folder);
  } catch {
    // A malformed escape leaves the folder as written.
  }
  return folder.trim().toLowerCase() !== String(slug || "").trim().toLowerCase();
}

// The book's own pages: illustrated, numbered, one record per page number (the
// record with the longest text wins), and none of another book's pictures.
export function usablePages(pages: any[], slug: string): any[] {
  const byNumber = new Map<number, any>();
  for (const page of pages || []) {
    const url = String(page?.illustrationUrl || "").trim();
    const number = Number(page?.pageNumber || 0);
    if (!url || !Number.isFinite(number) || number < 1) continue;
    if (fromAnotherBook(url, slug)) continue;
    const kept = byNumber.get(number);
    if (!kept || plain(page.pageText).length > plain(kept.pageText).length) {
      byNumber.set(number, { ...page, pageNumber: number, illustrationUrl: url });
    }
  }
  return [...byNumber.values()].sort((a, b) => a.pageNumber - b.pageNumber);
}

const isFrontMatter = (page: any) => FRONT_MATTER.some((re) => re.test(plain(page.pageText)));
const isBackMatter = (page: any) => BACK_MATTER.some((re) => re.test(plain(page.pageText)));

// A story reads from page 1, so the samples are the opening page, one about 40%
// of the way in and one about 70% of the way in.
export function pickStoryPages(pages: any[]): any[] {
  const list = pages || [];
  if (!list.length) return [];
  const last = list.length - 1;
  const wanted = [0, Math.round(last * 0.4), Math.round(last * 0.7)];
  const chosen: any[] = [];
  for (const index of wanted) {
    const page = list[Math.min(index, last)];
    if (page && !chosen.includes(page)) chosen.push(page);
  }
  // A short book may land two targets on the same page; fill from the pages in
  // between so three different pages are always preferred over a repeat.
  for (const page of list) {
    if (chosen.length >= 3) break;
    if (!chosen.includes(page)) chosen.push(page);
  }
  return chosen.slice(0, 3).sort((a, b) => a.pageNumber - b.pageNumber);
}

// A printable book has no story order: its samples are its first three picture
// pages, skipping the title page, the belongs-to page, the guide pages and the
// back cover.
export function pickPicturePages(pages: any[]): any[] {
  const list = pages || [];
  const usable = list.filter((page, index) => {
    if (index === 0 && plain(page.pageText).length > 0) return false; // title page
    return !isFrontMatter(page) && !isBackMatter(page);
  });
  const pool = usable.length ? usable : list;
  return pool.slice(0, 3);
}

export function coverSpread(book: any): Spread | null {
  const cover = String(book?.coverImageUrl || "").trim();
  return cover ? { pageNumber: 0, illustrationUrl: cover, label: "Cover" } : null;
}

const toSpread = (page: any): Spread => ({
  pageNumber: Number(page.pageNumber),
  illustrationUrl: String(page.illustrationUrl),
});

// Exactly three pages when the book has them: the cover first if there are not
// enough pages, and never the same picture twice.
export function withCoverFallback(book: any, spreads: Spread[]): Spread[] {
  const seen = new Set<string>();
  const unique = spreads.filter((spread) => {
    const key = spread.illustrationUrl;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (unique.length >= 3) return unique.slice(0, 3);
  const cover = coverSpread(book);
  if (cover && !seen.has(cover.illustrationUrl)) return [cover, ...unique].slice(0, 3);
  return unique;
}

export function storySpreads(book: any, pages: any[]): Spread[] {
  const picked = pickStoryPages(usablePages(pages, book?.slug)).map(toSpread);
  return withCoverFallback(book, picked);
}

export function pictureSpreads(book: any, pages: any[]): Spread[] {
  const own = usablePages(pages, book?.slug);
  const picked = pickPicturePages(own).map(toSpread);
  return withCoverFallback(book, picked);
}

// One page from each of three different member books, each labelled with the
// title of the book it comes from.
export function bundleSpreads(
  members: { book: any; pages: any[] }[]
): Spread[] {
  const spreads: Spread[] = [];
  for (const member of members || []) {
    if (spreads.length >= 3) break;
    const own = usablePages(member.pages, member.book?.slug);
    const page = pickStoryPages(own)[0] || own[0];
    const url = page ? String(page.illustrationUrl) : String(member.book?.coverImageUrl || "").trim();
    if (!url) continue;
    spreads.push({
      pageNumber: page ? Number(page.pageNumber) : 0,
      illustrationUrl: url,
      label: String(member.book?.title || "").trim() || undefined,
    });
  }
  return spreads;
}