import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

const PAYLOAD_URL =
  "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/fa9af65f4_app_storytext_payload.json";

// READ-ONLY REPORT. This function previously repopulated Book.storyText and
// Book.readAlongUrl from seed data, which re-exposed full story text to
// unauthenticated API callers. It now writes nothing — it only reports what
// the legacy payload contains, for auditing. No function may ever again
// populate Book.storyText or Book.readAlongUrl.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden — admin only' }, { status: 403 });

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

    const report = slice.map((entry) => ({
      id: entry.id,
      title: entry.title,
      storyTextLength: (entry.storyText || '').length,
      readAlongUrl: entry.readAlongUrl || null,
    }));

    return Response.json({
      readOnly: true,
      note: 'This function no longer writes Book.storyText or Book.readAlongUrl.',
      total,
      range: { from: start, to: end },
      processed: slice.length,
      report,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}