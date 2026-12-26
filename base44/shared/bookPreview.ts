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

// Pages of a printable that are not a picture to colour in: the title page, the
// "This Book Belongs To" page, the tips page, the note for grown-ups and the
// back-matter page that lists the other books.
const SKIP_PAGE = [
  /belongs to/i,
  /this book is/i,
  /coloring tips/i,
  /colouring tips/i,
  /color tips/i,
  /how to use/i,
  /for parents and teachers/i,
  /parents and teachers/i,
  /note for parents/i,
  /notes for parents/i,
  /note to parents/i,
  /a note to/i,
  /more books/i,
  /also by/i,
  /about the author/i,
  /about the publisher/i,
  /copyright/i,
  /all rights reserved/i,
  /isbn/i,
  /title page/i,
  /^try your colou?rs here\.?$/i,
];

const sameTitle = (text: string, title: string) => {
  const a = plain(text).toLowerCase();
  const b = plain(title).toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;
  // "Owl Coloring Book" is still the title page of a book named Owl.
  return a.startsWith(`${b} `) || a.startsWith(`${b}:`);
};

// The book's own pages: numbered, illustrated, one record per page number (the
// record with the longest text wins).
export function usablePages(pages: any[]): any[] {
  const byNumber = new Map<number, any>();
  for (const page of pages || []) {
    const url = String(page?.illustrationUrl || "").trim();
    const number = Number(page?.pageNumber || 0);
    if (!url || !Number.isFinite(number) || number < 1) continue;
    const kept = byNumber.get(number);
    if (!kept || plain(page.pageText).length > plain(kept.pageText).length) {
      byNumber.set(number, { ...page, pageNumber: number, illustrationUrl: url });
    }
  }
  return [...byNumber.values()].sort((a, b) => a.pageNumber - b.pageNumber);
}

// Three different pages at the given positions through the list. When two
// positions land on the same page, the nearest free page is taken instead, so
// three different pages come back whenever the book has them.
function pickAt(list: any[], fractions: number[]): any[] {
  if (list.length <= 3) return list.slice(0, 3);
  const used = new Set<number>();
  const chosen: any[] = [];
  for (const fraction of fractions) {
    let index = Math.round((list.length - 1) * fraction);
    if (used.has(index)) {
      for (let step = 1; step < list.length; step += 1) {
        const before = index - step;
        const after = index + step;
        if (before >= 0 && !used.has(before)) { index = before; break; }
        if (after < list.length && !used.has(after)) { index = after; break; }
      }
    }
    if (used.has(index)) continue;
    used.add(index);
    chosen.push(list[index]);
  }
  for (const page of list) {
    if (chosen.length >= 3) break;
    if (!chosen.includes(page)) chosen.push(page);
  }
  return chosen.sort((a, b) => a.pageNumber - b.pageNumber);
}

// A story reads from page 1, so the samples are the opening page, one about 40%
// of the way in and one about 70% of the way in.
export function pickStoryPages(pages: any[]): any[] {
  return pickAt(pages || [], [0, 0.4, 0.7]);
}

// A printable has no story order: its samples are three of its picture pages,
// spread through the book, never the cover, the title page, the belongs-to page
// or the back-matter pages.
export function pickPicturePages(book: any, pages: any[]): any[] {
  const list = pages || [];
  const cover = String(book?.coverImageUrl || "").trim();
  const title = String(book?.title || "").trim();
  const pictures = list.filter((page) => {
    if (cover && String(page.illustrationUrl) === cover) return false;
    if (sameTitle(page.pageText, title)) return false;
    const text = plain(page.pageText);
    return !SKIP_PAGE.some((re) => re.test(text));
  });
  // Never fall back to the unfiltered pages: that puts the title page back
  // into the sample when a book has fewer than three picture pages.
  return pickAt(pictures, [0.05, 0.5, 0.95]);
}

export function coverSpread(book: any): Spread | null {
  const cover = String(book?.coverImageUrl || "").trim();
  return cover ? { pageNumber: 0, illustrationUrl: cover, label: "Cover" } : null;
}

const toSpread = (page: any): Spread => ({
  pageNumber: Number(page.pageNumber),
  illustrationUrl: String(page.illustrationUrl),
});

// Exactly three pages when the book has them: the cover first only when there
// are not enough pages, and never the same page twice. Two pages that share one
// picture are still two different pages of the book.
export function withCoverFallback(book: any, spreads: Spread[]): Spread[] {
  const seenPages = new Set<number>();
  const unique = spreads.filter((spread) => {
    if (!String(spread.illustrationUrl || "").trim() || seenPages.has(spread.pageNumber)) return false;
    seenPages.add(spread.pageNumber);
    return true;
  });
  if (unique.length >= 3) return unique.slice(0, 3);
  const cover = coverSpread(book);
  if (cover) return [cover, ...unique].slice(0, 3);
  return unique;
}

// A book whose pages live only in its own reader file carries its three sample
// pictures on the record itself, in reading order.
export function sampleGallerySpreads(book: any): Spread[] {
  const urls = Array.isArray(book?.galleryImages)
    ? book.galleryImages.map((url: any) => String(url || "").trim()).filter(Boolean).slice(0, 3)
    : [];
  return urls.map((url: string, index: number) => ({
    pageNumber: index + 1,
    illustrationUrl: url,
    label: `Sample ${index + 1}`,
  }));
}

export function storySpreads(book: any, pages: any[]): Spread[] {
  const picked = pickStoryPages(usablePages(pages)).map(toSpread);
  return withCoverFallback(book, picked);
}

// A book whose samples are hand-picked (manualSamples) shows its own
// galleryImages, in that order, instead of pages chosen for it. Every other book
// keeps the automatic choice.
export function pictureSpreads(book: any, pages: any[]): Spread[] {
  const manual =
    book?.manualSamples && Array.isArray(book?.galleryImages)
      ? book.galleryImages
          .map((url: any) => String(url || "").trim())
          .filter(Boolean)
          .slice(0, 3)
      : [];
  if (manual.length) {
    return manual.map((url: string, index: number) => ({
      pageNumber: index + 1,
      illustrationUrl: url,
      label: `Sample ${index + 1}`,
    }));
  }
  const own = usablePages(pages);
  const picked = pickPicturePages(book, own).map(toSpread);
  return withCoverFallback(book, picked);
}

// One page from each of three different member books, each taken at a different
// point through its own story so the strip reads as three different books and
// never as page 1 three times. Each spread carries the member's title.
export function bundleSpreads(members: { book: any; pages: any[] }[]): Spread[] {
  const spreads: Spread[] = [];
  const seenUrls = new Set<string>();
  const depths = [0, 0.4, 0.7];
  (members || []).forEach((member, index) => {
    if (spreads.length >= 3) return;
    const own = usablePages(member.pages);
    const depth = depths[index] ?? 0.5;
    const page = own.length
      ? own[Math.min(own.length - 1, Math.round((own.length - 1) * depth))]
      : null;
    const url = page ? String(page.illustrationUrl) : String(member.book?.coverImageUrl || "").trim();
    if (!url || seenUrls.has(url)) return;
    seenUrls.add(url);
    spreads.push({
      pageNumber: page ? Number(page.pageNumber) : 0,
      illustrationUrl: url,
      label: String(member.book?.title || "").trim() || undefined,
    });
  });
  return spreads;
}