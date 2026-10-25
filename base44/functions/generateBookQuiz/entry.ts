import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { checkCallerRateLimit } from '../../shared/callerRateLimit.ts';

// Generates 3-5 multiple-choice comprehension questions from a book's story
// text using InvokeLLM. Requires a signed-in caller (AI generation is a paid
// integration, so anonymous callers must not be able to script it) and is
// entitlement-gated: the caller must have access to the book. Returns
// structured JSON (questions array) ready for the reader quiz UI.

const MAX_PAGES = 200;
const MAX_TEXT_CHARS = 12000;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // Absolute per-identity quota, keyed on the authenticated user id (never a
    // client-supplied header) so anonymous callers cannot drain LLM credits.
    if (!(await checkCallerRateLimit(base44, user.id, { prefix: 'quiz', windowMs: 5 * 60 * 1000, max: 20 }))) {
      return Response.json({ error: 'rate_limited' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;

    if (!bookId) {
      return Response.json({ error: 'bookId required' }, { status: 400 });
    }

    // Entitlement gate
    const access = await checkBookAccess(base44, user, bookId);
    if (!access.hasAccess) {
      return Response.json({ hasAccess: false, reason: 'no_entitlement' }, { status: 403 });
    }

    // Load story text from BookPage records (service role bypasses RLS)
    const pages = await base44.asServiceRole.entities.BookPage.filter(
      { bookId },
      'pageNumber',
      MAX_PAGES
    );
    let storyText = (pages || [])
      .filter(Boolean)
      .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
      .map((p) => {
        // Strip HTML tags from pageText for the prompt
        const text = (p.pageText || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        return text;
      })
      .filter(Boolean)
      .join(' ')
      .slice(0, MAX_TEXT_CHARS);

    // Fallback: use Book.storyText if no BookPage records exist
    if (!storyText.trim()) {
      try {
        const bookData = await base44.asServiceRole.entities.Book.get(bookId);
        if (bookData && bookData.storyText) {
          storyText = String(bookData.storyText).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT_CHARS);
        }
      } catch {}
    }

    if (!storyText.trim()) {
      return Response.json({ error: 'No story text available for this book' }, { status: 404 });
    }

    const book = access.book || {};
    const ageRange = book.ageRange || '3-8';

    const prompt = `You are a children's book reading-comprehension quiz generator.
Read the story below and create 3 to 5 multiple-choice questions that test a child's
understanding of the story — focusing on main events, character feelings, cause-and-effect,
and the story's message. NOT trivial details.

Rules:
- Each question has exactly 3 answer options.
- Only one option is correct.
- Language must be simple and encouraging, suitable for ages ${ageRange}.
- Keep questions and options short (under 100 characters each).

Return the questions as a JSON object matching the provided schema.

Story text:
"""
${storyText}
"""`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string' },
                options: {
                  type: 'array',
                  items: { type: 'string' },
                  minItems: 3,
                  maxItems: 3,
                },
                correctIndex: { type: 'number' },
              },
              required: ['question', 'options', 'correctIndex'],
            },
            minItems: 3,
            maxItems: 5,
          },
        },
        required: ['questions'],
      },
    });

    // InvokeLLM with response_json_schema returns a dict
    const questions = (result && result.questions) || [];

    return Response.json({ questions, bookId });
  } catch (error) {
    return internalError(error, "generateBookQuiz");
  }
}