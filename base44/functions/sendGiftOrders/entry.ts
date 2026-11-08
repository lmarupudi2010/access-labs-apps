import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';

// Sends the gifts that are due today, and only reports one as sent when the
// email really went. A gift whose send fails is kept with status "failed" and
// the reason, so the admin queue shows the truth rather than an optimistic
// "sent".
//
// Runs from the "Gift Send" workflow as its admin creator; the admin check is
// what stops anyone else calling the endpoint.
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const APP_URL = 'https://accesslabsapps.com';
const MAX_PER_RUN = 40;

function today() {
  return new Date().toISOString().slice(0, 10);
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const db = base44.asServiceRole;
    const due = (await db.entities.GiftOrder.filter({ status: 'scheduled' }).catch(() => []))
      .filter((gift: any) => String(gift.sendDate || '') && String(gift.sendDate) <= today())
      .slice(0, MAX_PER_RUN);
    if (!due.length) return Response.json({ ok: true, processed: 0, sent: 0, failed: 0 });

    const results: any[] = [];
    for (let i = 0; i < due.length; i += 6) {
      const batch = due.slice(i, i + 6);
      const settled = await Promise.allSettled(
        batch.map(async (gift: any) => {
          const to = String(gift.recipientEmail || '').trim();
          if (!EMAIL.test(to)) {
            await db.entities.GiftOrder.update(gift.id, {
              status: 'failed',
              lastError: 'the recipient address is not a valid email',
            });
            return { id: gift.id, sent: false, reason: 'invalid recipient' };
          }

          const book = await db.entities.Book.get(gift.bookId).catch(() => null);
          const title = String(book?.title || gift.bookTitle || 'a children’s book');
          const path = book?.slug ? `/books/${book.slug}` : '';
          const message = String(gift.giftMessage || '').trim();
          const text = [
            `Someone has sent you a book from Access Labs Apps: ${title}.`,
            message ? `\nTheir message:\n${message}\n` : '',
            path ? `Open the book: ${APP_URL}${path}` : `Browse the library: ${APP_URL}/books`,
            '',
            'A gift is a nudge to read together. Access Labs Apps',
          ]
            .filter(Boolean)
            .join('\n');
          const html = `<div style="font-family:Nunito,Arial,sans-serif;color:#1c2b2b;line-height:1.6">
  <p>A book has been sent to you from Access Labs Apps:</p>
  <p style="font-family:'Baloo 2',Arial,sans-serif;font-size:22px;color:#2e6b6b;margin:12px 0">${escapeHtml(title)}</p>
  ${message ? `<blockquote style="border-left:3px solid #e9a23b;margin:16px 0;padding:8px 0 8px 14px;color:#1c2b2b">${escapeHtml(message).replace(/\n/g, '<br/>')}</blockquote>` : ''}
  <p><a href="${path ? APP_URL + path : APP_URL + '/books'}" style="display:inline-block;background:#2e6b6b;color:#ffffff;padding:12px 22px;border-radius:16px;text-decoration:none;font-weight:700">Open the book</a></p>
  <p style="color:#5c6a6a;font-size:14px">Access Labs Apps</p>
</div>`;

          const res = await db.integrations.Core.SendEmail({
            to,
            subject: `A gift book for you: ${title}`,
            text,
            html,
            category: 'transactional',
          });
          if (res && res.success === false) {
            await db.entities.GiftOrder.update(gift.id, {
              status: 'failed',
              lastError: String(res.reason || res.message || 'the email was refused'),
            });
            return { id: gift.id, sent: false, reason: res.reason || 'refused' };
          }
          await db.entities.GiftOrder.update(gift.id, {
            status: 'sent',
            sentAt: new Date().toISOString(),
            lastError: '',
          });
          return { id: gift.id, sent: true };
        })
      );
      settled.forEach((entry, index) => {
        if (entry.status === 'fulfilled') {
          results.push(entry.value);
        } else {
          const gift = batch[index];
          console.error('gift send failed', gift.id, entry.reason?.message);
          results.push({ id: gift.id, sent: false, reason: entry.reason?.message || 'failed' });
        }
      });
    }

    const sent = results.filter((r) => r.sent).length;
    console.log('sendGiftOrders', { processed: results.length, sent, failed: results.length - sent });
    return Response.json({ ok: true, processed: results.length, sent, failed: results.length - sent, results });
  } catch (error) {
    console.error('sendGiftOrders failed', error);
    return internalError(error, 'sendGiftOrders');
  }
}