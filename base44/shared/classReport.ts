// One class's reading week, for the teacher's weekly report email. Everything
// here is counted from records the class's own students produced inside the
// window — finished stories, reading progress, story checks and assignments.
// Nothing is estimated, and minutes are not reported because a book's reading
// time is cumulative and cannot be sliced to a week.
import type { WeekWindow } from './weeklySummary.ts';

export type ClassWeek = {
  classroomId: string;
  className: string;
  students: number;
  readers: number;
  booksFinished: number;
  checks: number;
  correctPct: number | null;
  assignments: number;
  topBookTitle: string;
  topBookCount: number;
};

// The one-line report a class gets in the teacher's email: how many read, what
// they finished, how the checks went and how much is assigned.
export function classStatsLine(row: ClassWeek) {
  const parts: string[] = [];
  parts.push(
    `${row.readers} of ${row.students} ${row.students === 1 ? 'student' : 'students'} read this week`
  );
  if (row.booksFinished > 0) {
    parts.push(`${row.booksFinished} ${row.booksFinished === 1 ? 'book' : 'books'} finished`);
  }
  if (row.checks > 0) parts.push(`${row.checks} checks answered, ${row.correctPct}% correct`);
  if (row.assignments > 0) {
    parts.push(`${row.assignments} ${row.assignments === 1 ? 'title' : 'titles'} assigned`);
  }
  return parts.join(' · ');
}

export function classNoteLine(row: ClassWeek) {
  if (row.topBookTitle) {
    return row.topBookCount > 1
      ? `Most finished: ${row.topBookTitle} (${row.topBookCount} finishes)`
      : `Most finished: ${row.topBookTitle}`;
  }
  return row.students > 0 ? 'A quiet week — no reading logged yet.' : 'No students have joined yet.';
}

const inWindow = (value: unknown, window: WeekWindow) => {
  const day = String(value || '').slice(0, 10);
  return Boolean(day) && day >= window.start && day <= window.end;
};

export async function buildClassWeek(
  base44: any,
  { classroom, window }: { classroom: any; window: WeekWindow }
): Promise<ClassWeek> {
  const s = base44.asServiceRole.entities;
  // Children staged from Google Classroom but not yet confirmed are not in the
  // class, so they are left out of its weekly numbers.
  const students =
    (await s.ClassroomStudent.filter(
      { classroomId: classroom.id, status: { $ne: 'pending' } },
      'joinedAt',
      100
    )) || [];
  const studentIds = students.map((row: any) => row.id);

  const empty: ClassWeek = {
    classroomId: classroom.id,
    className: classroom.className,
    students: studentIds.length,
    readers: 0,
    booksFinished: 0,
    checks: 0,
    correctPct: null,
    assignments: 0,
    topBookTitle: '',
    topBookCount: 0,
  };
  if (studentIds.length === 0) return empty;

  const [progressRows, finishedRows, quizRows, assignmentRows] = await Promise.all([
    s.ReadingProgress.filter({ classroomStudentId: { $in: studentIds } }, '-lastReadAt', 500).catch(() => []),
    s.FinishedBook.filter({ classroomStudentId: { $in: studentIds } }, '-finishedDate', 500).catch(() => []),
    s.QuizResult.filter({ classroomStudentId: { $in: studentIds } }, '-completed_at', 300).catch(() => []),
    s.ClassroomAssignment.filter({ classroomId: classroom.id }, 'assignedAt', 50).catch(() => []),
  ]);

  const readThisWeek = (progressRows || []).filter((row: any) => inWindow(row.lastReadAt, window));
  const finishedThisWeek = (finishedRows || []).filter((row: any) => inWindow(row.finishedDate, window));
  const quizThisWeek = (quizRows || []).filter((row: any) => inWindow(row.completed_at, window));

  const readers = new Set<string>();
  readThisWeek.forEach((row: any) => readers.add(row.classroomStudentId));
  finishedThisWeek.forEach((row: any) => readers.add(row.classroomStudentId));

  const answered = quizThisWeek.reduce((sum: number, row: any) => sum + Number(row.totalQuestions || 0), 0);
  const correct = quizThisWeek.reduce((sum: number, row: any) => sum + Number(row.score || 0), 0);

  // The book the class finished most this week, taken from this week's own
  // finish records only.
  const bookIds = [...new Set(finishedThisWeek.map((row: any) => row.bookId).filter(Boolean))] as string[];
  const books = bookIds.length
    ? (await s.Book.filter({ id: { $in: bookIds } }, 'title', 100).catch(() => [])) || []
    : [];
  const counts = new Map<string, number>();
  finishedThisWeek.forEach((row: any) => {
    if (!row.bookId) return;
    counts.set(row.bookId, (counts.get(row.bookId) || 0) + 1);
  });
  let topId = '';
  let topCount = 0;
  counts.forEach((count, id) => {
    if (count > topCount) {
      topId = id;
      topCount = count;
    }
  });
  const topBook = books.find((b: any) => b.id === topId);

  return {
    classroomId: classroom.id,
    className: classroom.className,
    students: studentIds.length,
    readers: readers.size,
    booksFinished: finishedThisWeek.length,
    checks: answered,
    correctPct: answered > 0 ? Math.round((correct / answered) * 100) : null,
    assignments: (assignmentRows || []).length,
    topBookTitle: topBook?.title || '',
    topBookCount: topBook ? topCount : 0,
  };
}