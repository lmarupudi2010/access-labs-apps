import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';
import { internalError } from '../../shared/internalError.ts';
import { zonedParts } from '../../shared/weeklySummary.ts';

// The daily reading nudge the "Reading Reminder" workflow calls.
//
//   run — for every parent whose own local clock says 6pm and whose family has
//         not read yet that day, email one reminder covering all their
//         children. Admin only (the scheduled workflow and the admin
//         dashboard), like the other maintenance functions.
//
// The hourly schedule is what makes it land at 6pm in each zone rather than at
// one fixed UTC hour, so a reminder never arrives in the middle of a night.
// Parents who switched reading emails off in their account settings are left
// alone. `force` skips both gates (an admin re-send), `dryRun` reports who
// would be emailed without sending anything.

const REMINDER_HOUR = 18;
const DASHBOARD_URL = 'https://accesslabsapps.com/dashboard';
const DAY_MS = 24 * 60 * 60 * 1000;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const authorized = await isPlatformAuthorized(req, base44);
    if (!authorized) return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'run');
    if (action !== 'run') return Response.json({ error: 'Unknown action' }, { status: 400 });

    const force = body.force === true;
    const dryRun = body.dryRun === true;
    const only = body.userId ? String(body.userId) : '';
    const s = base44.asServiceRole.entities;

    const [allProfiles, settingsRows, recentActivity] = await Promise.all([
      s.ReaderProfile.list('-created_date', 2000),
      s.UserProfile.list('-created_date', 2000),
      s.ReadingActivity.filter(
        { day: { $gte: new Date(Date.now() - 2 * DAY_MS).toISOString().slice(0, 10) } },
        '-created_date',
        5000
      ),
    ]);

    const profiles = Array.isArray(allProfiles) ? allProfiles : [];
    const settingsByUser = new Map(
      (Array.isArray(settingsRows) ? settingsRows : []).map((row) => [row.userId, row])
    );
    // Which days each family has actually read on, so "read today" is one lookup.
    const readDays = new Map();
    for (const row of Array.isArray(recentActivity) ? recentActivity : []) {
      if (!(Number(row.minutes) > 0)) continue;
      if (!readDays.has(row.userId)) readDays.set(row.userId, new Set());
      readDays.get(row.userId).add(row.day);
    }

    const parentIds = Array.from(new Set(profiles.map((p) => p.parentUserId).filter(Boolean)));
    const targets = only ? [only] : parentIds;

    const due = [];
    const results = [];
    for (const parentUserId of targets) {
      const children = profiles.filter((p) => p.parentUserId === parentUserId);
      if (!children.length) {
        results.push({ parentUserId, skipped: 'no_profiles' });
        continue;
      }
      const settings = settingsByUser.get(parentUserId) || null;
      const local = zonedParts(String(settings?.timeZone || 'America/Chicago'));
      if (!force && local.hour !== REMINDER_HOUR) {
        results.push({ parentUserId, skipped: 'not_due' });
        continue;
      }
      if (settings && settings.summaryEmailEnabled === false) {
        results.push({ parentUserId, skipped: 'email_off' });
        continue;
      }
      if (!force && readDays.get(parentUserId)?.has(local.day)) {
        results.push({ parentUserId, skipped: 'already_read' });
        continue;
      }
      const names = children.map((p) => String(p.nickname || '').trim()).filter(Boolean);
      const goals = children.map((p) => Number(p.dailyGoalMinutes) || 0).filter((n) => n > 0);
      due.push({
        parentUserId,
        childNames: joinNames(names),
        goalMinutes: goals.length ? Math.max(...goals) : 15,
      });
    }

    if (!due.length) {
      console.log('readingReminder: nobody due', { targets: targets.length, results });
      return Response.json({ due: 0, sent: 0, dryRun, results });
    }

    const users = await s.User.list('-created_date', 2000);
    const userMap = new Map((Array.isArray(users) ? users : []).map((u) => [u.id, u]));

    const sends = [];
    for (const entry of due) {
      const parent = userMap.get(entry.parentUserId);
      if (!parent?.email) {
        results.push({ parentUserId: entry.parentUserId, skipped: 'no_email' });
        continue;
      }
      sends.push({ ...entry, email: String(parent.email), firstName: String(parent.full_name || '').split(' ')[0] || 'there' });
    }

    if (dryRun) {
      return Response.json({
        due: sends.length,
        sent: 0,
        dryRun: true,
        wouldEmail: sends.map((entry) => entry.email),
        results,
      });
    }

    // Batches of six: the worker holds a limited number of connections.
    const sent = [];
    for (let i = 0; i < sends.length; i += 6) {
      const batch = sends.slice(i, i + 6);
      const settled = await Promise.allSettled(
        batch.map(async (entry) => {
          const res = await base44.asServiceRole.integrations.Core.SendEmail({
            to: entry.email,
            template_name: 'ReadingReminder',
            variables: {
              first_name: entry.firstName,
              child_names: entry.childNames,
              goal_minutes: entry.goalMinutes,
              dashboard_url: DASHBOARD_URL,
            },
          });
          return { to: entry.email, sent: !!(res && res.success !== false), result: res };
        })
      );
      for (const item of settled) {
        sent.push(item.status === 'fulfilled' ? item.value : { sent: false, error: String(item.reason) });
      }
    }

    console.log('readingReminder: done', { due: sends.length, sent });
    return Response.json({ due: sends.length, sent: sent.filter((r) => r.sent).length, results: [...results, ...sent] });
  } catch (error) {
    return internalError(error, 'readingReminder');
  }
}

// "Aarav", "Aarav and Meera", "Aarav, Meera and Riya".
function joinNames(names) {
  const list = names.filter(Boolean);
  if (!list.length) return 'your reader';
  if (list.length === 1) return list[0];
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}