import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { secrets } from 'base44:runtime';
import { safeCheckoutUrl } from '../../shared/safeRedirectUrl.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;
    if (!bookId) return Response.json({ error: 'bookId required' }, { status: 400 });
    const book = await base44.entities.Book.get(bookId);
    if (!book || !book.isPublished) return Response.json({ error: 'Book not found' }, { status: 404 });
    if (book.isFree) return Response.json({ error: 'This book is free — no purchase needed' }, { status: 400 });
    const price = Math.round((book.price || 0) * 100);
    if (price <= 0) return Response.json({ error: 'Book price not set' }, { status: 400 });

    const STRIPE_SECRET_KEY = secrets.get('STRIPE_SECRET_KEY');
    if (!STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe is not configured yet' }, { status: 500 });
    const currency = (secrets.get('STRIPE_CURRENCY') || 'inr').toLowerCase();
    const origin = new URL(req.url).origin;
    const successUrl = safeCheckoutUrl(body.successUrl, `${origin}/Catalog/Books/${bookId}?paid=1`, origin);
    const cancelUrl = safeCheckoutUrl(body.cancelUrl, `${origin}/Catalog/Books/${bookId}`, origin);

    const params = new URLSearchParams();
    params.append('payment_method_types[]', 'card');
    params.append('line_items[0][price_data][currency]', currency);
    params.append('line_items[0][price_data][unit_amount]', String(price));
    params.append('line_items[0][price_data][product_data][name]', book.title);
    params.append('line_items[0][quantity]', '1');
    params.append('mode', 'payment');
    params.append('success_url', successUrl);
    params.append('cancel_url', cancelUrl);
    params.append('metadata[userId]', user.id);
    params.append('metadata[bookId]', bookId);
    params.append('metadata[type]', 'book_purchase');
    if (user.email) params.append('customer_email', user.email);

    const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
    });
    const session = await resp.json();
    if (!resp.ok) return Response.json({ error: (session.error && session.error.message) || 'Stripe error' }, { status: 502 });
    return Response.json({ url: session.url });
  } catch (error) {
    return internalError(error, "createBookCheckout");
  }
}