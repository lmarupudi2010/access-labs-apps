import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkCallerRateLimit } from '../../shared/callerRateLimit.ts';

// AI-driven children's book recommendations.
// Receives the parent's selected filter values (themes, age groups, reading
// levels) and a lightweight list of candidate books from the catalog, then asks
// the LLM to pick up to 3 best-fit books with a warm, parent-facing reason for
// each. Returns { intro, recommendations: [{ bookId, reason }] }.

const MAX_BOOKS = 30;
const MAX_DESC = 220;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Absolute per-identity quota, keyed on the authenticated user id, so the
    // paid LLM call behind the advisor cannot be scripted in a loop.
    if (!(await checkCallerRateLimit(base44, user.id, { prefix: 'recommend', windowMs: 5 * 60 * 1000, max: 30 }))) {
      return Response.json({ error: 'rate_limited' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const books = Array.isArray(body.books) ? body.books : [];
    const themes = Array.isArray(body.themes) ? body.themes : [];
    const ageRange = Array.isArray(body.ageRange) ? body.ageRange : [];
    const readingLevel = Array.isArray(body.readingLevel) ? body.readingLevel : [];

    if (books.length === 0) {
      return Response.json({ error: 'books required' }, { status: 400 });
    }

    const trimmed = books.slice(0, MAX_BOOKS).map((b) => ({
      id: String(b.id || ''),
      title: String(b.title || 'Untitled'),
      description: String(b.description || '').slice(0, MAX_DESC),
      themes: String(b.themes || ''),
      ageRange: String(b.ageRange || ''),
      readingLevel: String(b.readingLevel || ''),
    }));

    const filterParts = [];
    if (themes.length) filterParts.push(`Themes: ${themes.join(', ')}`);
    if (ageRange.length) filterParts.push(`Age groups: ${ageRange.join(', ')}`);
    if (readingLevel.length) filterParts.push(`Reading levels: ${readingLevel.join(', ')}`);
    const filterDesc = filterParts.length ? filterParts.join('; ') : 'no specific filters';

    const bookList = trimmed
      .map(
        (b, i) =>
          `${i + 1}. id=${b.id} | "${b.title}" | Themes: ${b.themes || 'n/a'} | Ages: ${b.ageRange || 'n/a'} | Level: ${b.readingLevel || 'n/a'} | ${b.description}`
      )
      .join('\n');

    const prompt = `You are a warm, knowledgeable children's book curator helping a parent find books for their family.

The parent selected these filters:
${filterDesc}

Here are ${trimmed.length} available children's books:
${bookList}

Pick up to 3 books from the list above that best match the parent's selections. For each pick, write a short (1-2 sentence) parent-facing reason explaining why this book is a great fit for a family with those interests. Speak directly to the parent in a warm, encouraging tone.

Return ONLY books that appear in the list above, using their exact id values. If fewer than 3 are good matches, return fewer.`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          intro: {
            type: 'string',
            description: 'One short sentence addressing the parent, e.g. "Based on your interest in kindness, here are picks your child will love."',
          },
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                bookId: { type: 'string' },
                reason: { type: 'string' },
              },
              required: ['bookId', 'reason'],
            },
          },
        },
        required: ['intro', 'recommendations'],
      },
    });

    const validIds = new Set(trimmed.map((b) => b.id));
    const recommendations = (result.recommendations || [])
      .filter((r) => r && r.bookId && validIds.has(String(r.bookId)))
      .slice(0, 3)
      .map((r) => ({ bookId: String(r.bookId), reason: String(r.reason || '') }));

    return Response.json({
      intro: String(result.intro || ''),
      recommendations,
    });
  } catch (error) {
    return internalError(error, "recommendBooks");
  }
}