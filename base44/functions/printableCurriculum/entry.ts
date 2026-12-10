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

    // A guide with no age of its own takes the age of the book it belongs to,
    // so one lookup per batch covers the whole page.
    const loadBooks = async (ids) => {
      const unique = [...new Set((ids || []).filter(Boolean))];
      if (!unique.length) return new Map();
      const page = await base44.asServiceRole.entities.Book.filter(
        { id: { $in: unique } },
        { limit: unique.length }
      );
      const rows = Array.isArray(page) ? page : page?.items || [];
      return new Map(rows.map((book) => [book.id, book]));
    };

    if (action === 'tagAll') {
      const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
      if (!user || user.role !== 'admin') {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }

      const standards = await base44.asServiceRole.entities.Standard.list();
      let cursor;
      let tagged = 0;
      let ready = 0;
      let batches = 0;
      do {
        const page = await base44.asServiceRole.entities.Printable.filter(
          {},
          { limit: 100, ...(cursor ? { cursor } : {}) }
        );
        const rows = Array.isArray(page) ? page : page?.items || [];
        const books = await loadBooks(rows.map((row) => row.related_book));
        const updates = rows.map((row) => {
          const tags = curriculumTags(row, standards, books.get(row.related_book));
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
        const books = await loadBooks(rows.map((row) => row.related_book));
        rows.forEach((row) => {
          const gradeBand = gradeBandFor(row, books.get(row.related_book));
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

    const printableId = String(body.printableId || '').trim();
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
    const book = printable.related_book
      ? (await loadBooks([printable.related_book])).get(printable.related_book)
      : null;
    return Response.json(buildPack(printable, standards, book));
  } catch (error) {
    console.error('printableCurriculum failed', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}