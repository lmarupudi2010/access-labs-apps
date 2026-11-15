import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Reads the author name that is PRINTED ON a book's cover artwork, for the
// admin "Covers to replace" list. Admin only, and narrowly scoped: a bounded
// batch of cover images in, one read name per book out. It never writes
// anything — the caller decides what to store.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const raw = Array.isArray(body && body.images) ? body.images : [];
    const images = raw
      .map((img) => ({
        bookId: String((img && img.bookId) || '').trim(),
        url: String((img && img.url) || '').trim(),
      }))
      .filter((img) => img.bookId && /^https:\/\//.test(img.url))
      .slice(0, 20);
    if (!images.length) return Response.json({ error: 'images is required' }, { status: 400 });

    const prompt = [
      `These are ${images.length} book cover images, in order (1 to ${images.length}).`,
      'For each image, read the author name that is printed on the cover artwork itself — usually small text near the bottom of the cover.',
      'Report exactly what that image says. If a cover prints no author name at all, return an empty string for that cover.',
      'Never guess a name, and never reuse a name from this message: report only what you can actually read in each image.',
    ].join(' ');

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      file_urls: images.map((img) => img.url),
      response_json_schema: {
        type: 'object',
        properties: {
          covers: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                index: { type: 'number', description: 'The 1-based position of the cover in the list' },
                printedName: { type: 'string', description: 'The author name printed on that cover, or an empty string' },
              },
              required: ['index', 'printedName'],
            },
          },
        },
        required: ['covers'],
      },
    });

    const covers = Array.isArray(result && result.covers) ? result.covers : [];
    const names = images.map((img, i) => {
      const hit = covers.find((c) => Number(c && c.index) === i + 1) || covers[i] || {};
      return { bookId: img.bookId, printedName: String((hit && hit.printedName) || '').trim() };
    });

    console.log('auditCoverNames read', names.length, 'covers');
    return Response.json({ names });
  } catch (error) {
    console.error('auditCoverNames failed', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}