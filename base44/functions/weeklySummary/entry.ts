import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';
import { sendGmail } from '../../shared/gmailSend.ts';
import {
  buildProfileSummary,
  weekLabel,
  weekWindowEnding,
  zonedParts,
} from '../../shared/weeklySummary.ts';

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
const SITE = 'https://accesslabsapps.com';
const LOGO = 'https://media.base44.com/images/public/6aac5b702d3cebcc19353126/e6446bb34_logo.png';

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

const esc = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// The email itself, in the site's own colours: one card per child, the week's
// numbers in words, the storybooks they finished by name, and one book to try next.
function summaryHtml({ firstName, label, children }: { firstName: string; label: string; children: any[] }) {
  const cards = children
    .map((child: any) => {
      const line = isQuietWeek(child)
        ? "A quiet week. Here's a 5-minute story to restart with."
        : statsLine(child);
      const finished = (child.finishedTitles || []).length
        ? `<div style="font-family:'Nunito',Arial,sans-serif;font-size:14px;line-height:1.6;color:#5c6a6a;margin-top:6px;">Finished this week: ${child.finishedTitles
            .map(esc)
            .join(' &middot; ')}</div>`
        : '';
      const next = child.suggestedBookTitle
        ? `<div style="font-family:'Nunito',Arial,sans-serif;font-size:14px;line-height:1.6;color:#5c6a6a;font-style:italic;margin-top:6px;">Next up: ${esc(
            child.suggestedBookTitle
          )}</div>`
        : '';
      return `<tr><td style="padding:16px 0 0;border-top:1px solid #e5e3dc;">
        <div style="font-family:'Baloo 2',Arial,sans-serif;font-size:17px;font-weight:700;color:#1c2b2b;">${esc(child.nickname)}</div>
        <div style="font-family:'Nunito',Arial,sans-serif;font-size:15px;line-height:1.6;color:#1c2b2b;margin-top:4px;">${esc(line)}</div>
        ${finished}
        ${next}
      </td></tr>`;
    })
    .join('');

  return `<div style="margin:0;padding:0;background:#faf9f5;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f5;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#ffffff;border:1px solid #e5e3dc;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#2e6b6b;padding:16px 28px;">
          <img src="${LOGO}" alt="Access Labs Apps" height="34" style="display:inline-block;vertical-align:middle;border:0;height:34px;">
          <span style="color:#ffffff;font-family:'Baloo 2',Arial,sans-serif;font-size:19px;font-weight:700;margin-left:10px;vertical-align:middle;">Access Labs Apps</span>
        </td></tr>
        <tr><td style="padding:26px 32px 0;">
          <h1 style="margin:0;font-family:'Baloo 2',Arial,sans-serif;font-size:26px;line-height:1.25;color:#1c2b2b;">This week's reading</h1>
          <p style="margin:10px 0 0;font-family:'Nunito',Arial,sans-serif;font-size:16px;line-height:1.65;color:#5c6a6a;">Hello ${esc(firstName)}, here is how the week went for ${esc(label)}.</p>
        </td></tr>
        <tr><td style="padding:8px 32px 0;">${cards}</td></tr>
        <tr><td style="padding:24px 32px 32px;">
          <a href="${DASHBOARD_URL}" style="display:inline-block;background:#2e6b6b;color:#ffffff;text-decoration:none;font-family:'Nunito',Arial,sans-serif;font-weight:700;font-size:16px;padding:14px 26px;border-radius:16px;">Open the reading dashboard</a>
          <p style="margin:16px 0 0;font-family:'Nunito',Arial,sans-serif;font-size:13px;line-height:1.65;color:#5c6a6a;">Your dashboard sits behind your PIN. Voice recordings stay inside the app, so open it there to listen together.</p>
        </td></tr>
        <tr><td style="background:#faf9f5;border-top:1px solid #e5e3dc;padding:18px 32px;font-family:'Nunito',Arial,sans-serif;font-size:12px;line-height:1.7;color:#5c6a6a;">
          You get this because you asked for a weekly reading summary. To change or stop it, open
          <a href="${SITE}/settings" style="color:#2e6b6b;text-decoration:underline;">your settings</a>.
          <br>
          <a href="${SITE}" style="color:#2e6b6b;text-decoration:underline;">accesslabsapps.com</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</div>`;
}

// Sent from the connected Gmail account, so a parent's reply reaches the author
// directly. A send that fails is logged and picked up again on the next run.
async function sendSummaryEmail(base44: any, { user, children, window }: any) {
  const lead = [...children].sort((a: any, b: any) => b.booksFinished - a.booksFinished)[0];
  const subject = lead && lead.booksFinished > 0
    ? `This week's reading: ${lead.nickname} read ${lead.booksFinished} ${lead.booksFinished === 1 ? 'book' : 'books'}`
    : "This week's reading at Access Labs Apps";
  const html = summaryHtml({
    firstName: String(user.full_name || '').split(' ')[0] || 'there',
    label: weekLabel(window),
    children,
  });

  try {
    await sendGmail(base44, { to: user.email, subject, html });
  } catch (error: any) {
    console.log('weeklySummary gmail failed:', user.email, error?.message || error);
    return false;
  }
  return true;
}