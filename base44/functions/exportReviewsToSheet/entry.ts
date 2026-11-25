import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';

// Export every parent review and rating into one Google Sheet the owner keeps.
//
// The sheet is created on the first export ("Access Labs Apps — Parent Reviews")
// and remembered on the ReviewSheet record, so each later export rewrites the
// same file instead of making a new one. The whole sheet is cleared and written
// again on every run, so it always mirrors the reviews in the app exactly —
// no duplicates, and an edited or deleted review disappears from the sheet too.
//
// Admin only: reviews are moderation data and the sheet lives in the owner's
// own Google account.

const SHEET_TITLE = 'Access Labs Apps — Parent Reviews';
const SHEET_NAME = 'Reviews';
const MAX_REVIEWS = 5000;
const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

const HEADER = [
  'Submitted',
  'Book',
  'Rating',
  'Reviewer',
  'Title',
  'Review',
  'Reading tip',
  'Status',
  'Verified reader',
  'Verified purchase',
  'Type',
  'Review ID',
];

// A review's date as a person reads it in the sheet (owner's own time zone).
function stamp(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

async function fetchAll(base44, entity, query, fields, cap) {
  const out = [];
  let cursor;
  for (let page = 0; page < 20 && out.length < cap; page++) {
    const result = await base44.asServiceRole.entities[entity].filter(query, {
      sort: '-created_date',
      limit: 500,
      fields,
      ...(cursor ? { cursor } : {}),
    });
    const items = result?.items || [];
    out.push(...items);
    if (!result?.has_more || !result?.next_cursor || items.length === 0) break;
    cursor = result.next_cursor;
  }
  return out.slice(0, cap);
}

async function sheets(path, accessToken, init = {}) {
  const res = await fetch(`${SHEETS_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const err = new Error(body?.error?.message || `Google Sheets returned ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return body;
}

async function createSpreadsheet(accessToken) {
  return sheets('', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: SHEET_TITLE },
      sheets: [{ properties: { title: SHEET_NAME } }],
    }),
  });
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden — admin only' }, { status: 403 });

    let accessToken;
    try {
      ({ accessToken } = await base44.asServiceRole.connectors.getConnection('googlesheets'));
    } catch (e) {
      return Response.json(
        {
          error: 'Google Sheets is not connected yet. Approve the Google Sheets connection in the chat to finish setup.',
          needsConnection: true,
        },
        { status: 409 }
      );
    }

    const reviews = await fetchAll(
      base44,
      'Review',
      {},
      [
        'id', 'targetType', 'targetId', 'rating', 'reviewerName', 'title', 'body',
        'readingTip', 'status', 'isApproved', 'is_verified', 'verified_purchase', 'created_date',
      ],
      MAX_REVIEWS
    );

    const bookIds = [...new Set(reviews.filter((r) => r.targetType === 'Book' && r.targetId).map((r) => r.targetId))];
    const bookTitles = {};
    if (bookIds.length) {
      const books = await fetchAll(base44, 'Book', { id: { $in: bookIds } }, ['id', 'title'], bookIds.length);
      books.forEach((b) => {
        bookTitles[b.id] = b.title || '';
      });
    }

    const values = [HEADER];
    reviews.forEach((r) => {
      const status = r.status || (r.isApproved ? 'approved' : 'pending');
      values.push([
        stamp(r.created_date),
        bookTitles[r.targetId] || '',
        typeof r.rating === 'number' ? r.rating : '',
        r.reviewerName || '',
        r.title || '',
        r.body || '',
        r.readingTip || '',
        status,
        r.is_verified ? 'yes' : '',
        r.verified_purchase ? 'yes' : '',
        r.targetType || '',
        r.id,
      ]);
    });

    // Reuse the sheet the first export made; make one if there is none (or if
    // that sheet has since been deleted in Google Drive).
    const existing = await base44.asServiceRole.entities.ReviewSheet.list('-created_date', 1).catch(() => []);
    let sheet = existing && existing[0] ? existing[0] : null;
    let spreadsheetId = sheet?.spreadsheetId || '';
    let spreadsheetUrl = sheet?.spreadsheetUrl || '';

    if (spreadsheetId) {
      try {
        await sheets(`/${spreadsheetId}/values/${encodeURIComponent(`${SHEET_NAME}!A:Z`)}:clear`, accessToken, {
          method: 'POST',
          body: JSON.stringify({}),
        });
      } catch (e) {
        if (e.status !== 404) throw e;
        spreadsheetId = '';
      }
    }
    if (!spreadsheetId) {
      const created = await createSpreadsheet(accessToken);
      spreadsheetId = created.spreadsheetId;
      spreadsheetUrl = created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
    }

    await sheets(
      `/${spreadsheetId}/values/${encodeURIComponent(`${SHEET_NAME}!A1`)}?valueInputOption=RAW`,
      accessToken,
      { method: 'PUT', body: JSON.stringify({ values }) }
    );

    const patch = {
      spreadsheetId,
      spreadsheetUrl,
      lastExportedAt: new Date().toISOString(),
      rowCount: reviews.length,
    };
    if (sheet?.id) await base44.asServiceRole.entities.ReviewSheet.update(sheet.id, patch);
    else await base44.asServiceRole.entities.ReviewSheet.create(patch);

    return Response.json({
      ok: true,
      rows: reviews.length,
      spreadsheetId,
      spreadsheetUrl,
    });
  } catch (error) {
    console.error('exportReviewsToSheet failed:', error);
    return internalError(error, 'exportReviewsToSheet');
  }
}