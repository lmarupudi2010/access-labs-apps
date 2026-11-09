import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';
import { buildProfileSummary, weekWindowEnding, zonedParts } from '../../shared/weeklySummary.ts';

// The week in words for the parent: on screen and by email.
//
//   current — the "This week" card. Builds the last seven days live for the
//             signed-in parent's child profiles.
//   run     — the Sunday 6pm job. For every parent whose own local clock says
//             Sunday 18:00 it writes a WeeklySummary per child profile and
//             emails one message covering all their children. Admin only
//             (the scheduled workflow and the admin dashboard).
//
// Minutes come from ReadingActivity, checks from QuizResult, finished stories
// from FinishedBook, recordings from UserBookRecording. Nothing is estimated.

const DASHBOARD_URL = 'https://www.accesslabsapps.com/Dashboard';
const MAX_SLOTS = 4;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'current');

    if (action === 'current') return await handleCurrent(base44, body);
    if (action === 'run') {
      const authorized = await isPlatformAuthorized(req, base44);
      if (!authorized) return Response.json({ error: 'Forbidden' }, { status: 403 });
      return await handleRun(base44, body);
    }
    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return internalError(error, 'weeklySummary');
  }
}

async function handleCurrent(base44: any, body: any) {
  const user = await base44.auth
    .me()
    .catch((e: any) => (e.status === 401 ? null : Promise.reject(e)));
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const local = zonedParts(String(body.timeZone || ''), new Date());
  const window = weekWindowEnding(local.day);

  const [profiles, books] = await Promise.all([
    base44.asServiceRole.entities.ReaderProfile.filter({ parentUserId: user.id }),
    base44.asServiceRole.entities.Book.filter({ isPublished: true }),
  ]);

  const children = [];
  for (const profile of profiles || []) {
    children.push(await buildProfileSummary(base44, { profile, window, books }));
  }

  return Response.json({ weekStart: window.start, weekEnd: window.end, children });
}

async function handleRun(base44: any, body: any) {
  const force = body.force === true;
  const only = body.userId ? String(body.userId) : '';
  const s = base44.asServiceRole.entities;

  const allProfiles = await s.ReaderProfile.list();
  const parentIds = Array.from(
    new Set<string>((allProfiles || []).map((p: any) => p.parentUserId).filter(Boolean))
  );
  const targets = only ? [only] : parentIds;

  // The hourly schedule mostly finds nobody at 6pm, so the book list and the
  // user list are only read once a parent actually passes the time gate.
  let books: any[] | null = null;
  let userMap: Map<string, any> | null = null;

  const results = [];
  for (const parentUserId of targets) {
    try {
      const settingsRows = await s.UserProfile.filter({ userId: parentUserId });
      const settings = (settingsRows || [])[0] || null;
      const timeZone = String(settings?.timeZone || 'America/Chicago');
      const local = zonedParts(timeZone);

      // Sunday 6pm on the parent's own clock. The schedule fires hourly, so
      // each zone is caught exactly once in that hour.
      if (!force && !(local.weekday === 'Sun' && local.hour === 18)) continue;

      const window = weekWindowEnding(local.day);
      const existing = await s.WeeklySummary.filter({ parentUserId, weekStart: window.start });
      if (!force && (existing || []).length > 0) {
        results.push({ parentUserId, skipped: 'already_generated' });
        continue;
      }

      const profiles = (await s.ReaderProfile.filter({ parentUserId })) || [];
      if (!profiles.length) continue;
      if (!books) books = await s.Book.filter({ isPublished: true });

      if ((existing || []).length && force) {
        await s.WeeklySummary.deleteMany({ parentUserId, weekStart: window.start });
      }

      const children = [];
      for (const profile of profiles) {
        const summary = await buildProfileSummary(base44, { profile, window, books: books || [] });
        const saved = await s.WeeklySummary.create({
          parentUserId,
          profileId: summary.profileId,
          nickname: summary.nickname,
          weekStart: window.start,
          weekEnd: window.end,
          booksFinished: summary.booksFinished,
          minutesRead: summary.minutesRead,
          questionsAnswered: summary.questionsAnswered,
          questionsCorrect: summary.questionsCorrect,
          correctPct: summary.correctPct,
          recordings: summary.recordings,
          streak: summary.streak,
          suggestedBookId: summary.suggestedBookId,
          suggestedBookTitle: summary.suggestedBookTitle,
          suggestedBookSlug: summary.suggestedBookSlug,
        });
        children.push({ ...summary, summaryId: saved?.id });
      }

      // The parent's own switch: off stops the email, weekly or monthly sets
      // how often. The summary itself is still written for the dashboard.
      const emailOn = settings ? settings.summaryEmailEnabled !== false : true;
      const frequency = settings?.summaryFrequency === 'monthly' ? 'monthly' : 'weekly';
      if (!emailOn) {
        results.push({ parentUserId, generated: children.length, emailed: false, reason: 'email_off' });
        continue;
      }
      if (frequency === 'monthly' && !force && local.dayOfMonth > 7) {
        results.push({ parentUserId, generated: children.length, emailed: false, reason: 'monthly' });
        continue;
      }

      if (!userMap) {
        const users = await s.User.list();
        userMap = new Map<string, any>((users || []).map((u: any) => [u.id, u]));
      }
      const user = userMap.get(parentUserId);
      if (!user?.email) {
        results.push({ parentUserId, generated: children.length, emailed: false, reason: 'no_email' });
        continue;
      }

      const sent = await sendSummaryEmail(base44, { user, children, window });
      if (sent) {
        const at = new Date().toISOString();
        await Promise.all(
          children
            .filter((c) => c.summaryId)
            .map((c) => s.WeeklySummary.update(c.summaryId, { emailedAt: at }))
        );
      }
      results.push({ parentUserId, generated: children.length, emailed: !!sent });
    } catch (err: any) {
      console.log('weeklySummary failed for parent', parentUserId, err?.message || err);
      results.push({ parentUserId, error: err?.message || 'failed' });
    }
  }

  return Response.json({ ok: true, checked: targets.length, results });
}

function statsLine(child: any) {
  const parts: string[] = [];
  parts.push(`${child.booksFinished} ${child.booksFinished === 1 ? 'book' : 'books'} finished`);
  if (child.minutesRead > 0) parts.push(`${child.minutesRead} min read`);
  if (child.questionsAnswered > 0) {
    parts.push(
      `${child.questionsCorrect} of ${child.questionsAnswered} questions right (${child.correctPct}%)`
    );
  }
  if (child.recordings > 0) {
    parts.push(`${child.recordings} voice ${child.recordings === 1 ? 'recording' : 'recordings'}`);
  }
  if (child.streak > 1) parts.push(`${child.streak}-day streak`);
  return parts.join(' · ');
}

function isQuietWeek(child: any) {
  return (
    child.booksFinished === 0 &&
    child.minutesRead === 0 &&
    child.questionsAnswered === 0 &&
    child.recordings === 0
  );
}

function weekLabel(window: { start: string; end: string }) {
  const start = new Date(`${window.start}T12:00:00Z`);
  const end = new Date(`${window.end}T12:00:00Z`);
  const month = (d: Date) => d.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  if (month(start) === month(end)) {
    return `${start.getUTCDate()}–${end.getUTCDate()} ${month(end)}`;
  }
  return `${start.getUTCDate()} ${month(start)} – ${end.getUTCDate()} ${month(end)}`;
}

async function sendSummaryEmail(base44: any, { user, children, window }: any) {
  const variables: Record<string, string> = {
    first_name: String(user.full_name || '').split(' ')[0] || 'there',
    week_label: weekLabel(window),
    dashboard_url: DASHBOARD_URL,
  };

  for (let i = 0; i < MAX_SLOTS; i += 1) {
    const child = children[i];
    const n = i + 1;
    if (!child) {
      variables[`child_${n}_name`] = '';
      variables[`child_${n}_stats`] = '';
      variables[`child_${n}_next`] = '';
      continue;
    }
    variables[`child_${n}_name`] = child.nickname;
    variables[`child_${n}_stats`] = isQuietWeek(child)
      ? "A quiet week. Here's a 5-minute story to restart with."
      : statsLine(child);
    variables[`child_${n}_next`] = child.suggestedBookTitle
      ? `Next up: ${child.suggestedBookTitle}`
      : '';
  }

  const lead = [...children].sort((a: any, b: any) => b.booksFinished - a.booksFinished)[0];
  variables.subject_nickname = lead ? lead.nickname : 'your reader';
  variables.subject_books = lead
    ? `${lead.booksFinished} ${lead.booksFinished === 1 ? 'book' : 'books'}`
    : '0 books';
  variables.preview_line = children
    .map((c: any) =>
      `${c.nickname}: ${
        c.booksFinished > 0
          ? `${c.booksFinished} ${c.booksFinished === 1 ? 'book' : 'books'}`
          : 'a quiet week'
      }`
    )
    .join(' · ');

  const result: any = await base44.asServiceRole.integrations.Core.SendEmail({
    to: user.email,
    template_name: 'WeeklySummary',
    variables,
    category: 'marketing',
  });

  if (result && result.success === false) {
    console.log('weeklySummary send refused:', user.email, result.reason);
    return false;
  }
  return true;
}