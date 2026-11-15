import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const MAX_ITEMS = 12;
const PAGE_SCAN = 240;

// The first sentence of a page, as plain text. It is what the illustration on
// that page shows, taken from the book's own record — never written by hand.
function firstSentence(html: unknown): string {
  const text = String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&rsquo;|&#8217;/g, '\u2019')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return '';
  const match = text.match(/^.*?[.!?](?=\s|$)/);
  return (match ? match[0] : text).slice(0, 160);
}

// Public, read-only: the Reading Together strip needs a handful of interior
// illustrations from published books. BookPage is admin-only, so the strip
// cannot read it from the browser; this returns only the illustration URL and
// the one sentence printed on that page. No unpublished book and no full story
// text is ever returned.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);

    const { items: books } = await base44.asServiceRole.entities.Book.filter(
      { isPublished: true },
      { sort: 'sortOrder', limit: 60 }
    );
    const byId = new Map((books || []).map((b: any) => [b.id, b]));

    const { items: pages } = await base44.asServiceRole.entities.BookPage.filter(
      { illustrationUrl: { $exists: true } },
      { sort: 'pageNumber', limit: PAGE_SCAN }
    );

    const seen = new Set<string>();
    // One picture per spot: no book appears twice, and no illustration FILE is
    // reused for two different cards in the same strip — some titles share art.
    const usedImages = new Set<string>();
    const items: any[] = [];
    for (const page of pages || []) {
      const book: any = byId.get(page.bookId);
      if (!book || seen.has(book.id)) continue;
      const imageUrl = typeof page.illustrationUrl === 'string' ? page.illustrationUrl.trim() : '';
      const scene = firstSentence(page.pageText);
      if (!imageUrl || !scene) continue;
      const imageKey = imageUrl.split("?")[0].toLowerCase();
      if (usedImages.has(imageKey)) continue;
      seen.add(book.id);
      usedImages.add(imageKey);
      items.push({
        bookId: book.id,
        title: book.title || '',
        author: book.author || '',
        slug: book.slug || '',
        pageNumber: page.pageNumber || 1,
        imageUrl,
        scene,
      });
      if (items.length >= MAX_ITEMS) break;
    }

    console.log(`readingGalleryArt: ${items.length} illustrations from ${books?.length || 0} published books`);
    return Response.json({ items });
  } catch (error: any) {
    console.error('readingGalleryArt failed', error?.message);
    return Response.json({ items: [], error: error?.message || 'Could not load illustrations' }, { status: 500 });
  }
}