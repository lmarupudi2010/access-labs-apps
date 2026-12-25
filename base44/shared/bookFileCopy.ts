// Shared plumbing for the admin functions that copy a book's files into private
// storage. Both copyPaidFilesToPrivate and migrateDriveFilesToPrivate read a
// whole entity a page at a time and stop before the platform's time limit, so
// that logic lives here once.

const PAGE = 200;

// Every row of a query, a page at a time.
export async function readAll(entity: any, query: any, fields: string[]): Promise<any[]> {
  const rows: any[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 30; page += 1) {
    const options: any = { fields, sort: 'id', limit: PAGE };
    if (cursor) options.cursor = cursor;
    const result = await entity.filter(query, options);
    const items = Array.isArray(result) ? result : result?.items || [];
    rows.push(...items);
    if (Array.isArray(result)) break;
    const next = result?.next_cursor || null;
    if (!result?.has_more || !next) break;
    cursor = next;
  }
  return rows;
}

// The limits one copy run works to: a wall-clock budget, and a cap on how many
// files it copies. A run that hits either stops cleanly and can be started again.
export function createCopyBudget({ timeBudgetMs, maxFiles, count }: { timeBudgetMs: number; maxFiles: number; count: () => number }) {
  const startedAt = Date.now();
  const outOfTime = () => Date.now() - startedAt > timeBudgetMs;
  const full = () => count() >= maxFiles;
  const stop = () => outOfTime() || full();
  return { outOfTime, full, stop };
}