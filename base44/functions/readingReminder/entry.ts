import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';
import { buildProfileSummary } from '../../shared/weeklySummary.ts';

// The daily reading reminder a parent sets in Settings.
//
//   run — called every five minutes by the scheduled workflow. For every parent
//         whose own clock has just reached the time they chose, on one of the
//         days they chose, it emails one short reminder: each child's name,
//         their current streak and the book to read next. At most one reminder
//         per local day, and nothing at all while the parent's switch is off.
//
// The streak and the next book come from the same builder the weekly summary
// uses, so a reminder and the dashboard can never disagree. Every number comes
// from records the child's own reading produced; nothing is estimated.

const DASHBOARD_URL = 'https://www.accesslabsapps.com/dashboard';
const SETTINGS_URL = 'https://www.accesslabsapps.com/settings';
const MAX_CHILDREN = 3;
const WINDOW_MINUTES = 5;
const DAY_MS = 86400000;

type LocalClock = { day: string; weekday: number; minutes: number };

// The parent's own wall clock: which local day it is, which weekday (0 = Sunday)
// and how many minutes into that day. Falls back to the app's home timezone.
function localClock(timeZone: string): LocalClock {
  const zone = String(timeZone || '') || 'America/Chicago';
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  try {
    const parts: Record<string, string> = {};
    for (const p of new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: false,
    }).formatToParts(new Date())) {
      parts[p.type] = p.value;
    }
    if (!parts.year) throw new Error('no date parts');
    const hour = Number(parts.hour === '24' ? '0' : parts.hour);
    const weekday = names.indexOf(parts.weekday);
    return {
      day: `${parts.year}-${parts.month}-${parts.day}`,
      weekday: weekday >= 0 ? weekday : 0,
      minutes: hour * 60 + Number(parts.minute || 0),
    };
  } catch {
    const now = new Date();
    return {
      day: now.toISOString().slice(0, 10),
      weekday: now.getUTCDay(),
      minutes: now.getUTCHours() * 60 + now.getUTCMinutes(),
    };
  }
}

function shiftDay(day: string, delta: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + delta * DAY_MS).toISOString().slice(0, 10);
}

// "19:30" on the parent's clock, as minutes into the day. Anything unusable
// falls back to 19:00 so a broken value never blocks the reminder.
function parseTime(value: unknown): number {
  const m = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return 19 * 60;
  return Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2]));
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const authorized = await isPlatformAuthorized(req, base44);
    if (!authorized) return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    return await handleRun(base44, body);
  } catch (error) {
    return internalError(error, 'readingReminder');
  }
}

async function handleRun(base44: any, body: any) {
  const s = base44.asServiceRole.entities;
  const force = body.force === true;
  const only = body.userId ? String(body.userId) : '';

  const rows = await s.UserProfile.filter(only ? { userId: only } : { reminderEnabled: true });
  const targets = (rows || []).filter((r: any) => r && r.userId);

  let books: any[] | null = null;
  let userMap: Map<string, any> | null = null;
  const results: any[] = [];

  for (const settings of targets) {
    try {
      const timeZone = String(settings.timeZone || 'America/Chicago');
      const local = localClock(timeZone);

      // The schedule fires every five minutes, so a parent is caught in the
      // five minutes that follow their chosen time on one of their days.
      if (!force) {
        if (settings.reminderEnabled !== true) continue;
        const days = Array.isArray(settings.reminderDays) ? settings.reminderDays.map(Number) : [];
        if (!days.includes(local.weekday)) continue;
        const delta = local.minutes - parseTime(settings.reminderTime);
        if (delta < 0 || delta >= WINDOW_MINUTES) continue;
        if (String(settings.reminderLastSent || '') === local.day) continue;
      }

      const profiles = (await s.ReaderProfile.filter({ parentUserId: settings.userId })) || [];
      if (!profiles.length) {
        results.push({ userId: settings.userId, skipped: 'no_children' });
        continue;
      }
      if (!books) books = (await s.Book.filter({ isPublished: true })) || [];

      const window = { start: shiftDay(local.day, -6), end: local.day };
      const children: any[] = [];
      for (const profile of profiles.slice(0, MAX_CHILDREN)) {
        children.push(await buildProfileSummary(base44, { profile, window, books: books || [] }));
      }

      if (!userMap) {
        const users = await s.User.list();
        userMap = new Map<string, any>((users || []).map((u: any) => [u.id, u]));
      }
      const user = userMap.get(settings.userId);
      if (!user?.email) {
        results.push({ userId: settings.userId, emailed: false, reason: 'no_email' });
        continue;
      }

      const sent = await sendReminderEmail(base44, {
        user,
        children,
        more: Math.max(0, profiles.length - MAX_CHILDREN),
      });
      if (sent) await s.UserProfile.update(settings.id, { reminderLastSent: local.day });
      results.push({ userId: settings.userId, children: children.length, emailed: !!sent });
    } catch (err: any) {
      console.log('readingReminder failed for parent', settings.userId, err?.message || err);
      results.push({ userId: settings.userId, error: err?.message || 'failed' });
    }
  }

  return Response.json({ ok: true, checked: targets.length, results });
}

function streakLine(child: any): string {
  const streak = Number(child?.streak) || 0;
  return streak >= 1 ? `${streak}-day streak` : 'A fresh start today';
}

async function sendReminderEmail(base44: any, { user, children, more }: any) {
  const variables: Record<string, string> = {
    first_name: String(user.full_name || '').split(' ')[0] || 'there',
    dashboard_url: DASHBOARD_URL,
    settings_url: SETTINGS_URL,
    more_readers:
      more > 0 ? `Plus ${more} more ${more === 1 ? 'reader' : 'readers'} in your dashboard.` : '',
  };

  for (let i = 0; i < MAX_CHILDREN; i += 1) {
    const child = children[i];
    const n = i + 1;
    variables[`child_${n}_line`] = child ? `${child.nickname} \u00b7 ${streakLine(child)}` : '';
    variables[`child_${n}_next`] = !child
      ? ''
      : child.suggestedBookTitle
      ? `Next up: ${child.suggestedBookTitle}`
      : 'Pick a story together tonight.';
  }

  const lead = children[0];
  const leadStreak = Number(lead?.streak) || 0;
  variables.subject_line = !lead
    ? 'Your reading reminder'
    : leadStreak >= 2
    ? `${lead.nickname}'s ${leadStreak}-day streak`
    : `Reading time for ${lead.nickname}`;
  variables.preview_line = children
    .map((c: any) => `${c.nickname}: ${streakLine(c).toLowerCase()}`)
    .join(' \u00b7 ');

  const result: any = await base44.asServiceRole.integrations.Core.SendEmail({
    to: user.email,
    template_name: 'ReadingReminder',
    variables,
    category: 'marketing',
  });

  if (result && result.success === false) {
    console.log('readingReminder send refused:', user.email, result.reason);
    return false;
  }
  return true;
}