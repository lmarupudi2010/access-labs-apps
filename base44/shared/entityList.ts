// Same two filter shapes as the site reader: an array, or one cursor page.
export function listRows(page: unknown): any[] {
  if (Array.isArray(page)) return page;
  if (page && Array.isArray((page as any).items)) return (page as any).items;
  return [];
}

export function listCursor(page: unknown): string | null {
  if (!page || Array.isArray(page) || !(page as any).has_more) return null;
  return (page as any).next_cursor || null;
}
