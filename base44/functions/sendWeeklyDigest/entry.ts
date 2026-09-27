import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { isPlatformAuthorized } from "../../shared/functionAuth.ts";

// Sends a weekly reading digest email. Called by a scheduled workflow
// (platform-authenticated) or manually by an admin.
// - { userId: "all" } or {} → sends to every user with an email.
// - { userId: "<id>" } → sends to a single user.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const authorized = await isPlatformAuthorized(req, base44);
    if (!authorized) return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const userId = body.userId;

    // "all" mode: list every user and send a digest to each.
    if (!userId || userId === 'all') {
      const users = await base44.asServiceRole.entities.User.list();
      const results = [];
      for (const u of users || []) {
        if (!u.email) continue;
        try {
          const r = await sendDigestToUser(base44, u);
          results.push({ email: u.email, ok: true, ...r.stats });
        } catch (err) {
          results.push({ email: u.email, ok: false, error: err.message });
        }
      }
      return Response.json({ ok: true, sent: results.length, results });
    }

    // Single-user mode.
    const user = await base44.asServiceRole.entities.User.get(userId).catch(() => null);
    if (!user || !user.email) {
      return Response.json({ error: 'User not found or no email' }, { status: 404 });
    }
    const result = await sendDigestToUser(base44, user);
    return Response.json({ ok: true, sentTo: user.email, ...result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

// Gathers reading data for a single user and sends the digest email.
async function sendDigestToUser(base44, user) {
  const userId = user.id;

  const [finished, progress, sessions, badges, books] = await Promise.all([
    base44.asServiceRole.entities.FinishedBook.filter({ created_by_id: userId }),
    base44.asServiceRole.entities.ReadingProgress.filter({ userId }),
    base44.asServiceRole.entities.ReadingSession.filter({ userId }),
    base44.asServiceRole.entities.Badge.filter({ created_by_id: userId }),
    base44.asServiceRole.entities.Book.list("-created_date", 100),
  ]);

  const bookMap = new Map((books || []).map((b) => [b.id, b]));
  const finishedCount = (finished || []).length;
  const totalMinutes = (progress || []).reduce((s, p) => s + (p.totalReadingMin || 0), 0);
  const badgeCount = (badges || []).length;

  // Compute streak.
  const dates = new Set();
  for (const f of finished || []) {
    const d = (f.finishedDate || f.created_date || '').slice(0, 10);
    if (d) dates.add(d);
  }
  let streak = 0;
  if (dates.size > 0) {
    const today = new Date();
    const fmt = (dt) => dt.toISOString().slice(0, 10);
    let cursor = new Date(today);
    if (!dates.has(fmt(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (dates.has(fmt(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  // Upcoming sessions (next 7 days).
  const now = new Date();
  const weekEnd = new Date(now);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const upcoming = (sessions || [])
    .filter((s) => {
      const dt = new Date(s.scheduledDateTime);
      return dt >= now && dt <= weekEnd;
    })
    .sort((a, b) => new Date(a.scheduledDateTime) - new Date(b.scheduledDateTime))
    .slice(0, 5);

  // Recently finished (last 7 days).
  const recentlyFinished = (finished || [])
    .filter((f) => {
      const d = new Date(f.finishedDate || f.created_date);
      return d >= new Date(now.getTime() - 7 * 86400000);
    })
    .sort((a, b) => new Date(b.finishedDate || b.created_date) - new Date(a.finishedDate || a.created_date))
    .slice(0, 5)
    .map((f) => {
      const book = bookMap.get(f.bookId);
      return book ? book.title : null;
    })
    .filter(Boolean);

  const firstName = (user.full_name || 'there').split(' ')[0];
  const html = buildDigestHtml({
    firstName,
    finishedCount,
    streak,
    totalMinutes,
    badgeCount,
    recentlyFinished,
    upcoming,
  });

  await base44.asServiceRole.integrations.Core.SendEmail({
    to: user.email,
    subject: `Weekly Reading Digest — ${finishedCount} stories finished`,
    html,
  });

  return {
    stats: { finishedCount, streak, totalMinutes, badgeCount, upcomingCount: upcoming.length },
  };
}

function buildDigestHtml({ firstName, finishedCount, streak, totalMinutes, badgeCount, recentlyFinished, upcoming }) {
  const mins = Math.round(totalMinutes || 0);
  const timeStr = mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
  const sections = [];

  sections.push(`<h2 style="color:#1C2B2A;font-size:22px;margin:0 0 8px">Hi ${firstName},</h2>`);
  sections.push(`<p style="color:#5C6B6A;margin:0 0 24px">Here's your weekly reading summary.</p>`);

  sections.push(`<table style="width:100%;border-collapse:separate;border-spacing:8px;margin-bottom:24px">`);
  sections.push(`<tr>`);
  sections.push(statCell('Stories Finished', finishedCount));
  sections.push(statCell('Day Streak', streak));
  sections.push(statCell('Reading Time', timeStr));
  sections.push(statCell('Badges', badgeCount));
  sections.push(`</tr>`);
  sections.push(`</table>`);

  if (recentlyFinished.length > 0) {
    sections.push(`<h3 style="color:#1C2B2A;font-size:16px;margin:0 0 8px">Recently Finished</h3>`);
    sections.push(`<ul style="color:#1C2B2A;margin:0 0 20px;padding-left:20px;line-height:1.8">`);
    for (const title of recentlyFinished) {
      sections.push(`<li>${title}</li>`);
    }
    sections.push(`</ul>`);
  }

  if (upcoming.length > 0) {
    sections.push(`<h3 style="color:#1C2B2A;font-size:16px;margin:0 0 8px">Upcoming Sessions</h3>`);
    sections.push(`<ul style="color:#1C2B2A;margin:0 0 20px;padding-left:20px;line-height:1.8">`);
    for (const s of upcoming) {
      const dt = new Date(s.scheduledDateTime).toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
      sections.push(`<li>${dt} — ${s.bookTitle}</li>`);
    }
    sections.push(`</ul>`);
  }

  if (recentlyFinished.length === 0 && upcoming.length === 0) {
    sections.push(`<p style="color:#5C6B6A;font-style:italic">No new activity this week. Pick a story and keep the streak going!</p>`);
  }

  sections.push(`<hr style="border:none;border-top:1px solid #E5E3DC;margin:24px 0">`);
  sections.push(`<p style="color:#5C6B6A;font-size:13px">Visit your <a href="https://safe-haven-labs.base44.app/Progress" style="color:#2D6A6A">reading dashboard</a> to see all badges and progress.</p>`);

  return `<!DOCTYPE html><html><body style="font-family:Inter,Arial,sans-serif;background:#FAF9F5;padding:24px;margin:0">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;padding:32px">
${sections.join('\n')}
</div>
</body></html>`;
}

function statCell(label, value) {
  return `<td style="background:#F0EFE9;border-radius:12px;padding:16px 12px;text-align:center;width:25%">
    <div style="font-size:24px;font-weight:800;color:#1C2B2A">${value}</div>
    <div style="font-size:11px;color:#5C6B6A;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px">${label}</div>
  </td>`;
}