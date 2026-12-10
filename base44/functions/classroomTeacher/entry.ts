import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';

// Teacher classroom management. Every action is scoped to the signed-in
// teacher: the classroom must be theirs (admins may inspect any). Classroom,
// ClassroomStudent and ClassroomAssignment take no client writes at all, so
// this function is the only writer.
//
//   list      — the caller's classes with student and assignment counts
//   create    — a class plus a unique 6-character code (no 0/O/1/I)
//   roster    — one class and its students (nickname only)
//   assign    — set a published catalogue book for the class
//   unassign  — remove one assignment
//   archive   — set isActive false; nothing is deleted
//   progress  — per assignment, per student: finished / in-progress / not-started
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const STUDENT_LIMIT = 35;

function newClassCode() {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');
    const {
      Classroom,
      ClassroomStudent,
      ClassroomAssignment,
      Book,
      ReadingProgress,
      FinishedBook,
      QuizResult,
      BookStandard,
      Standard,
    } = base44.asServiceRole.entities;

    if (action === 'create') {
      const className = String(body.className || '').trim().slice(0, 80);
      if (!className) return Response.json({ error: 'Please give the class a name.' }, { status: 400 });

      let classCode = newClassCode();
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const clash = await Classroom.filter({ classCode });
        if (!clash || clash.length === 0) break;
        classCode = newClassCode();
      }

      const classroom = await Classroom.create({
        teacherUserId: user.id,
        className,
        classCode,
        studentLimit: STUDENT_LIMIT,
        createdAt: new Date().toISOString(),
        isActive: true,
      });
      return Response.json({ ok: true, classroom });
    }

    if (action === 'list') {
      const mine = await Classroom.filter({ teacherUserId: user.id }, '-created_date', 50);
      const classrooms = [];
      for (const room of mine || []) {
        const [studentCount, assignmentCount] = await Promise.all([
          ClassroomStudent.count({ classroomId: room.id, status: { $ne: 'pending' } }),
          ClassroomAssignment.count({ classroomId: room.id }),
        ]);
        classrooms.push({ ...room, studentCount, assignmentCount });
      }
      return Response.json({ ok: true, classrooms });
    }

    const classroomId = String(body.classroomId || '');
    if (!classroomId) return Response.json({ error: 'classroomId is required' }, { status: 400 });
    const classroom = await Classroom.get(classroomId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!classroom || (classroom.teacherUserId !== user.id && user.role !== 'admin')) {
      return Response.json({ error: 'Class not found' }, { status: 404 });
    }

    if (action === 'roster') {
      // A child brought in from Google Classroom stays out of the class until
      // the teacher confirms them, so the two lists are always kept apart.
      const [students, pending] = await Promise.all([
        ClassroomStudent.filter({ classroomId, status: { $ne: 'pending' } }, 'joinedAt', 100),
        ClassroomStudent.filter({ classroomId, status: 'pending' }, 'created_date', 100),
      ]);
      return Response.json({ ok: true, classroom, students: students || [], pending: pending || [] });
    }

    if (action === 'archive') {
      await Classroom.update(classroomId, { isActive: false });
      return Response.json({ ok: true });
    }

    if (action === 'assign') {
      const bookId = String(body.bookId || '');
      const book = await Book.get(bookId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!book || !book.isPublished) return Response.json({ error: 'Book not found' }, { status: 404 });

      const already = await ClassroomAssignment.filter({ classroomId, bookId });
      if (already && already.length > 0) return Response.json({ ok: true, assignment: already[0] });

      const assignment = await ClassroomAssignment.create({
        classroomId,
        bookId,
        assignedAt: new Date().toISOString(),
        dueDate: body.dueDate ? String(body.dueDate).slice(0, 10) : null,
        note: body.note ? String(body.note).slice(0, 500) : null,
      });
      return Response.json({ ok: true, assignment });
    }

    if (action === 'unassign') {
      const assignmentId = String(body.assignmentId || '');
      if (!assignmentId) return Response.json({ error: 'assignmentId is required' }, { status: 400 });
      const row = await ClassroomAssignment.get(assignmentId).catch((e) =>
        e.status === 404 ? null : Promise.reject(e)
      );
      if (!row || row.classroomId !== classroomId) {
        return Response.json({ error: 'Assignment not found' }, { status: 404 });
      }
      await ClassroomAssignment.delete(assignmentId);
      return Response.json({ ok: true });
    }

    if (action === 'progress') {
      const [students, pending, assignments] = await Promise.all([
        ClassroomStudent.filter({ classroomId, status: { $ne: 'pending' } }, 'joinedAt', 100),
        ClassroomStudent.filter({ classroomId, status: 'pending' }, 'created_date', 100),
        ClassroomAssignment.filter({ classroomId }, 'assignedAt', 50),
      ]);
      const studentIds = (students || []).map((s) => s.id);
      const bookIds = [...new Set((assignments || []).map((a) => a.bookId))];

      let progressRows = [];
      let finishedRows = [];
      if (studentIds.length > 0) {
        [progressRows, finishedRows] = await Promise.all([
          ReadingProgress.filter({ classroomStudentId: { $in: studentIds } }, '-lastReadAt', 500),
          FinishedBook.filter({ classroomStudentId: { $in: studentIds } }, '-finishedDate', 500),
        ]);
      }

      const books = [];
      for (const bookId of bookIds) {
        const book = await Book.get(bookId).catch(() => null);
        if (book) {
          books.push({
            id: book.id,
            title: book.title,
            slug: book.slug || book.id,
            coverImageUrl: book.coverImageUrl || '',
          });
        }
      }

      // Finished wins over progress. A student with no reading record is
      // "not-started" — completion is never inferred from anything else.
      const statuses = {};
      for (const assignment of assignments || []) {
        const byStudent = {};
        for (const studentId of studentIds) {
          const finished = (finishedRows || []).some(
            (row) => row.classroomStudentId === studentId && row.bookId === assignment.bookId
          );
          if (finished) {
            byStudent[studentId] = 'finished';
            continue;
          }
          const reading = (progressRows || []).find(
            (row) => row.classroomStudentId === studentId && row.bookId === assignment.bookId
          );
          byStudent[studentId] =
            reading && (Number(reading.completionPct) > 0 || Number(reading.highestPage) > 1)
              ? 'in-progress'
              : 'not-started';
        }
        statuses[assignment.id] = byStudent;
      }

      // lastActiveAt reflects real activity only: the latest reading or finish
      // date recorded for that student, written back when it has moved on.
      const updates = [];
      const lastActive = {};
      for (const student of students || []) {
        const dates = [
          ...(progressRows || []).filter((r) => r.classroomStudentId === student.id).map((r) => r.lastReadAt),
          ...(finishedRows || []).filter((r) => r.classroomStudentId === student.id).map((r) => r.finishedDate),
        ]
          .filter(Boolean)
          .sort();
        const latest = dates.length ? dates[dates.length - 1] : null;
        lastActive[student.id] = latest;
        if (latest && latest !== student.lastActiveAt) {
          updates.push({ id: student.id, lastActiveAt: latest });
        }
      }
      if (updates.length > 0) {
        await ClassroomStudent.bulkUpdate(updates).catch(() => {});
      }

      return Response.json({
        ok: true,
        classroom,
        students: (students || []).map((s) => ({
          id: s.id,
          nickname: s.nickname,
          joinedAt: s.joinedAt || null,
          lastActiveAt: lastActive[s.id] || s.lastActiveAt || null,
        })),
        pending: (pending || []).map((s) => ({
          id: s.id,
          nickname: s.nickname,
          source: s.source || 'google_classroom',
        })),
        assignments: (assignments || []).map((a) => ({
          ...a,
          book: books.find((b) => b.id === a.bookId) || null,
        })),
        statuses,
      });
    }

    // Everything a teacher needs to report on: per student, per assignment and
    // by standard. Reads only this class's own students, so no other classroom's
    // records can ever reach the numbers or the CSV built from them.
    if (action === 'report') {
      const [students, assignments] = await Promise.all([
        ClassroomStudent.filter({ classroomId, status: { $ne: 'pending' } }, 'joinedAt', 100),
        ClassroomAssignment.filter({ classroomId }, 'assignedAt', 50),
      ]);
      const studentIds = (students || []).map((s) => s.id);

      let progressRows = [];
      let finishedRows = [];
      let quizRows = [];
      if (studentIds.length > 0) {
        [progressRows, finishedRows, quizRows] = await Promise.all([
          ReadingProgress.filter({ classroomStudentId: { $in: studentIds } }, '-lastReadAt', 1000).catch(() => []),
          FinishedBook.filter({ classroomStudentId: { $in: studentIds } }, '-finishedDate', 1000).catch(() => []),
          QuizResult.filter({ classroomStudentId: { $in: studentIds } }, '-completed_at', 500).catch(() => []),
        ]);
      }

      const bookIds = [
        ...new Set(
          [
            ...(assignments || []).map((a) => a.bookId),
            ...(progressRows || []).map((r) => r.bookId),
            ...(finishedRows || []).map((r) => r.bookId),
          ].filter(Boolean)
        ),
      ];
      const bookRows =
        bookIds.length > 0
          ? await Book.filter({ id: { $in: bookIds } }, 'title', 200).catch(() => [])
          : [];
      const bookById = {};
      (bookRows || []).forEach((b) => {
        bookById[b.id] = b;
      });
      const levelOf = (bookId) => {
        const level = Number(bookById[bookId]?.reading_level);
        return Number.isFinite(level) && level > 0 ? level : null;
      };

      // "This term" is the last 90 days of real reading, and the date is sent
      // back so the teacher knows exactly what window they are looking at.
      const termStart = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const nicknameOf = (id) => (students || []).find((s) => s.id === id)?.nickname || '';

      const studentRows = (students || []).map((student) => {
        const mineFinished = (finishedRows || []).filter((r) => r.classroomStudentId === student.id);
        const mineProgress = (progressRows || []).filter((r) => r.classroomStudentId === student.id);
        const mineQuiz = (quizRows || []).filter((r) => r.classroomStudentId === student.id);
        const answered = mineQuiz.reduce((sum, r) => sum + Number(r.totalQuestions || 0), 0);
        const correct = mineQuiz.reduce((sum, r) => sum + Number(r.score || 0), 0);
        const minutes = Math.round(
          mineProgress.reduce((sum, r) => sum + Number(r.totalReadingMin || 0), 0)
        );
        const latestFinished = [...mineFinished].sort((a, b) =>
          String(b.finishedDate || '').localeCompare(String(a.finishedDate || ''))
        )[0];
        const latestReading = [...mineProgress].sort((a, b) =>
          String(b.lastReadAt || '').localeCompare(String(a.lastReadAt || ''))
        )[0];

        return {
          id: student.id,
          nickname: student.nickname,
          booksFinished: mineFinished.length,
          minutesRead: minutes,
          quizAnswered: answered,
          quizPct: answered > 0 ? Math.round((correct / answered) * 100) : null,
          readingLevel: levelOf(latestFinished?.bookId) || levelOf(latestReading?.bookId),
          lastActiveAt: student.lastActiveAt || null,
        };
      });

      const assignmentRows = (assignments || []).map((assignment) => {
        let finished = 0;
        let inProgress = 0;
        for (const studentId of studentIds) {
          if (
            (finishedRows || []).some(
              (r) => r.classroomStudentId === studentId && r.bookId === assignment.bookId
            )
          ) {
            finished += 1;
            continue;
          }
          const reading = (progressRows || []).find(
            (r) => r.classroomStudentId === studentId && r.bookId === assignment.bookId
          );
          if (reading && (Number(reading.completionPct) > 0 || Number(reading.highestPage) > 1)) {
            inProgress += 1;
          }
        }
        return {
          id: assignment.id,
          bookId: assignment.bookId,
          title: bookById[assignment.bookId]?.title || 'Untitled book',
          dueDate: assignment.dueDate || null,
          finished,
          inProgress,
          notStarted: Math.max(0, studentIds.length - finished - inProgress),
        };
      });

      // Standards the class actually covered: approved links on books this
      // class finished inside the term window, nothing else.
      const termFinished = (finishedRows || []).filter(
        (r) => String(r.finishedDate || '').slice(0, 10) >= termStart
      );
      const coveredBookIds = [...new Set(termFinished.map((r) => r.bookId).filter(Boolean))];
      const links =
        coveredBookIds.length > 0
          ? await BookStandard.filter({
              book_id: { $in: coveredBookIds },
              status: 'approved',
            }).catch(() => [])
          : [];
      const standardIds = [...new Set((links || []).map((l) => l.standard_id).filter(Boolean))];
      const standardRows =
        standardIds.length > 0
          ? await Standard.filter({ id: { $in: standardIds } }).catch(() => [])
          : [];

      const coverage = (standardRows || [])
        .map((standard) => {
          const bookIdsFor = [
            ...new Set(
              (links || []).filter((l) => l.standard_id === standard.id).map((l) => l.book_id)
            ),
          ];
          const readersFor = new Set(
            termFinished
              .filter((r) => bookIdsFor.includes(r.bookId))
              .map((r) => nicknameOf(r.classroomStudentId))
              .filter(Boolean)
          );
          return {
            code: standard.code,
            framework: standard.framework,
            grade: standard.grade,
            description: standard.description,
            books: bookIdsFor.map((id) => bookById[id]?.title || '').filter(Boolean),
            students: readersFor.size,
          };
        })
        .sort((a, b) => String(a.code).localeCompare(String(b.code)));

      return Response.json({
        ok: true,
        classroom,
        termStart,
        students: studentRows,
        assignments: assignmentRows,
        coverage,
      });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('classroomTeacher failed', error);
    return internalError(error, 'classroomTeacher');
  }
}