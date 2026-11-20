import { createClientFromRequest } from "npm:@base44/sdk@0.8.63";
import { internalError } from "../../shared/internalError.ts";
import { isPlatformAuthorized } from "../../shared/functionAuth.ts";
import { planAssignments, strandFor } from "../../shared/catalogNumbers.ts";

// Catalogue numbering for Book and DigitalProduct.
//
//   { action: "migrate" }      fills every number that is missing and reports
//                              the count per strand. Safe to re-run: a record
//                              that already has a number is never touched.
//   { action: "fillMissing" }  the same fill, but it returns early when nothing
//                              is missing, so the admin list can top up numbers
//                              for records added by an import.
//   { action: "assign", entity, id }
//                              numbers one record that has none, and returns its
//                              number (empty when its category has no strand).
//
// Admin only: numbers are permanent catalogue data.

const ENTITIES = ["Book", "DigitalProduct"];
const PAGE_SIZE = 500;
const WRITE_CHUNK = 400;

// Only the fields the rule reads, so a record whose other columns are stored
// loosely still loads.
const FIELDS = ["id", "title", "slug", "category", "sortOrder", "sort_order", "catalog_number", "catalog_category"];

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

async function countMissing(base44: any): Promise<number> {
  let total = 0;
  for (const name of ENTITIES) {
    const missing = await base44.asServiceRole.entities[name].count({ catalog_number: { $exists: false } });
    const blank = await base44.asServiceRole.entities[name].count({ catalog_number: "" });
    total += (Number(missing) || 0) + (Number(blank) || 0);
  }
  return total;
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

      const existing = String(record.catalog_number || "").trim();
      if (existing) {
        return Response.json({ catalog_number: existing, catalog_category: record.catalog_category || null });
      }
      if (!strandFor(entityName, record)) {
        return Response.json({ catalog_number: null, catalog_category: null });
      }

      const plan = planAssignments(entityName, await readAll(Entity));
      const mine = plan.updates.find((update) => update.id === id);
      if (!mine) return Response.json({ catalog_number: null, catalog_category: null });

      await Entity.update(id, {
        catalog_number: mine.catalog_number,
        catalog_category: mine.catalog_category,
      });
      return Response.json({
        catalog_number: mine.catalog_number,
        catalog_category: mine.catalog_category,
      });
    }

    if (action === "fillMissing") {
      const missing = await countMissing(base44);
      if (missing === 0) {
        return Response.json({ ok: true, assigned: 0, counts: [] });
      }
    }

    const counts: any[] = [];
    let assigned = 0;
    let skippedArchived = 0;
    let unclassified = 0;

    for (const entityName of ENTITIES) {
      const Entity = base44.asServiceRole.entities[entityName];
      const records = await readAll(Entity);
      const plan = planAssignments(entityName, records);
      skippedArchived += plan.skippedArchived;
      unclassified += plan.unclassified;
      assigned += plan.updates.length;

      for (let index = 0; index < plan.updates.length; index += WRITE_CHUNK) {
        await Entity.bulkUpdate(plan.updates.slice(index, index + WRITE_CHUNK));
      }

      for (const row of plan.counts) {
        if (row.numbered === 0 && row.assigned === 0) continue;
        counts.push({ entity: entityName, ...row });
        console.log(`[catalogNumbers] ${entityName} ${row.category} (${row.prefix}): ${row.numbered} numbered, ${row.assigned} assigned now`);
      }
    }

    console.log(
      `[catalogNumbers] done: ${assigned} number(s) written, ${skippedArchived} archived duplicate(s) skipped, ${unclassified} record(s) with no catalogue strand`
    );

    return Response.json({ ok: true, assigned, counts, skippedArchived, unclassified });
  } catch (error) {
    console.error("catalogNumbers failed", error);
    return internalError(error, "catalogNumbers");
  }
}