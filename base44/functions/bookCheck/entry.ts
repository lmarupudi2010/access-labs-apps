import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { checkIpRateLimit } from '../../shared/ipRateLimit.ts';
import { checkBookAccess } from '../../shared/entitlements.ts';

// The end-of-story check. Approved BookQuestion records are only ever handed to
// a child through this function: the entity itself is admin-read, so a draft can
// never reach the reader, and the best answer never leaves the server until the
// child has answered. Answers are scored here, and the finished check is stored
// as one QuizResult tied to the child profile.

const MAX_QUESTIONS = 3;

const asRows = (result) => (Array.isArray(result) ? result : result?.items || []);

function shape(question) {
  return {
    id: question.id,
    order: Number(question.order) || 0,
    question_text: question.question_text || '',
    question_type: question.question_type || 'recall',
    options: Array.isArray(question.options) ? question.options : [],
    audio_url: question.audio_url || null,
  };
}

async function loadApproved(base44, bookId) {
  const rows = asRows(
    await base44.asServiceRole.entities.BookQuestion.filter(
      { book_id: bookId, status: 'approved' },
      'order',
      20
    )
  );
  return rows
    .filter((row) => Array.isArray(row.options) && row.options.length >= 2 && row.question_text)
    .sort((a, b) => Number(a.order) - Number(b.order))
    .slice(0, MAX_QUESTIONS);
}

// The check belongs to a story, so it opens only to a reader who can open that
// story: a free book, a purchase, a live free-week pass, or an admin.
async function bookIsOpen(base44, user, bookId, passToken) {
  const id = String(bookId || '');
  if (!id) return false;
  const access = await checkBookAccess(base44, user, id, {
    guestPassToken: String(passToken || ''),
  }).catch(() => null);
  return !!access && !!access.hasAccess;
}

async function ownedProfileId(base44, user, profileId) {
  const id = String(profileId || '');
  if (!id) return null;
  const profile = await base44.asServiceRole.entities.ReaderProfile.get(id).catch(() => null);
  if (!profile || profile.parentUserId !== user.id) return null;
  return id;
}

// A classroom student may be credited for a check only while their class is
// still active; anything else is ignored rather than trusted.
async function activeClassroomStudentId(base44, classroomStudentId) {
  const id = String(classroomStudentId || '');
  if (!id) return null;
  const student = await base44.asServiceRole.entities.ClassroomStudent.get(id).catch(() => null);
  if (!student) return null;
  const classroom = await base44.asServiceRole.entities.Classroom.get(student.classroomId).catch(() => null);
  if (!classroom || classroom.isActive === false) return null;
  return id;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = body.action;

    // Nobody is signed in on a public page, so the caller is read but never
    // required here; it only decides whether a purchase opens the story.
    const user = await base44.auth
      .me()
      .catch((error) => (error.status === 401 ? null : Promise.reject(error)));

    // The answers are scored on this function, so the guessing has to be slow.
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: 'book_check',
      windowMs: 60 * 60 * 1000,
      max: 400,
    });
    if (!allowed) {
      return Response.json({ error: 'That is a lot of tries just now. Please wait a moment.' }, { status: 429 });
    }

    if (action === 'questions') {
      const bookId = String(body.bookId || '');
      if (!bookId) return Response.json({ error: 'bookId is required' }, { status: 400 });
      if (!(await bookIsOpen(base44, user, bookId, body.passToken))) {
        return Response.json({ error: 'That story is not open yet.' }, { status: 403 });
      }
      const questions = await loadApproved(base44, bookId);
      return Response.json({ questions: questions.map(shape) });
    }

    if (action === 'answer') {
      const questionId = String(body.questionId || '');
      const selected = Number(body.selected);
      if (!questionId) return Response.json({ error: 'questionId is required' }, { status: 400 });
      const question = await base44.asServiceRole.entities.BookQuestion.get(questionId).catch((error) =>
        error.status === 404 ? null : Promise.reject(error)
      );
      if (!question || question.status !== 'approved') {
        return Response.json({ error: 'Question not found' }, { status: 404 });
      }
      // The best answer is only revealed for a story this reader can open.
      if (!(await bookIsOpen(base44, user, question.book_id, body.passToken))) {
        return Response.json({ error: 'That story is not open yet.' }, { status: 403 });
      }
      const options = Array.isArray(question.options) ? question.options : [];
      if (!Number.isInteger(selected) || selected < 0 || selected >= options.length) {
        return Response.json({ error: 'That answer is not one of the choices' }, { status: 400 });
      }
      return Response.json({
        correct: selected === Number(question.correct_option),
        explanation: question.explanation || '',
      });
    }

    if (action === 'submit') {
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

      const bookId = String(body.bookId || '');
      if (!bookId) return Response.json({ error: 'bookId is required' }, { status: 400 });

      if (!(await bookIsOpen(base44, user, bookId, body.passToken))) {
        return Response.json({ error: 'That story is not open yet.' }, { status: 403 });
      }

      const questions = await loadApproved(base44, bookId);
      if (questions.length === 0) {
        return Response.json({ error: 'No approved questions for this book' }, { status: 400 });
      }

      const byId = new Map(questions.map((question) => [question.id, question]));
      const supplied = Array.isArray(body.answers) ? body.answers : [];
      const answers = [];
      supplied.forEach((entry) => {
        const question = byId.get(String(entry?.questionId || ''));
        if (!question) return;
        const selected = Number.isInteger(Number(entry?.selected)) ? Number(entry.selected) : -1;
        answers.push({
          questionId: question.id,
          type: question.question_type || 'recall',
          selected,
          correct: selected === Number(question.correct_option),
        });
      });
      if (answers.length === 0) {
        return Response.json({ error: 'No answers to save' }, { status: 400 });
      }

      const score = answers.filter((answer) => answer.correct).length;
      const profileId = await ownedProfileId(base44, user, body.profileId);
      const classroomStudentId = await activeClassroomStudentId(base44, body.classroomStudentId);

      // One record per completed check: a double tap on the last button returns
      // the record already written moments ago instead of adding a second one.
      const recent = asRows(
        await base44.asServiceRole.entities.QuizResult.filter(
          { userId: user.id, bookId },
          '-created_date',
          5
        )
      );
      const duplicate = recent.find(
        (row) =>
          (row.child_profile_id || null) === (profileId || null) &&
          (row.classroomStudentId || null) === (classroomStudentId || null) &&
          row.completed_at &&
          Date.now() - new Date(row.completed_at).getTime() < 5 * 60 * 1000
      );
      if (duplicate) {
        return Response.json({
          saved: true,
          resultId: duplicate.id,
          score: duplicate.score,
          total: duplicate.totalQuestions,
        });
      }

      const now = new Date();
      const created = await base44.asServiceRole.entities.QuizResult.create({
        userId: user.id,
        bookId,
        child_profile_id: profileId || null,
        classroomStudentId: classroomStudentId || null,
        answers: JSON.stringify(answers),
        score,
        totalQuestions: questions.length,
        completed_at: now.toISOString(),
        completedDate: now.toISOString().slice(0, 10),
      });

      return Response.json({ saved: true, resultId: created.id, score, total: questions.length });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('bookCheck failed', error);
    return Response.json({ error: 'Could not load the story questions.' }, { status: 500 });
  }
}