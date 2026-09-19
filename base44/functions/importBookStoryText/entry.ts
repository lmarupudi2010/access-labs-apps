import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

const PAYLOAD_URL =
  "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/fa9af65f4_app_storytext_payload.json";

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden — admin only' }, { status: 403 });

    // Accept `from` / `to` (record index range) from query string or JSON body.
    const url = new URL(req.url);
    let from = url.searchParams.has('from') ? parseInt(url.searchParams.get('from'), 10) : null;
    let to = url.searchParams.has('to') ? parseInt(url.searchParams.get('to'), 10) : null;
    if (from === null || to === null) {
      const body = await req.json().catch(() => ({}));
      if (from === null && body.from !== undefined) from = parseInt(body.from, 10);
      if (to === null && body.to !== undefined) to = parseInt(body.to, 10);
    }

    const resp = await fetch(PAYLOAD_URL);
    if (!resp.ok) return Response.json({ error: 'Failed to fetch payload: ' + resp.status }, { status: 502 });
    const entries = await resp.json();
    if (!Array.isArray(entries)) return Response.json({ error: 'Payload is not an array' }, { status: 500 });

    const total = entries.length;
    const start = (from !== null && !isNaN(from)) ? from : 0;
    const end = (to !== null && !isNaN(to)) ? to : total;
    const slice = entries.slice(start, end);

    const results = [];
    let updated = 0, failed = 0, skipped = 0;
    for (const entry of slice) {
      if (!entry.id || entry.storyText === undefined) { skipped++; continue; }
      try {
        const update = { storyText: entry.storyText };
        if (entry.readAlongUrl !== undefined) update.readAlongUrl = entry.readAlongUrl;
        await base44.asServiceRole.entities.Book.update(entry.id, update);
        updated++;
        results.push({
          id: entry.id,
          title: entry.title,
          storyTextLength: (entry.storyText || '').length,
          readAlongUrl: entry.readAlongUrl || null,
        });
      } catch (e) {
        const msg = e.message || '';
        if (msg.includes('maximum allowed size')) {
          // Fallback: storyText too large for an entity field — upload it as a
          // public file and store the returned URL in storyText instead.
          const file = new File([entry.storyText], `${entry.id}_story.html`, { type: 'text/html' });
          const up = await base44.asServiceRole.integrations.Core.UploadPublicFile({ file });
          const update = { storyText: up.file_url };
          if (entry.readAlongUrl !== undefined) update.readAlongUrl = entry.readAlongUrl;
          await base44.asServiceRole.entities.Book.update(entry.id, update);
          updated++;
          results.push({
            id: entry.id,
            title: entry.title,
            storyTextLength: (entry.storyText || '').length,
            storyTextStoredAsUrl: up.file_url,
            readAlongUrl: entry.readAlongUrl || null,
          });
        } else {
          failed++;
          results.push({ id: entry.id, title: entry.title, error: msg });
        }
      }
    }

    return Response.json({
      total,
      range: { from: start, to: end },
      processed: slice.length,
      updated,
      failed,
      skipped,
      results,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}