// Base44 filter has two shapes. Passing a sort string, or no second argument,
// returns an array. Passing an options object returns one cursor page:
// { items, has_more, next_cursor }. A reader that assumes only one shape
// crashes or drops the list when the other shape comes back.
export function listRows(page) {
  if (Array.isArray(page)) return page;
  if (page && Array.isArray(page.items)) return page.items;
  return [];
}

export function listCursor(page) {
  if (!page || Array.isArray(page) || !page.has_more) return null;
  return page.next_cursor || null;
}
