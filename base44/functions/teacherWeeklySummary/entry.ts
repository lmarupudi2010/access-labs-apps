import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { buildClassWeek, classNoteLine, classStatsLine } from '../../shared/classReport.ts';
import { weekWindowEnding, weekLabel, zonedParts } from '../../shared/weeklySummary.ts';
import { verifiedTeacher } from '../../shared/teacherAccess.ts';

// The teacher's week in class, by email. Scheduled hourly so each teacher's
// own Sunday 6pm is caught once: the run reads every active class, keeps only
// those of verified teachers whose local clock has just reached Sunday 18:00,
// counts the last seven days from the students' own reading records, and sends
// one message per teacher covering their classes. A class is stamped with the
// week it was reported, so the same week is never emailed twice.
//
// Admin/platform only: the scheduled workflow and the admin dashboard call it.
// A `dryRun` builds the reports and returns them without sending.
const DASHBOARD_URL = 'https://accesslabsapps.com/Teacher';
const MAX_SLOTS = 3;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e: any) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const force = body.force === true;
    const dryRun = body.dryRun === true;
    const only = body.teacherUserId ? String(body.teacherUserId) : '';
    const s = base44.asServiceRole.entities;

    const rooms = (await s.Classroom.filter({ isActive: true })) || [];
    const byTeacher = new Map<string, any[]>();
    for (const room of rooms) {
      if (!room.teacherUserId) continue;
      const list = byTeacher.get(room.teacherUserId) || [];
      list.push(room);
      byTeacher.set(room.teacherUserId, list);
    }
    const teacherIds = only ? [only] : [...byTeacher.keys()];

    let userMap: Map<string, any> | null = null;
    const results: any[] = [];

    for (const teacherUserId of teacherIds) {
      try {
        const settingsRows = (await s.UserProfile.filter({ userId: teacherUserId })) || [];
        const settings = settingsRows[0] || null;
        // Only a verified teacher has the report and its record counts. The
        // verification is read from the admin-only TeacherVerification record,
        // never from the teacher's own editable profile.
        if (!(await verifiedTeacher(base44, teacherUserId))) {
          results.push({ teacherUserId, skipped: 'not_verified' });
          continue;
        }

        const local = zonedParts(String(settings.timeZone || ''));
        // Sunday 6pm on the teacher's own clock. The schedule fires hourly, so
        // each zone is caught exactly once in that hour.
        if (!force && !(local.weekday === 'Sun' && local.hour === 18)) {
          results.push({ teacherUserId, skipped: 'not_report_hour' });
          continue;
        }

        const window = weekWindowEnding(local.day);
        const classes = byTeacher.get(teacherUserId) || [];
        const pending = force ? classes : classes.filter((c: any) => c.lastReportWeek !== window.start);
        if (pending.length === 0) {
          results.push({ teacherUserId, skipped: 'already_sent' });
          continue;
        }

        const built: any[] = [];
        for (const room of pending) {
          built.push(await buildClassWeek(base44, { classroom: room, window }));
        }
        const reporting = built.filter((row) => row.students > 0);
        if (reporting.length === 0) {
          results.push({ teacherUserId, skipped: 'no_students' });
          continue;
        }

        if (dryRun) {
          results.push({ teacherUserId, dryRun: true, week: window, classes: reporting });
          continue;
        }

        if (!userMap) {
          const users = (await s.User.list()) || [];
          userMap = new Map<string, any>(users.map((u: any) => [u.id, u]));
        }
        const teacher = userMap.get(teacherUserId);
        if (!teacher?.email) {
          results.push({ teacherUserId, skipped: 'no_email' });
          continue;
        }

        const sent = await sendReportEmail(base44, { teacher, reporting, window });
        if (sent) {
          const stamped = reporting.map((row) => ({ id: row.classroomId, lastReportWeek: window.start }));
          await s.Classroom.bulkUpdate(stamped).catch(() => {});
        }
        results.push({
          teacherUserId,
          emailed: sent,
          classes: reporting.length,
          weekStart: window.start,
        });
      } catch (err: any) {
        console.log('teacherWeeklySummary failed for teacher', teacherUserId, err?.message || err);
        results.push({ teacherUserId, error: err?.message || 'failed' });
      }
    }

    return Response.json({ ok: true, checked: teacherIds.length, results });
  } catch (error) {
    return internalError(error, 'teacherWeeklySummary');
  }
}

async function sendReportEmail(base44: any, { teacher, reporting, window }: any) {
  const studentTotal = reporting.reduce((sum: number, row: any) => sum + row.students, 0);
  const booksTotal = reporting.reduce((sum: number, row: any) => sum + row.booksFinished, 0);

  const variables: Record<string, string> = {
    first_name: String(teacher.full_name || '').split(' ')[0] || 'there',
    week_label: weekLabel(window),
    class_summary_line: `${reporting.length} ${reporting.length === 1 ? 'class' : 'classes'} · ${studentTotal} ${studentTotal === 1 ? 'student' : 'students'} · ${booksTotal} ${booksTotal === 1 ? 'book' : 'books'} finished this week`,
    extra_line:
      reporting.length > MAX_SLOTS
        ? `Plus ${reporting.length - MAX_SLOTS} more ${reporting.length - MAX_SLOTS === 1 ? 'class' : 'classes'} in your dashboard.`
        : '',
    dashboard_url: DASHBOARD_URL,
  };

  for (let i = 0; i < MAX_SLOTS; i += 1) {
    const n = i + 1;
    const row = reporting[i];
    variables[`class_${n}_name`] = row ? row.className : '';
    variables[`class_${n}_stats`] = row ? classStatsLine(row) : '';
    variables[`class_${n}_note`] = row ? classNoteLine(row) : '';
  }

  const result: any = await base44.asServiceRole.integrations.Core.SendEmail({
    to: teacher.email,
    template_name: 'TeacherWeeklyReport',
    variables,
    category: 'transactional',
  });

  if (result && result.success === false) {
    console.log('teacherWeeklySummary send refused:', teacher.email, result.reason);
    return false;
  }
  return true;
}