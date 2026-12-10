import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';

// Bringing a Google Classroom roster into one of this app's classes.
//
// The site holds one Google Classroom connection, made by the app owner. Until
// that connection exists every action answers `available: false` and the page
// says so plainly — nothing is invented and no credential is asked for here.
//
//   status  — is Classroom connected? if so, the teacher's own active courses
//   roster  — the children in one course, as first names only
//   import  — stage chosen children as PENDING rows: they are not in the class
//   confirm — the teacher's confirmation turns pending rows into enrolled ones
//   dismiss — drop a pending row the teacher does not want
//
// Only a first name is ever kept (24 characters, the same limit as a typed
// nickname). Google's email addresses and full names are never stored.
const API = 'https://classroom.googleapis.com/v1';
const STUDENT_LIMIT = 35;
const TIMEOUT_MS = 12000;

async function googleGet(token, path) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const err = new Error(`Google Classroom responded ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

function firstCourseFields() {
  return encodeURIComponent('courses(id,name,section,room)');
}

function studentFields() {
  return encodeURIComponent('students(userId,profile(id,name))');
}

// A first name and nothing more: no surname, no email, no photo.
function rosterNickname(profile) {
  const given = String(profile?.name?.givenName || '').trim();
  const full = String(profile?.name?.fullName || '').trim();
  const first = given || full.split(/\s+/)[0] || '';
  return first.replace(/\s+/g, ' ').slice(0, 24);
}

async function accessToken(base44) {
  try {
    const { accessToken: token } = await base44.asServiceRole.connectors.getConnection('google_classroom');
    return token || null;
  } catch {
    return null;
  }
}

async function courseRoster(token, courseId) {
  const data = await googleGet(
    token,
    `/courses/${encodeURIComponent(courseId)}/students?pageSize=100&fields=${studentFields()}`
  );
  const rows = Array.isArray(data?.students) ? data.students : [];
  return rows
    .map((row) => ({
      googleUserId: String(row?.userId || '').trim(),
      nickname: rosterNickname(row?.profile),
    }))
    .filter((row) => row.googleUserId && row.nickname);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const service = base44.asServiceRole.entities;
    const { Classroom, ClassroomStudent, UserProfile } = service;

    // The connection belongs to the whole site, so only a verified teacher (or
    // an admin) may read a roster through it.
    const profile = await UserProfile.filter({ userId: user.id }, '-created_date', 1).catch(() => []);
    const isTeacher = user.role === 'admin' || Boolean((profile || [])[0]?.teacherVerifiedAt);
    if (!isTeacher) {
      return Response.json(
        { error: 'Google Classroom import opens once your school access is verified.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');

    if (action === 'status') {
      const token = await accessToken(base44);
      if (!token) return Response.json({ ok: true, available: false, reason: 'not_connected' });
      try {
        const data = await googleGet(
          token,
          `/courses?teacherId=me&courseStates=ACTIVE&pageSize=100&fields=${firstCourseFields()}`
        );
        const courses = (Array.isArray(data?.courses) ? data.courses : []).map((course) => ({
          id: String(course.id || ''),
          name: String(course.name || 'Untitled class'),
          section: String(course.section || ''),
          room: String(course.room || ''),
        }));
        return Response.json({ ok: true, available: true, courses });
      } catch (error) {
        // A refused or expired grant is the same thing to a teacher: the site
        // is not connected, so say that rather than showing an empty list.
        const reason = error.status === 401 || error.status === 403 ? 'not_connected' : 'unavailable';
        return Response.json({ ok: true, available: false, reason });
      }
    }

    const classroomId = String(body.classroomId || '');
    if (!classroomId) return Response.json({ error: 'classroomId is required' }, { status: 400 });
    const classroom = await Classroom.get(classroomId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!classroom || (classroom.teacherUserId !== user.id && user.role !== 'admin')) {
      return Response.json({ error: 'Class not found' }, { status: 404 });
    }

    const token = await accessToken(base44);
    if (!token) return Response.json({ ok: true, available: false, reason: 'not_connected' });

    if (action === 'roster') {
      const courseId = String(body.courseId || '').trim();
      if (!courseId) return Response.json({ error: 'courseId is required' }, { status: 400 });
      try {
        const roster = await courseRoster(token, courseId);
        const existing = await ClassroomStudent.filter({ classroomId }, 'joinedAt', 100);
        const known = new Set(
          (existing || []).map((row) => row.googleUserId).filter(Boolean)
        );
        return Response.json({
          ok: true,
          available: true,
          students: roster.map((row) => ({
            ...row,
            alreadyInClass: known.has(row.googleUserId),
          })),
        });
      } catch (error) {
        if (error.status === 401 || error.status === 403) {
          return Response.json({ ok: true, available: false, reason: 'not_connected' });
        }
        return Response.json(
          { error: 'Google Classroom did not send that class roster. Please try again.' },
          { status: 502 }
        );
      }
    }

    if (action === 'import') {
      const courseId = String(body.courseId || '').trim();
      if (!courseId) return Response.json({ error: 'courseId is required' }, { status: 400 });
      const wanted = Array.isArray(body.googleUserIds)
        ? body.googleUserIds.map((id) => String(id || '').trim()).filter(Boolean).slice(0, 100)
        : [];
      if (wanted.length === 0) {
        return Response.json({ error: 'Choose at least one child to bring in.' }, { status: 400 });
      }

      let roster;
      try {
        roster = await courseRoster(token, courseId);
      } catch (error) {
        if (error.status === 401 || error.status === 403) {
          return Response.json({ ok: true, available: false, reason: 'not_connected' });
        }
        return Response.json(
          { error: 'Google Classroom did not send that class roster. Please try again.' },
          { status: 502 }
        );
      }

      // Names come from Google, never from the browser: only ids that really
      // appear on the course roster are accepted, and each child's stored name
      // is re-derived here.
      const byId = new Map(roster.map((row) => [row.googleUserId, row]));
      const existing = await ClassroomStudent.filter({ classroomId }, 'joinedAt', 100);
      const known = new Set((existing || []).map((row) => row.googleUserId).filter(Boolean));

      const fresh = [];
      for (const id of wanted) {
        const row = byId.get(id);
        if (!row || known.has(id)) continue;
        known.add(id);
        fresh.push(row);
      }

      const taken = (existing || []).length;
      const limit = Number(classroom.studentLimit) > 0 ? Number(classroom.studentLimit) : STUDENT_LIMIT;
      const room = Math.max(0, limit - taken);
      if (room === 0) {
        return Response.json(
          { error: `This class is full (${limit}). Remove a child before bringing more in.` },
          { status: 409 }
        );
      }

      const accepted = fresh.slice(0, room);
      if (accepted.length === 0) {
        return Response.json({ ok: true, added: 0, skipped: wanted.length });
      }

      await ClassroomStudent.bulkCreate(
        accepted.map((row) => ({
          classroomId,
          nickname: row.nickname,
          status: 'pending',
          source: 'google_classroom',
          googleUserId: row.googleUserId,
          googleCourseId: courseId,
          joinedAt: null,
          lastActiveAt: null,
        }))
      );

      return Response.json({ ok: true, added: accepted.length, skipped: wanted.length - accepted.length });
    }

    const ids = Array.isArray(body.studentIds)
      ? body.studentIds.map((id) => String(id || '').trim()).filter(Boolean).slice(0, 100)
      : [];

    if (action === 'confirm') {
      if (ids.length === 0) return Response.json({ error: 'Choose at least one child.' }, { status: 400 });
      const rows = await ClassroomStudent.filter({ id: { $in: ids }, classroomId }, 'joinedAt', 100);
      const pending = (rows || []).filter((row) => row.status === 'pending');
      if (pending.length === 0) return Response.json({ ok: true, confirmed: 0 });

      const enrolledCount = await ClassroomStudent.count({
        classroomId,
        status: { $ne: 'pending' },
      });
      const limit = Number(classroom.studentLimit) > 0 ? Number(classroom.studentLimit) : STUDENT_LIMIT;
      const room = Math.max(0, limit - Number(enrolledCount || 0));
      const confirmed = pending.slice(0, room);
      if (confirmed.length === 0) {
        return Response.json(
          { error: `This class is full (${limit}). Remove a child before confirming more.` },
          { status: 409 }
        );
      }

      const now = new Date().toISOString();
      await ClassroomStudent.bulkUpdate(
        confirmed.map((row) => ({ id: row.id, status: 'enrolled', joinedAt: now }))
      );
      return Response.json({ ok: true, confirmed: confirmed.length });
    }

    if (action === 'dismiss') {
      if (ids.length === 0) return Response.json({ error: 'Choose at least one child.' }, { status: 400 });
      const rows = await ClassroomStudent.filter({ id: { $in: ids }, classroomId }, 'joinedAt', 100);
      const pendingIds = (rows || []).filter((row) => row.status === 'pending').map((row) => row.id);
      if (pendingIds.length > 0) {
        await ClassroomStudent.deleteMany({ id: { $in: pendingIds } });
      }
      return Response.json({ ok: true, removed: pendingIds.length });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('classroomGoogleImport failed', error);
    return internalError(error, 'classroomGoogleImport');
  }
}