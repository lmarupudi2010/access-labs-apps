// A story can be sold only when its reader has pages to open. BookPage is
// admin-only, so this check always uses the service role.

const STORY_TYPES = new Set(["storybook", "novel", "non-fiction", "nonfiction"]);

function rowsOf(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray((value as any).items)) return (value as any).items;
  return [];
}

export function isStorySale(book: any): boolean {
  const type = String(book?.bookType || "").trim().toLowerCase().replace(/[^a-z]/g, "");
  if (type === "coloringbook" || type === "activityworkbook" || type === "bundlecollection") return false;
  if (STORY_TYPES.has(type)) return true;
  const category = String(book?.category || "").trim().toLowerCase();
  return category !== "coloring book" && category !== "activity/workbook" && category !== "bundle/collection";
}

export async function bookHasReaderPages(base44: any, bookId: string): Promise<boolean> {
  if (!bookId) return false;
  const found = await base44.asServiceRole.entities.BookPage.filter({ bookId }, null, 1).catch(() => null);
  return rowsOf(found).length > 0;
}

export async function storyReaderReady(base44: any, book: any): Promise<boolean> {
  if (!book?.id) return false;
  if (!isStorySale(book)) return true;
  if (book.readAlongEnabled === false) return false;
  return bookHasReaderPages(base44, book.id);
}
