import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { buildPack, curriculumTags, gradeBandFor, pickStandards, skillKey } from '../../shared/printableCurriculum.ts';

// The curriculum layer for printables.
//   action: "pack"    one sheet's grade band, standards and three versions.
//   action: "tags"    the grade band and standards of every published sheet, so
//                     the shelves can filter without reading each record's tags.
//   action: "tagAll"  (admin) writes grade_band and standard_ids onto every
//                     printable, so the tags are stored on the record too.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'pack');

    if (action === 'tagAll') {
      const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
      if (!user || user.role !== 'admin') {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }

      const standards = await base44.asServiceRole.entities.Standard.list();
      let cursor;
      let tagged = 0;
      let batches = 0;
      let ready = 0;
      do {
        const page = await base44.asServiceRole.entities.Printable.filter(
          {},
          { limit: 100, ...(cursor ? { cursor } : {}) }
        );
        const rows = Array.isArray(page) ? page : page?.items || [];
        const updates = rows.map((row) => {
          const tags = curriculumTags(row, standards);
          if (tags.curriculum_ready) ready += 1;
          return { id: row.id, ...tags };
        });
        if (updates.length) {
          await base44.asServiceRole.entities.Printable.bulkUpdate(updates);
          tagged += updates.length;
          batches += 1;
        }
        cursor = !Array.isArray(page) && page?.has_more ? page.next_cursor : null;
      } while (cursor);

      return Response.json({ tagged, ready, batches });
    }

    const printableId = String(body.printableId || '').trim();
    if (action === 'tags') {
      const standards = await base44.asServiceRole.entities.Standard.list();
      const tags = {};
      let cursor;
      do {
        const page = await base44.asServiceRole.entities.Printable.filter(
          { isPublished: true },
          { limit: 200, ...(cursor ? { cursor } : {}) }
        );
        const rows = Array.isArray(page) ? page : page?.items || [];
        rows.forEach((row) => {
          const gradeBand = gradeBandFor(row);
          const matched = pickStandards(row, standards, gradeBand);
          tags[row.id] = {
            gradeBand,
            skill: skillKey(row),
            standardIds: matched.map((standard) => standard.id),
          };
        });
        cursor = !Array.isArray(page) && page?.has_more ? page.next_cursor : null;
      } while (cursor);
      return Response.json({ tags });
    }

    if (!printableId) {
      return Response.json({ error: 'printableId is required' }, { status: 400 });
    }
    const printable = await base44.asServiceRole.entities.Printable
      .get(printableId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!printable || printable.isPublished === false) {
      return Response.json({ error: 'Not found' }, { status: 404 });
    }

    const standards = await base44.asServiceRole.entities.Standard.list();
    return Response.json(buildPack(printable, standards));
  } catch (error) {
    console.error('printableCurriculum failed', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}