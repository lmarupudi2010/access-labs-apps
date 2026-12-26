import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { isVerifiedTeacher } from '../../shared/teacherAccess.ts';

// One book's printable lesson plan, for a teacher on the Teacher plan: the
// approved standards it covers, objectives drawn from those standards, its
// vocabulary, its three end-of-story questions and an extension activity that
// points at a real printable. Nothing here is invented: every field comes from
// the book's own records.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const service = base44.asServiceRole.entities;
    // Verification is read from the admin-only TeacherVerification record, never
    // from the caller's own editable profile.
    if (!(await isVerifiedTeacher(base44, user))) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const bookId = String(body.bookId || '');
    if (!bookId) return Response.json({ error: 'bookId is required' }, { status: 400 });

    const book = await service.Book.get(bookId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!book || !book.isPublished) return Response.json({ error: 'Book not found' }, { status: 404 });

    const [links, questions, printables, safetySheets, standards] = await Promise.all([
      service.BookStandard.filter({ book_id: bookId, status: 'approved' }).catch(() => []),
      service.BookQuestion.filter({ book_id: bookId, status: 'approved' }, 'order', 10).catch(() => []),
      service.Printable.filter({ related_book: bookId, isPublished: true }, 'sortOrder', 5).catch(() => []),
      service.SafetyPrintable.filter({ status: 'published' }, 'title', 100).catch(() => []),
      service.Standard.list('-created_date', 200).catch(() => []),
    ]);

    const linkedIds = new Set((links || []).map((link) => link.standard_id));
    const linked = (standards || [])
      .filter((standard) => linkedIds.has(standard.id))
      .map((standard) => ({
        code: standard.code,
        grade: standard.grade,
        framework: standard.framework,
        description: standard.description,
      }));

    const sheetForBook = (safetySheets || []).find(
      (sheet) => Array.isArray(sheet.related_books) && sheet.related_books.includes(bookId)
    );
    const printable = (printables || [])[0];
    const extension = printable
      ? {
          title: printable.title,
          url: `/Catalog/Printables/${printable.id}`,
          kind: 'printable',
        }
      : sheetForBook
        ? { title: sheetForBook.title, url: `/safety-printables/${sheetForBook.slug || sheetForBook.id}`, kind: 'safety' }
        : null;

    const objectives = [];
    if (linked.length === 0) {
      objectives.push(`Read "${book.title}" together and talk about what happens in the story.`);
    }
    linked.slice(0, 3).forEach((standard) => {
      objectives.push(`Work towards ${standard.code}: ${standard.description}`);
    });

    return Response.json({
      ok: true,
      book: {
        id: book.id,
        title: book.title,
        author: book.author || '',
        slug: book.slug || book.id,
        ageRange: book.ageRange || '',
        readingLevel: book.readingLevel || '',
        reading_level: book.reading_level || null,
        themes: book.themes || '',
        theme_tags: book.theme_tags || [],
        summary: book.short_description || book.description || '',
        lesson_learned: book.lesson_learned || '',
      },
      standards: linked,
      objectives,
      vocabulary: book.vocabulary_words || [],
      questions: (questions || []).slice(0, 3).map((question) => ({
        text: question.question_text,
        type: question.question_type,
        options: question.options || [],
      })),
      discussionQuestions: book.discussionQuestions || [],
      extension,
    });
  } catch (error) {
    console.error('lessonPlan failed', error);
    return internalError(error, 'lessonPlan');
  }
}