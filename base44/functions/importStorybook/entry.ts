import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkCallerRateLimit } from '../../shared/callerRateLimit.ts';

// Import a narrated storybook. The client has already extracted pages (text +
// illustration images uploaded to public storage) from the source PDF, with an
// AI OCR fallback for scanned pages. This function:
//   1. Creates the Storybook record (owner = caller; isCatalog only for admins).
//   2. Bulk-creates the StorybookPage records (ownerId/isCatalog denormalized).
//   3. Generates end-of-book activity content (vocabulary, discussion questions,
//      what we learn, parents' notes) with InvokeLLM and stores it as JSON.
//
// Narration is generated lazily on first read (generateStorybookNarration) and
// cached durably on the page record + NarrationCache entity.

const ALLOWED_VOICES = new Set(['river', 'honey', 'sunny', 'storm', 'spark']);
const DEFAULT_VOICE = 'honey';
const MAX_PAGES = 200;
const MAX_TEXT_CHARS = 60000;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Absolute per-identity quota, keyed on the authenticated user id: each
    // import runs a paid LLM call over up to 60k characters, so an import
    // budget per user per day caps both pages and characters ingested.
    if (!(await checkCallerRateLimit(base44, user.id, { prefix: 'storybook-import', windowMs: 24 * 60 * 60 * 1000, max: 10 }))) {
      return Response.json({ error: 'rate_limited' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({})) || {};
    const title = (body.title || '').toString().trim();
    if (!title) return Response.json({ error: 'title required' }, { status: 400 });

    const pages = Array.isArray(body.pages) ? body.pages : [];
    if (!pages.length) return Response.json({ error: 'pages required' }, { status: 400 });
    if (pages.length > MAX_PAGES) {
      return Response.json({ error: `too many pages (max ${MAX_PAGES})` }, { status: 400 });
    }

    const isCatalog = !!body.isCatalog;
    if (isCatalog && user.role !== 'admin') {
      return Response.json({ error: 'admin only for catalog imports' }, { status: 403 });
    }

    const ownerId = user.id;
    const voiceName = ALLOWED_VOICES.has(body.voiceName) ? body.voiceName : DEFAULT_VOICE;
    const coverImageUrl = (pages[0] && pages[0].illustrationUrl) || '';

    const book = await base44.asServiceRole.entities.Storybook.create({
      title,
      author: (body.author || '').toString(),
      ageRange: (body.ageRange || '').toString(),
      ownerId,
      isCatalog,
      coverImageUrl,
      pageCount: pages.length,
      voiceName,
      activityContent: '',
      sourcePdfUrl: (body.sourcePdfUrl || '').toString(),
      importStatus: 'ready',
    });

    const pagePayloads = pages.map((p) => ({
      storybookId: book.id,
      pageNumber: Number(p.pageNumber) || 0,
      pageText: (p.pageText || '').toString().slice(0, 5000),
      illustrationUrl: (p.illustrationUrl || '').toString(),
      narrationUrl: '',
      durationMs: 0,
      ownerId,
      isCatalog,
    }));
    await base44.asServiceRole.entities.StorybookPage.bulkCreate(pagePayloads);

    // Best-effort activity generation. Failure leaves activityContent empty —
    // the book is still readable; activities show a friendly empty state.
    let activityContent = '';
    try {
      const storyText = pages
        .map((p) => p.pageText || '')
        .join('\n\n')
        .slice(0, MAX_TEXT_CHARS);
      if (storyText.trim()) {
        const llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt:
            "You are creating gentle, age-appropriate end-of-book activities for a children's picture book. " +
            "Given the story text below, produce a short set of activities for a parent to do with their child after reading.\n\n" +
            "Return JSON with:\n" +
            "- vocabulary: 4 to 6 key words, each with a simple kid-friendly definition\n" +
            "- discussionQuestions: 4 to 5 open questions about the story\n" +
            "- whatWeLearn: 2 to 3 short themes or takeaways\n" +
            "- parentsNotes: one short encouraging note to the parent\n\n" +
            "Story text:\n" + storyText,
          response_json_schema: {
            type: 'object',
            properties: {
              vocabulary: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { word: { type: 'string' }, definition: { type: 'string' } },
                  required: ['word', 'definition'],
                },
              },
              discussionQuestions: { type: 'array', items: { type: 'string' } },
              whatWeLearn: { type: 'array', items: { type: 'string' } },
              parentsNotes: { type: 'string' },
            },
            required: ['vocabulary', 'discussionQuestions', 'whatWeLearn', 'parentsNotes'],
          },
        });
        activityContent = typeof llm === 'string' ? llm : JSON.stringify(llm);
      }
    } catch {}

    if (activityContent) {
      await base44.asServiceRole.entities.Storybook.update(book.id, { activityContent });
    }

    return Response.json({ id: book.id, hasActivities: !!activityContent });
  } catch (error) {
    return internalError(error, "importStorybook");
  }
}