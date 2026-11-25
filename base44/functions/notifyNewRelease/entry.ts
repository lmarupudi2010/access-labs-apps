import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from '../../shared/internalError.ts';

// Emails the parent list when a book or printable goes live.
//
// Called by the "New Book Announcement" and "New Printable Announcement"
// workflows the moment an admin flips `isPublished` to true, and by an admin
// from the site for a test send. The mail is sent through the builder's own
// Gmail account (gmail.send scope) to the confirmed newsletter list, in BCC
// batches so no parent sees another parent's address.

const SITE = 'https://accesslabsapps.com';
const LOGO = 'https://media.base44.com/images/public/6aac5b702d3cebcc19353126/e6446bb34_logo.png';
const BATCH = 40;
const MAX_RECIPIENTS = 500;

// --- helpers ---------------------------------------------------------------

function toBase64(str: string) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function base64Url(str: string) {
  return toBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function wrap76(b64: string) {
  return b64.replace(/(.{76})/g, '$1\r\n');
}

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function plainText(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// --- the email itself ------------------------------------------------------

function emailHtml({ heading, sub, imageUrl, imageAlt, cta, ctaUrl, facts }: {
  heading: string;
  sub: string;
  imageUrl?: string;
  imageAlt?: string;
  cta: string;
  ctaUrl: string;
  facts?: string[];
}) {
  const hero = imageUrl
    ? `<tr><td align="center" style="padding:24px 32px 0;">
         <img src="${esc(imageUrl)}" alt="${esc(imageAlt || '')}" width="260" style="display:block;width:260px;max-width:100%;height:auto;border-radius:12px;border:1px solid #e5e3dc;">
       </td></tr>`
    : '';
  const factLine = facts && facts.length
    ? `<p style="margin:12px 0 0;font-size:14px;line-height:1.6;color:#5c6a6a;">${facts.map(esc).join(' &middot; ')}</p>`
    : '';

  return `<div style="margin:0;padding:0;background:#faf9f5;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f5;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#ffffff;border:1px solid #e5e3dc;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#2e6b6b;padding:16px 28px;">
          <img src="${LOGO}" alt="Access Labs Apps" height="34" style="display:inline-block;vertical-align:middle;border:0;height:34px;">
          <span style="color:#ffffff;font-family:'Baloo 2',Arial,sans-serif;font-size:19px;font-weight:700;margin-left:10px;vertical-align:middle;">Access Labs Apps</span>
        </td></tr>
        ${hero}
        <tr><td style="padding:26px 32px 0;">
          <h1 style="margin:0;font-family:'Baloo 2',Arial,sans-serif;font-size:26px;line-height:1.25;color:#1c2b2b;">${esc(heading)}</h1>
          <p style="margin:10px 0 0;font-family:'Nunito',Arial,sans-serif;font-size:16px;line-height:1.65;color:#5c6a6a;">${esc(sub)}</p>
          ${factLine}
        </td></tr>
        <tr><td style="padding:24px 32px 32px;">
          <a href="${esc(ctaUrl)}" style="display:inline-block;background:#2e6b6b;color:#ffffff;text-decoration:none;font-family:'Nunito',Arial,sans-serif;font-weight:700;font-size:16px;padding:14px 26px;border-radius:16px;">${esc(cta)}</a>
        </td></tr>
        <tr><td style="background:#faf9f5;border-top:1px solid #e5e3dc;padding:18px 32px;font-family:'Nunito',Arial,sans-serif;font-size:12px;line-height:1.7;color:#5c6a6a;">
          You are getting this because you joined the Access Labs Apps newsletter. To stop new-release emails, just reply to this message with the word stop.
          <br>
          <a href="${SITE}" style="color:#2e6b6b;text-decoration:underline;">accesslabsapps.com</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</div>`;
}

// --- recipients ------------------------------------------------------------

async function confirmedEmails(base44: any) {
  const out = new Set<string>();
  const res: any = await base44.asServiceRole.entities.NewsletterSubscriber.filter(
    { status: 'confirmed' },
    { limit: MAX_RECIPIENTS }
  );
  const items = Array.isArray(res) ? res : (res && res.items) || [];
  for (const row of items) {
    const email = String(row && row.email ? row.email : '').trim().toLowerCase();
    if (email.includes('@')) out.add(email);
    if (out.size >= MAX_RECIPIENTS) break;
  }
  return [...out];
}

// --- gmail -----------------------------------------------------------------

function buildRaw(self: string, bcc: string[], subject: string, html: string) {
  const headers = [
    `From: ${self}`,
    `To: ${self}`,
    `Bcc: ${bcc.join(', ')}`,
    `Subject: =?UTF-8?B?${toBase64(subject)}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
  ];
  const message = `${headers.join('\r\n')}\r\n\r\n${wrap76(toBase64(html))}`;
  return base64Url(message);
}

async function gmailSend(accessToken: string, raw: string) {
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    throw new Error(`Gmail send failed (${res.status}) ${detail}`);
  }
  return await res.json();
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden — admin only' }, { status: 403 });

    const body = (await req.json().catch(() => ({}))) || {};
    const kind = body.kind === 'printable' ? 'printable' : 'book';
    const id = String(body.id || '').trim();
    if (!id) return Response.json({ error: 'id is required' }, { status: 400 });

    const record =
      kind === 'book'
        ? await base44.asServiceRole.entities.Book.get(id).catch(() => null)
        : await base44.asServiceRole.entities.Printable.get(id).catch(() => null);
    if (!record) return Response.json({ error: 'record not found' }, { status: 404 });
    if (record.isPublished !== true) {
      return Response.json({ ok: true, sent: 0, skipped: 'not published' });
    }

    const pageUrl =
      kind === 'book'
        ? `${SITE}/books/${record.slug || ''}`
        : `${SITE}/printables/${record.slug || ''}`;

    const html =
      kind === 'book'
        ? emailHtml({
            heading: `${record.title} is here`,
            sub: record.short_description || record.description || 'A new story is ready to read together.',
            imageUrl: record.coverImageUrl,
            imageAlt: record.title,
            cta: 'Open the book',
            ctaUrl: pageUrl,
            facts: [record.ageRange, record.readingLevel].filter(Boolean),
          })
        : emailHtml({
            heading: `New printable: ${record.title}`,
            sub: record.description || 'A new sheet is ready to print.',
            imageUrl: record.imageUrl,
            imageAlt: record.title,
            cta: 'Get the printable',
            ctaUrl: pageUrl,
            facts: [record.ageRange, record.category].filter(Boolean),
          });

    const subject = kind === 'book' ? `New story: ${record.title}` : `New printable: ${record.title}`;

    // A test send goes only to the admin who asked for it.
    const testTo = String(body.testEmail || '').trim().toLowerCase();
    const recipients =
      testTo && testTo === String(user.email || '').toLowerCase()
        ? [testTo]
        : await confirmedEmails(base44);

    if (!recipients.length) {
      return Response.json({ ok: true, sent: 0, reason: 'no confirmed subscribers' });
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('gmail');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const profileRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', { headers: auth });
    const self = profileRes.ok
      ? (await profileRes.json()).emailAddress
      : String(user.email || '');

    let sent = 0;
    const failures: string[] = [];
    for (let i = 0; i < recipients.length; i += BATCH) {
      const batch = recipients.slice(i, i + BATCH);
      try {
        await gmailSend(accessToken, buildRaw(self, batch, subject, html));
        sent += batch.length;
      } catch (e) {
        failures.push(String(e && e.message ? e.message : e));
      }
    }

    console.log('notifyNewRelease', { kind, id, title: record.title, sent, failures: failures.length });
    return Response.json({
      ok: failures.length === 0,
      kind,
      title: record.title,
      subject,
      sent,
      total: recipients.length,
      failures,
      preview: plainText(html).slice(0, 200),
    });
  } catch (error) {
    return internalError(error, 'notifyNewRelease');
  }
}