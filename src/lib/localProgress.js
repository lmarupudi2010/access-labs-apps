// Reading progress kept on the device, so a visitor who has not signed in still
// sees how far they got as soon as they come back to the same browser. The same
// rows are pushed into ReadingProgress once they sign in, and the local copy is
// then cleared: from that point the account is the source of truth.

import { base44 } from "@/api/base44Client";

const KEY = "accesslabs:reading-progress";
// A device never needs more than a shelf's worth of rows.
const MAX_ROWS = 200;

export function readLocalProgress() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((row) => row && row.book_id) : [];
  } catch {
    return [];
  }
}

function writeAll(rows) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(rows.slice(0, MAX_ROWS)));
  } catch {
    /* private mode, or the storage is full: progress simply stays in memory */
  }
}

// The newest reading of a book wins, so a page turn never leaves the shelf
// showing an older page.
export function recordLocalProgress(entry) {
  if (!entry || !entry.book_id) return;
  const rows = readLocalProgress();
  const index = rows.findIndex((row) => row.book_id === entry.book_id);
  const previous = index >= 0 ? rows[index] : null;
  if (previous && String(previous.last_read_at || "") > String(entry.last_read_at || "")) return;
  const next = { ...(previous || {}), ...entry };
  if (index >= 0) rows[index] = next;
  else rows.unshift(next);
  writeAll(rows);
}

// Pushes what this device recorded into the reader's account, then clears it.
// The account's own row keeps the further reading of the two, so signing in can
// never send someone backwards in a book.
export async function syncLocalProgress(email) {
  const rows = readLocalProgress();
  if (rows.length === 0) return;
  const user = await base44.auth.me().catch(() => null);
  if (!user) return;
  // Only the rows that really reached the account are cleared; anything that
  // failed stays on the device and is tried again next time.
  const remaining = [];
  for (const row of rows) {
    try {
      const existing = await base44.entities.ReadingProgress.filter({ bookId: row.book_id });
      const mine = Array.isArray(existing) && existing.length ? existing[0] : null;
      const lastPage = Math.max(Number(row.last_page) || 1, 1);
      const percent = Math.min(100, Math.max(0, Number(row.percent) || 0));
      const shared = {
        user_email: email || user.email || null,
        book_id: row.book_id,
        book_slug: row.book_slug || null,
        last_page: lastPage,
        total_pages: Number(row.total_pages) || 0,
        percent,
        last_read_at: row.last_read_at || new Date().toISOString(),
      };
      if (mine) {
        await base44.entities.ReadingProgress.update(mine.id, {
          ...shared,
          currentPage: Math.max(mine.currentPage || 0, lastPage),
          highestPage: Math.max(mine.highestPage || 0, lastPage),
          completionPct: Math.max(mine.completionPct || 0, percent),
        });
      } else {
        await base44.entities.ReadingProgress.create({
          ...shared,
          userId: user.id,
          currentPage: lastPage,
          highestPage: lastPage,
          completionPct: percent,
          startedAt: shared.last_read_at,
          lastReadAt: shared.last_read_at,
        });
      }
    } catch {
      // One book that cannot be synced must not stop the others.
      remaining.push(row);
    }
  }
  writeAll(remaining);
}