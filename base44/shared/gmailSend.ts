// One HTML email sent through the builder's own Gmail account (gmail.send
// scope). Shared by the functions that mail parents directly: the new-release
// announcement and the Sunday reading summary. One copy of the MIME building,
// so a subject with an accent or an emoji can never break either of them.

export function toBase64(str: string) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function base64Url(str: string) {
  return toBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function wrap76(b64: string) {
  return b64.replace(/(.{76})/g, '$1\r\n');
}

// A complete RFC 2822 message: the subject is always RFC 2047 encoded.
export function buildRaw({ from, to, bcc = [], subject, html }: {
  from: string;
  to: string;
  bcc?: string[];
  subject: string;
  html: string;
}) {
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    ...(bcc.length ? [`Bcc: ${bcc.join(', ')}`] : []),
    `Subject: =?UTF-8?B?${toBase64(subject)}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
  ];
  const message = `${headers.join('\r\n')}\r\n\r\n${wrap76(toBase64(html))}`;
  return base64Url(message);
}

export async function gmailSendRaw(accessToken: string, raw: string) {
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

// The connected Gmail address, used as the From line. Falls back to the address
// the caller passes when Gmail does not answer.
export async function gmailSelf(accessToken: string, fallback = '') {
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return res.ok ? (await res.json()).emailAddress : fallback;
}

// The token and From address, resolved once for a run that sends several mails.
export async function gmailConnection(base44: any, fallbackFrom = '') {
  const { accessToken } = await base44.asServiceRole.connectors.getConnection('gmail');
  const self = await gmailSelf(accessToken, fallbackFrom);
  return { accessToken, self };
}

// One message to one recipient.
export async function sendGmail(base44: any, { to, subject, html, fallbackFrom = '' }: {
  to: string;
  subject: string;
  html: string;
  fallbackFrom?: string;
}) {
  const { accessToken, self } = await gmailConnection(base44, fallbackFrom);
  const from = self || fallbackFrom || to;
  await gmailSendRaw(accessToken, buildRaw({ from, to, subject, html }));
  return { from };
}