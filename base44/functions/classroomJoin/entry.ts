import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { checkIpRateLimit } from '../../shared/ipRateLimit.ts';
import { internalError } from '../../shared/internalError.ts';

// A student joins a class with two things only: the class code on the board and
// a nickname they choose. No account, no email, no full name, no photo — the
// ClassroomStudent record has no field for any of them, and an email-shaped
// nickname is refused. The 35-student cap is checked here, not in the browser.
export default async function (req) {
  try {
    const body = await req.json().catch(() => ({}));
    const classCode = String(body.classCode || '').trim().toUpperCase();
    const nickname = String(body.nickname || '').trim().replace(/\s+/g, ' ').slice(0, 24);

    if (!/^[A-Z0-9]{6}$/.test(classCode)) {
      return Response.json({ error: 'That class code does not look right. Check the board.' }, { status: 400 });
    }
    if (!nickname) return Response.json({ error: 'Please type a nickname.' }, { status: 400 });
    if (nickname.includes('@') || /\.(com|org|net|edu|co|io|uk|in|us)\b/i.test(nickname)) {
      return Response.json(
        { error: 'Please use a nickname, not an email address.' },
        { status: 400 }
      );
    }

    const base44 = createClientFromRequest(req);
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: 'classroom_join',
      windowMs: 60 * 60 * 1000,
      max: 40,
    });
    if (!allowed) return Response.json({ error: 'Too many joins from this connection. Please wait a moment.' }, { status: 429 });

    const { Classroom, ClassroomStudent } = base44.asServiceRole.entities;

    const matches = await Classroom.filter({ classCode });
    const classroom = (matches || []).find((row) => row.isActive !== false);
    if (!classroom) {
      return Response.json({ error: 'No active class uses that code. Ask your teacher to check it.' }, { status: 404 });
    }

    const limit = Number(classroom.studentLimit) > 0 ? Number(classroom.studentLimit) : 35;
    const joined = await ClassroomStudent.count({ classroomId: classroom.id, status: { $ne: 'pending' } });
    if (joined >= limit) {
      return Response.json(
        { error: `This class is full (${limit} students).` },
        { status: 409 }
      );
    }

    const student = await ClassroomStudent.create({
      classroomId: classroom.id,
      nickname,
      status: 'enrolled',
      source: 'code',
      joinedAt: new Date().toISOString(),
      lastActiveAt: null,
    });

    return Response.json({
      ok: true,
      classroom: { id: classroom.id, className: classroom.className },
      student: { id: student.id, nickname: student.nickname },
    });
  } catch (error) {
    console.error('classroomJoin failed', error);
    return internalError(error, 'classroomJoin');
  }
}