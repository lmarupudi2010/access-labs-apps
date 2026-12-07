// The last good answer from the two public catalogue lookups.
//
// getCatalogCounts and bookAuthors both page through every published book, so a
// slow or busy moment can make the whole read fail — and the pages that quote a
// total or the author credit are then left blank. Each successful answer is kept
// in CatalogSnapshot: a fresh one is served without touching the catalogue at
// all, and the last good one is served when the live read fails.

export const SNAPSHOT_FRESH_MS = 5 * 60 * 1000;

export type CatalogSnapshot = { payload: any; savedAt: string; ageMs: number };

export async function readCatalogSnapshot(base44: any, key: string): Promise<CatalogSnapshot | null> {
  try {
    const page = await base44.asServiceRole.entities.CatalogSnapshot.filter({ key }, { limit: 1 });
    const row = (page && page.items ? page.items[0] : Array.isArray(page) ? page[0] : null) as any;
    if (!row || !row.payload || typeof row.payload !== "object") return null;
    const savedAt = String(row.savedAt || row.updated_date || row.created_date || "");
    const savedMs = Date.parse(savedAt);
    return { payload: row.payload, savedAt, ageMs: Number.isFinite(savedMs) ? Date.now() - savedMs : Infinity };
  } catch (error) {
    console.error(`[catalog_snapshot] read failed ${key}:`, error);
    return null;
  }
}

export async function saveCatalogSnapshot(base44: any, key: string, payload: any): Promise<void> {
  try {
    const savedAt = new Date().toISOString();
    const page = await base44.asServiceRole.entities.CatalogSnapshot.filter({ key }, { limit: 1 });
    const row = (page && page.items ? page.items[0] : Array.isArray(page) ? page[0] : null) as any;
    if (row) await base44.asServiceRole.entities.CatalogSnapshot.update(row.id, { payload, savedAt });
    else await base44.asServiceRole.entities.CatalogSnapshot.create({ key, payload, savedAt });
  } catch (error) {
    // A snapshot that cannot be written never fails the request it came from.
    console.error(`[catalog_snapshot] save failed ${key}:`, error);
  }
}