import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { checkIpRateLimit } from '../../shared/ipRateLimit.ts';
import { checkBookAccess } from '../../shared/entitlements.ts';
import { generateStoryCheckQuestions } from '../../shared/storyCheckQuestions.ts';

// The end-of-story reading check. Approved BookQuestion records are only ever
// handed to a child through this function: the entity itself is admin-read, so a
// draft can never reach the reader, and the best answer never leaves the server
// until the child has answered. A book with no approved questions yet gets three
// written from its own text and cached in ReadingCheckSet, so a story is only
// ever read once to make them and every later reader of it gets the same three.
// Answers are scored here, and the finished check — the questions plus the
// child's read-aloud fluency — is stored as one QuizResult tied to the child
// profile, which is what the parent dashboard reads.

const MAX_QUESTIONS = 3;
const SET_PREFIX = 'set:';
// A read-aloud sample longer than this cannot be a real one-minute read.
const MAX_FLUENCY_SECONDS = 600;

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

function setQuestions(record) {
  try {
    const list = JSON.parse(record?.questions || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// A question written on demand carries the record it came from and its place in
// it, so the answer can be scored against exactly the set the child was shown.
function shapeSet(record) {
  return setQuestions(record)
    .map((question, index) => ({
      id: `${SET_PREFIX}${record.id}:${index}`,
      order: index + 1,
      question_text: question.question_text || '',
      question_type: question.question_type || 'recall',
      options: Array.isArray(question.options) ? question.options : [],
      audio_url: null,
    }))
    .filter((question) => question.question_text && question.options.length >= 2);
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

async function loadSet(base44, bookId) {
  const rows = asRows(
    await base44.asServiceRole.entities.ReadingCheckSet.filter({ book_id: bookId }, '-created_date', 1)
  );
  return rows[0] || null;
}

async function setById(base44, recordId) {
  if (!recordId) return null;
  return base44.asServiceRole.entities.ReadingCheckSet.get(recordId).catch((error) =>
    error.status === 404 ? null : Promise.reject(error)
  );
}

function parseSetId(value) {
  const parts = String(value || '').split(':');
  if (parts.length !== 3 || parts[0] !== 'set') return null;
  const index = Number(parts[2]);
  if (!Number.isInteger(index) || index < 0) return null;
  return { recordId: parts[1], index };
}

// The check belongs to a story, so it opens only to a reader who can open that
// story: a free book, a purchase, a live free-week pass, or an admin.
async function bookAccess(base44, user, bookId, passToken) {
  const id = String(bookId || '');
  if (!id) return { ok: false, book: null };
  const access = await checkBookAccess(base44, user, id, {
    guestPassToken: String(passToken || ''),
  }).catch(() => null);
  return { ok: !!access && !!access.hasAccess, book: access?.book || null };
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

// The read-aloud part is measured on the child's device, so the numbers are
// bounded and the words-per-minute figure is worked out here rather than trusted
// from the browser.
function readFluency(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const words = Math.round(Number(raw.words));
  const correct = Math.round(Number(raw.correct));
  const seconds = Math.round(Number(raw.seconds));
  if (!Number.isFinite(words) || !Number.isFinite(correct) || !Number.isFinite(seconds)) return null;
  if (words <= 0 || words > 600) return null;
  if (seconds < 3 || seconds > MAX_FLUENCY_SECONDS) return null;
  const safeCorrect = Math.max(0, Math.min(words, correct));
  return {
    fluency_words: words,
    fluency_correct: safeCorrect,
    fluency_seconds: seconds,
    fluency_wpm: Math.round(safeCorrect / (seconds / 60)),
    fluency_accuracy: Math.round((safeCorrect / words) * 100),
    fluency_page: Number.isFinite(Number(raw.page)) ? Math.round(Number(raw.page)) : null,
  };
}

// The three questions for a book: the approved ones when they exist, otherwise
// the set already written for it, otherwise a new set written now and kept.
async function questionsForBook(base44, req, user, bookId, book) {
  const approved = await loadApproved(base44, bookId);
  if (approved.length > 0) return approved.map(shape);

  const cached = await loadSet(base44, bookId);
  if (cached) return shapeSet(cached);

  // Writing a set costs one AI call, once per book. A signed-in reader with
  // access may do it; a guest may too, but only a few times an hour per address,
  // because the result is shared with every later reader of the same story.
  if (!user) {
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: 'story_check_ai',
      windowMs: 60 * 60 * 1000,
      max: 6,
    });
    if (!allowed) return [];
  }

  const generated = await generateStoryCheckQuestions(base44, book || { id: bookId }).catch((error) => {
    console.error('bookCheck: writing the questions failed', bookId, error);
    return [];
  });
  if (generated.length < MAX_QUESTIONS) return [];

  const created = await base44.asServiceRole.entities.ReadingCheckSet.create({
    book_id: bookId,
    questions: JSON.stringify(generated),
    generated_at: new Date().toISOString(),
  });
  return shapeSet(created);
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
      const { ok, book } = await bookAccess(base44, user, bookId, body.passToken);
      if (!ok) {
        return Response.json({ error: 'That story is not open yet.' }, { status: 403 });
      }
      const questions = await questionsForBook(base44, req, user, bookId, book);
      return Response.json({ questions });
    }

    if (action === 'answer') {
      const questionId = String(body.questionId || '');
      const selected = Number(body.selected);
      if (!questionId) return Response.json({ error: 'questionId is required' }, { status: 400 });

      // A question written on demand for this book.
      const setId = parseSetId(questionId);
      if (setId) {
        const record = await setById(base44, setId.recordId);
        const question = setQuestions(record)[setId.index];
        if (!record || !question) return Response.json({ error: 'Question not found' }, { status: 404 });
        if (!(await bookAccess(base44, user, record.book_id, body.passToken)).ok) {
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

      const question = await base44.asServiceRole.entities.BookQuestion.get(questionId).catch((error) =>
        error.status === 404 ? null : Promise.reject(error)
      );
      if (!question || question.status !== 'approved') {
        return Response.json({ error: 'Question not found' }, { status: 404 });
      }
      // The best answer is only revealed for a story this reader can open.
      if (!(await bookAccess(base44, user, question.book_id, body.passToken)).ok) {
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

      if (!(await bookAccess(base44, user, bookId, body.passToken)).ok) {
        return Response.json({ error: 'That story is not open yet.' }, { status: 403 });
      }

      const approvedById = new Map(
        (await loadApproved(base44, bookId)).map((question) => [question.id, question])
      );
      const setCache = new Map();
      const supplied = Array.isArray(body.answers) ? body.answers : [];
      const answers = [];

      for (const entry of supplied) {
        const questionId = String(entry?.questionId || '');
        let type = 'recall';
        let correctOption = null;

        const approved = approvedById.get(questionId);
        if (approved) {
          type = approved.question_type || 'recall';
          correctOption = Number(approved.correct_option);
        } else {
          const setId = parseSetId(questionId);
          if (!setId) continue;
          if (!setCache.has(setId.recordId)) {
            setCache.set(setId.recordId, await setById(base44, setId.recordId));
          }
          const record = setCache.get(setId.recordId);
          if (!record || String(record.book_id) !== bookId) continue;
          const question = setQuestions(record)[setId.index];
          if (!question) continue;
          type = question.question_type || 'recall';
          correctOption = Number(question.correct_option);
        }

        const selected = Number.isInteger(Number(entry?.selected)) ? Number(entry.selected) : -1;
        answers.push({
          questionId,
          type,
          selected,
          correct: selected === correctOption,
        });
      }

      const fluency = readFluency(body.fluency);
      if (answers.length === 0 && !fluency) {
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
          fluency: fluency || null,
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
        totalQuestions: answers.length,
        completed_at: now.toISOString(),
        completedDate: now.toISOString().slice(0, 10),
        ...(fluency || {}),
      });

      return Response.json({
        saved: true,
        resultId: created.id,
        score,
        total: answers.length,
        fluency: fluency || null,
      });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('bookCheck failed', error);
    return Response.json({ error: 'Could not load the story questions.' }, { status: 500 });
  }
}