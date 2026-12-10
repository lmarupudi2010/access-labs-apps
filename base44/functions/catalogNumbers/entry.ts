import { createClientFromRequest } from "npm:@base44/sdk@0.8.63";
import { internalError } from "../../shared/internalError.ts";
import { isPlatformAuthorized } from "../../shared/functionAuth.ts";
import { CATALOG_STRANDS, planAssignments, prefixOf, strandFor, strandForPrefix } from "../../shared/catalogNumbers.ts";

// Catalogue numbering for Book and DigitalProduct.
//
//   { action: "migrate" }      fills every number that is missing and reports
//                              how many records now carry each prefix. Safe to
//                              re-run: a record that already has a number is
//                              never touched, so running it again picks up where
//                              the platform's write limit stopped it.
//   { action: "assign", entity, id }
//                              numbers one record that has none, and returns its
//                              number (empty when its category has no prefix).
//
// Admin only: numbers are permanent catalogue data.

const ENTITIES = ["Book", "DigitalProduct"];
const PAGE_SIZE = 500;
// Writes go six at a time, the widest the platform allows in one worker.
const WRITE_BATCH = 6;

// Only the fields the rule reads, so a record whose other columns are stored
// loosely still loads.
const FIELDS = ["id", "title", "slug", "category", "sortOrder", "sort_order", "catalogNumber", "catalogCategory"];

async function readAll(entity: any): Promise<any[]> {
  const rows: any[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 8; page += 1) {
    const result = await entity.filter({}, cursor ? { limit: PAGE_SIZE, cursor, fields: FIELDS } : { limit: PAGE_SIZE, fields: FIELDS });
    const items = Array.isArray(result) ? result : result?.items || [];
    rows.push(...items);
    const next = Array.isArray(result) ? null : result?.next_cursor || null;
    const more = Array.isArray(result) ? items.length === PAGE_SIZE : !!result?.has_more;
    if (!more || !next) break;
    cursor = next;
  }
  return rows;
}

// updateMany writes the two fields without re-validating the whole record, so a
// record whose other columns are stored loosely can still be numbered. The
// platform caps how many writes one caller may make per minute, so a run stops
// cleanly when it reaches that cap and the next run carries on.
async function writeUpdates(Entity: any, updates: any[], state: { stopped: boolean }): Promise<number> {
  let written = 0;
  for (let index = 0; index < updates.length; index += WRITE_BATCH) {
    if (state.stopped) break;
    const batch = updates.slice(index, index + WRITE_BATCH);
    const results = await Promise.allSettled(
      batch.map((update) =>
        Entity.updateMany(
          { id: update.id },
          { $set: { catalogNumber: update.catalogNumber, catalogCategory: update.catalogCategory } }
        )
      )
    );
    results.forEach((result, position) => {
      if (result.status === "fulfilled") {
        written += 1;
        return;
      }
      const message = String(result.reason?.message || "");
      if (message.includes("Rate limit")) {
        state.stopped = true;
        return;
      }
      console.error(`[catalogNumbers] could not number ${batch[position].id}: ${message}`);
    });
  }
  return written;
}

// What each prefix actually holds now, read back after the writes.
function tally(records: any[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const record of records) {
    const prefix = prefixOf(record?.catalogNumber || "");
    if (!prefix) continue;
    totals[prefix] = (totals[prefix] || 0) + 1;
  }
  return totals;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await isPlatformAuthorized(req, base44))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "migrate");

    if (action === "assign") {
      const entityName = String(body?.entity || "");
      const id = String(body?.id || "");
      if (!ENTITIES.includes(entityName)) {
        return Response.json({ error: "entity must be Book or DigitalProduct" }, { status: 400 });
      }
      if (!id) return Response.json({ error: "id is required" }, { status: 400 });

      const Entity = base44.asServiceRole.entities[entityName];
      const record = await Entity.get(id).catch((error: any) => (error?.status === 404 ? null : Promise.reject(error)));
      if (!record) return Response.json({ error: "Not found" }, { status: 404 });

      const existing = String(record.catalogNumber || "").trim();
      if (existing) {
        // A number that is already permanent can still be missing its label.
        // The label follows the number's own prefix, so it is filled here
        // without touching the number.
        const label = String(record.catalogCategory || "").trim();
        const strand = strandForPrefix(prefixOf(existing));
        if (!label && strand) {
          await Entity.updateMany({ id }, { $set: { catalogCategory: strand } });
          return Response.json({ catalogNumber: existing, catalogCategory: strand });
        }
        return Response.json({ catalogNumber: existing, catalogCategory: record.catalogCategory || null });
      }
      if (!strandFor(entityName, record)) {
        return Response.json({ catalogNumber: null, catalogCategory: null });
      }

      const plan = planAssignments(entityName, await readAll(Entity));
      const mine = plan.updates.find((update) => update.id === id);
      if (!mine) return Response.json({ catalogNumber: null, catalogCategory: null });

      await writeUpdates(Entity, [mine], { stopped: false });
      return Response.json({ catalogNumber: mine.catalogNumber, catalogCategory: mine.catalogCategory });
    }

    const state = { stopped: false };
    const plans: any[] = [];
    let remaining = 0;
    let skippedArchived = 0;
    let unclassified = 0;

    for (const entityName of ENTITIES) {
      const Entity = base44.asServiceRole.entities[entityName];
      const plan = planAssignments(entityName, await readAll(Entity));
      skippedArchived += plan.skippedArchived;
      unclassified += plan.unclassified;
      remaining += plan.updates.length;
      plans.push({ entityName, Entity, plan });
    }

    let written = 0;
    for (const { entityName, Entity, plan } of plans) {
      const wrote = await writeUpdates(Entity, plan.updates, state);
      written += wrote;
      console.log(`[catalogNumbers] ${entityName}: ${wrote} of ${plan.updates.length} number(s) written`);
    }

    // Read the records back, so the counts are what the catalogue holds now
    // rather than what this one run planned to write.
    const totals: Record<string, number> = {};
    for (const entityName of ENTITIES) {
      const found = tally(await readAll(base44.asServiceRole.entities[entityName]));
      for (const [prefix, count] of Object.entries(found)) {
        totals[prefix] = (totals[prefix] || 0) + count;
      }
    }

    const counts = CATALOG_STRANDS.map(({ category, prefix }) => ({
      prefix,
      category,
      numbered: totals[prefix] || 0,
    }));

    const left = remaining - written;
    console.log(
      `[catalogNumbers] done: ${written} written this run, ${left} still to number, ${skippedArchived} archived duplicate(s) skipped, ${unclassified} record(s) with no catalogue category`
    );

    return Response.json({ ok: true, written, remaining: left, counts, skippedArchived, unclassified });
  } catch (error) {
    console.error("catalogNumbers failed", error);
    return internalError(error, "catalogNumbers");
  }
}