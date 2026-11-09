import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';

// Suggests which standards a book genuinely meets, from that book's own text,
// themes and end-of-story questions. Every suggestion is written as a
// "suggested" link and waits for an admin: nothing here is ever shown to a
// teacher or used in a report until it has been approved.
//
//   suggest — body: { bookId } → writes suggested BookStandard rows, up to 5
const MAX_LINKS = 5;
const TEXT_LIMIT = 3000;

function gradeFromAge(age) {
  const value = Number(age);
  if (!Number.isFinite(value)) return null;
  return Math.min(5, Math.max(0, Math.round(value - 5)));
}

function gradeKey(grade) {
  return grade === 0 ? 'K' : String(grade);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'suggest');
    const bookId = String(body.bookId || '');
    if (!bookId) return Response.json({ error: 'bookId is required' }, { status: 400 });

    const service = base44.asServiceRole.entities;
    const book = await service.Book.get(bookId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });

    const [pages, questions, standards, existing] = await Promise.all([
      service.BookPage.filter({ bookId }, 'pageNumber', 60).catch(() => []),
      service.BookQuestion.filter({ book_id: bookId }, 'order', 10).catch(() => []),
      service.Standard.list('-created_date', 200).catch(() => []),
      service.BookStandard.filter({ book_id: bookId }).catch(() => []),
    ]);

    if (action === 'list') {
      return Response.json({
        ok: true,
        links: existing || [],
        standards: standards || [],
        suggestions: (existing || []).filter((row) => row.status !== 'approved'),
      });
    }

    if (action !== 'suggest') return Response.json({ error: 'Unknown action' }, { status: 400 });

    if (!standards || standards.length === 0) {
      return Response.json({ error: 'No standards are loaded yet' }, { status: 400 });
    }

    const existingIds = new Set((existing || []).map((row) => row.standard_id));
    const grade = gradeFromAge(book.age_min);
    // A book is usually taught a grade either side of its age band, so those are
    // the Common Core anchors worth offering; the CASEL competencies always are.
    const candidates = standards.filter((standard) => {
      if (standard.framework !== 'ccss-ela') return true;
      if (grade === null) return true;
      const match = /^RL\.(K|\d)\./.exec(String(standard.code || ''));
      if (!match) return true;
      const bookGrade = match[1] === 'K' ? 0 : Number(match[1]);
      return Math.abs(bookGrade - grade) <= 1;
    });

    const pageText = (pages || [])
      .map((page) => String(page.pageText || ''))
      .join(' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, TEXT_LIMIT);

    const questionText = (questions || [])
      .map((q) => `- ${q.question_text} (${q.question_type})`)
      .join('\n')
      .slice(0, 1200);

    const list = candidates
      .map((standard) => `${standard.code} [${standard.grade}] ${standard.description}`)
      .join('\n');

    const prompt = [
      'You are helping a children\'s book publisher tag stories with the teaching standards they genuinely meet.',
      'Only choose a standard when this book really gives a teacher the material to teach it. Never pad the list.',
      `Book: ${book.title}`,
      book.ageRange ? `Age range: ${book.ageRange}` : '',
      book.themes ? `Themes: ${book.themes}` : '',
      Array.isArray(book.theme_tags) && book.theme_tags.length ? `Theme tags: ${book.theme_tags.join(', ')}` : '',
      book.short_description ? `About: ${book.short_description}` : '',
      pageText ? `Story text (excerpt): ${pageText}` : '',
      questionText ? `End-of-story questions:\n${questionText}` : '',
      '',
      'Available standards (code, grade, description):',
      list,
      '',
      `Choose at most ${MAX_LINKS} standards. For each, give the exact code and one sentence saying what in this book supports it.`,
    ]
      .filter(Boolean)
      .join('\n');

    const reply = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          links: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                reason: { type: 'string' },
              },
              required: ['code', 'reason'],
            },
          },
        },
        required: ['links'],
      },
    });

    const parsed = typeof reply === 'string' ? JSON.parse(reply) : reply || {};
    const byCode = new Map(standards.map((standard) => [String(standard.code).toLowerCase(), standard]));
    const chosen = [];
    for (const entry of parsed.links || []) {
      const standard = byCode.get(String(entry?.code || '').toLowerCase());
      if (!standard || existingIds.has(standard.id)) continue;
      if (chosen.some((row) => row.standard_id === standard.id)) continue;
      chosen.push({
        book_id: bookId,
        standard_id: standard.id,
        status: 'suggested',
        reason: String(entry.reason || '').slice(0, 300),
      });
      if (chosen.length >= MAX_LINKS) break;
    }

    if (chosen.length === 0) {
      return Response.json({ ok: true, created: [], message: 'No new standards suggested for this book.' });
    }

    const created = await service.BookStandard.bulkCreate(chosen);
    return Response.json({ ok: true, created });
  } catch (error) {
    console.error('bookStandards failed', error);
    return internalError(error, 'bookStandards');
  }
}