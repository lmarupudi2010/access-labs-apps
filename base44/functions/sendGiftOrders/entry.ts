import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { paidGiftPurchase, sendGiftEmail } from '../../shared/giftOrder.ts';

// Sends the gifts that are due today, and only reports one as sent when the
// email really went.
//
// Only a gift the store has confirmed as paid is ever emailed, and the payment
// is re-checked here rather than trusted from the gift's own status (which
// whoever created the record can write). A gift with no payment is marked
// failed with the reason, so the admin queue shows the truth rather than an
// optimistic "sent".
//
// Runs from the "Gift Send" workflow as its admin creator; the admin check is
// what stops anyone else calling the endpoint.
const MAX_PER_RUN = 40;

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const db = base44.asServiceRole;
    const due = (await db.entities.GiftOrder.filter({ status: 'paid' }).catch(() => []))
      .filter((gift: any) => String(gift.sendDate || '') && String(gift.sendDate) <= today())
      .slice(0, MAX_PER_RUN);
    if (!due.length) return Response.json({ ok: true, processed: 0, sent: 0, failed: 0 });

    const results: any[] = [];
    for (let i = 0; i < due.length; i += 6) {
      const batch = due.slice(i, i + 6);
      const settled = await Promise.allSettled(
        batch.map(async (gift: any) => {
          const purchase = await paidGiftPurchase(db, gift);
          if (!purchase) {
            await db.entities.GiftOrder.update(gift.id, {
              status: 'failed',
              lastError: 'no payment was received for this gift',
            });
            return { id: gift.id, sent: false, reason: 'unpaid' };
          }
          const outcome = await sendGiftEmail(db, gift);
          return { id: gift.id, sent: !!outcome.sent, reason: outcome.reason };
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