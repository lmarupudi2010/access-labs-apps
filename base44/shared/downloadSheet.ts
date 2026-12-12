// One Google Sheet that records every printable download, so the owner can see
// which resources are actually being used.
//
// The sheet is created on the first logged download ("Access Labs Apps — Printable
// Downloads", tab "Downloads") and its id is kept on the DownloadSheet record, so
// every later download appends to the same file. Rows are only ever appended:
// nothing already in the sheet is rewritten or cleared.
//
// Logging is best-effort by design. A download must never fail because Google was
// slow or the connection lapsed, so every error is logged and swallowed.

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const SHEET_TITLE = 'Access Labs Apps — Printable Downloads';
const SHEET_TAB = 'Downloads';

const HEADER = [
  'Downloaded',
  'Type',
  'Resource',
  'Category',
  'Language',
  'Format',
  'Signed in',
  'Resource ID',
];

async function sheets(path, accessToken, init = {}) {
  const res = await fetch(`${SHEETS_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const error = new Error(body?.error?.message || `Google Sheets returned ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return body;
}

// The owner's own time zone, so a row reads like the clock on their wall.
function stamp(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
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

async function readRecord(base44) {
  const list = await base44.asServiceRole.entities.DownloadSheet.list('-created_date', 1).catch(() => []);
  return (list || [])[0] || null;
}

async function createSheet(base44, accessToken) {
  const created = await sheets('', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: SHEET_TITLE },
      sheets: [{ properties: { title: SHEET_TAB } }],
    }),
  });
  const spreadsheetId = created.spreadsheetId;
  const spreadsheetUrl =
    created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  await sheets(
    `/${spreadsheetId}/values/${encodeURIComponent(`${SHEET_TAB}!A1`)}?valueInputOption=RAW`,
    accessToken,
    { method: 'PUT', body: JSON.stringify({ values: [HEADER] }) }
  );

  const patch = { spreadsheetId, spreadsheetUrl, rowCount: 0 };
  const existing = await readRecord(base44);
  if (existing?.id) {
    await base44.asServiceRole.entities.DownloadSheet.update(existing.id, patch);
    return { ...patch, accessToken, recordId: existing.id };
  }
  const made = await base44.asServiceRole.entities.DownloadSheet.create(patch);
  return { ...patch, accessToken, recordId: made.id };
}

// The sheet to write into: the one already on record, or a new one when there is
// none (or when the owner has deleted it in Drive).
export async function ensureDownloadsSheet(base44) {
  const { accessToken } = await base44.asServiceRole.connectors.getConnection('googlesheets');
  const record = await readRecord(base44);

  if (record?.spreadsheetId) {
    try {
      await sheets(`/${record.spreadsheetId}?fields=spreadsheetId`, accessToken);
      return {
        spreadsheetId: record.spreadsheetId,
        spreadsheetUrl:
          record.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${record.spreadsheetId}/edit`,
        rowCount: Number(record.rowCount || 0),
        lastLoggedAt: record.lastLoggedAt || '',
        accessToken,
        recordId: record.id,
      };
    } catch (error) {
      if (error.status !== 404) throw error;
    }
  }

  return createSheet(base44, accessToken);
}

// Append one download. Never throws: a logging failure must not break a download.
export async function logPrintableDownload(base44, row) {
  try {
    const sheet = await ensureDownloadsSheet(base44);
    const values = [
      [
        stamp(new Date().toISOString()),
        row.kind || '',
        row.title || '',
        row.category || '',
        row.language || '',
        row.variant || '',
        row.signedIn ? 'yes' : '',
        row.id || '',
      ],
    ];
    await sheets(
      `/${sheet.spreadsheetId}/values/${encodeURIComponent(
        `${SHEET_TAB}!A1`
      )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      sheet.accessToken,
      { method: 'POST', body: JSON.stringify({ values }) }
    );
    await base44.asServiceRole.entities.DownloadSheet
      .update(sheet.recordId, {
        lastLoggedAt: new Date().toISOString(),
        rowCount: Number(sheet.rowCount || 0) + 1,
      })
      .catch(() => {});
  } catch (error) {
    console.error('download sheet log failed:', error?.message || error);
  }
}