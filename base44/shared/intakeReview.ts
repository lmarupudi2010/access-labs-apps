// CSV-first intake review + dashboard data model (Books / Files / QA_Issues).
// processIntakePackage uses these helpers to upsert the Books dashboard record,
// replace Files per run, import QA_Log rows into QA_Issues, and enforce the
// approval-ready gate + cover-spine recheck. Entity writes run as the service
// role (the caller authorizes the request).
//
// Join key: the stable intake folder id (book_id), shared across Books, Files,
// and QA_Issues. Files/QA_Issues.book_id stores the folder id, NOT the Books
// platform row id.

import { initialBookStatus } from './intakeAutomations.ts';

export function pickHighestVersionCsv(files, prefix) {
  const matches = (files || []).filter((f) => {
    const n = String(f.name || '').toLowerCase();
    return n.startsWith(prefix.toLowerCase()) && n.endsWith('.csv');
  });
  if (matches.length === 0) return null;
  matches.sort((a, b) => (b.version || '').localeCompare(a.version || ''));
  return matches[0];
}

export async function downloadText(auth, fileId, name) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: auth }
  );
  if (!r.ok) throw new Error(`Drive download failed for ${name} (${r.status})`);
  return await r.text();
}

// Proper CSV parser: handles quoted fields (with embedded commas/newlines),
// strips BOM, and skips blank rows. Replaces the naive split(',') which
// broke on quoted fields and couldn't detect field-count mismatches.
function splitCsv(text) {
  const raw = String(text || '').replace(/^\ufeff/, ''); // strip UTF-8 BOM
  const rows = [];
  let field = '';
  let row = [];
  let inQuotes = false;
  const flushRow = () => {
    if (row.some((c) => c !== '')) rows.push(row);
    row = [];
  };
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"') {
        if (raw[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        field = '';
        flushRow();
      } else if (ch === '\r') {
        // skip — \n follows
      } else {
        field += ch;
      }
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    flushRow();
  }
  return rows.map((r) => r.map((s) => s.trim()));
}

const META_COLUMNS = [
  'book_id', 'title', 'subtitle', 'series', 'volume', 'author', 'illustrator',
  'language', 'isbn_print', 'isbn_digital', 'trim_size', 'page_count',
  'reading_level', 'age_range', 'rights_region', 'publisher', 'publication_status',
  'cover_version', 'interior_version', 'audio_version', 'timing_version',
  'qa_version', 'drive_folder', 'last_updated',
];

// Parse metadata CSV: header-style (one column per field) or key-value rows.
// Handles data rows with more fields than the header (stray commas in empty
// runs) by removing extra empty fields from the longest consecutive empty
// run, and pads short rows (trailing empties omitted).
export function parseMetadataCsv(text) {
  const rows = splitCsv(text);
  if (rows.length === 0) return {};
  const first = rows[0].map((c) => c.toLowerCase());
  const isHeader = first.some((c) => META_COLUMNS.includes(c)) || first.length > 2;
  if (isHeader) {
    const header = first;
    let data = rows[1] || [];
    // Remove extra empty fields when the data row has more columns than the
    // header (common cause: stray commas in a run of empty fields). Remove
    // from the longest consecutive empty run so legitimate single empties
    // are preserved.
    while (data.length > header.length) {
      let bestStart = -1;
      let bestLen = 0;
      let runStart = -1;
      let runLen = 0;
      for (let i = 0; i < data.length; i++) {
        if (data[i] === '') {
          if (runStart < 0) runStart = i;
          runLen++;
          if (runLen > bestLen) { bestLen = runLen; bestStart = runStart; }
        } else {
          runStart = -1;
          runLen = 0;
        }
      }
      if (bestStart < 0) break; // no empty fields to remove
      data = [...data.slice(0, bestStart), ...data.slice(bestStart + 1)];
    }
    // Pad short rows (trailing empty fields omitted by the CSV writer).
    while (data.length < header.length) data.push('');
    const map = {};
    for (let i = 0; i < header.length; i++) {
      if (header[i]) map[header[i]] = data[i] || '';
    }
    return map;
  }
  const map = {};
  for (const r of rows) {
    if (!r[0]) continue;
    const k = r[0].toLowerCase();
    if (k === 'field' || k === 'key') continue;
    map[k] = r[1] || '';
  }
  return map;
}

// Parse a QA log CSV (header row + one entry per row).
export function parseQaLogCsv(text) {
  const rows = splitCsv(text);
  if (rows.length < 2) return [];
  const header = rows[0].map((c) => c.toLowerCase());
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0] && !r[1] && !r[2]) continue;
    const entry = {};
    for (let j = 0; j < header.length; j++) if (header[j]) entry[header[j]] = r[j] || '';
    out.push(entry);
  }
  return out;
}

// One entry per required file type. versionField = the metadata field holding
// the expected version for that type (null for Metadata/QA_Log themselves).
export const FILE_TYPE_MAP = [
  { type: 'Cover_Print', folder: '01_Cover', prefix: 'Cover_Print', versionField: 'cover_version' },
  { type: 'Cover_Web', folder: '01_Cover', prefix: 'Cover_Web', versionField: 'cover_version' },
  { type: 'Interior_Print', folder: '02_Interior', prefix: 'Interior_Print', versionField: 'interior_version' },
  { type: 'Interior_Digital', folder: '02_Interior', prefix: 'Interior_Digital', versionField: 'interior_version' },
  { type: 'Narration_Master', folder: '03_Audio', prefix: 'Narration_Master', versionField: 'audio_version' },
  { type: 'ReadAlong_Timing', folder: '04_Timing', prefix: 'ReadAlong_Timing', versionField: 'timing_version' },
  { type: 'Metadata', folder: '05_Metadata', prefix: 'Metadata', versionField: null },
  { type: 'QA_Log', folder: '06_QA', prefix: 'QA_Log', versionField: null },
];

export const REQUIRED_FILE_TYPES = FILE_TYPE_MAP.map((f) => f.type);

function findFile(files, prefix) {
  return (files || []).find((f) => String(f.name || '').toLowerCase().startsWith(prefix.toLowerCase()));
}

// Build File records for the found files + the list of missing required types.
export function buildFileRecords(pkg, metadata) {
  const records = [];
  const missing = [];
  for (const ft of FILE_TYPE_MAP) {
    const present = (pkg.folders || {})[ft.folder] || [];
    const file = findFile(present, ft.prefix);
    if (!file) {
      missing.push(ft.type);
      continue;
    }
    let validated = true;
    let notes = '';
    if (ft.versionField) {
      const expected = (metadata[ft.versionField] || '').trim();
      const actual = file.version || '';
      if (expected && actual && expected !== actual) {
        validated = false;
        notes = `Version mismatch: metadata ${ft.versionField}=${expected}, file=${actual}`;
      }
    }
    records.push({
      file_type: ft.type,
      file_name: file.name,
      file_version: file.version || '',
      drive_path: `${ft.folder}/${file.name}`,
      uploaded_at: file.modified || new Date().toISOString(),
      validated,
      notes,
    });
  }
  return { records, missing };
}

export function mapQaReviewStage(reviewStage) {
  const s = String(reviewStage || '').toLowerCase();
  if (s.includes('cover')) return 'Cover Review';
  if (s.includes('interior')) return 'Interior Review';
  if (s.includes('readalong') || s.includes('read along') || s.includes('audio')) return 'ReadAlong Review';
  return 'Final QA';
}

export function mapQaSeverity(sev) {
  const s = String(sev || '').toLowerCase();
  if (s.startsWith('high')) return 'High';
  if (s.startsWith('low')) return 'Low';
  if (s.startsWith('medium')) return 'Medium';
  return null;
}

// Map a QA_Log status string to the QA_Issues status enum. "Pending" placeholder
// rows stay Pending; anything Closed-ish becomes Closed; otherwise Open.
function mapQaStatus(status) {
  const s = String(status || '').toLowerCase();
  if (s.startsWith('pend')) return 'Pending';
  if (s.startsWith('clos')) return 'Closed';
  return 'Open';
}

// Replace all Files for a book (delete old, create fresh) — one run = one set.
// bookKey = the intake folder id (book_id), the join key across entities.
export async function replaceIntakeFiles(base44, bookKey, fileRecords) {
  await base44.asServiceRole.entities.Files.deleteMany({ book_id: bookKey });
  if (fileRecords.length) {
    await base44.asServiceRole.entities.Files.bulkCreate(
      fileRecords.map((r) => ({ ...r, book_id: bookKey }))
    );
  }
}

// Import QA_Log rows into QA_Issues (delete old for the book, create fresh).
// Pending placeholder rows keep severity null (not blocking) and notes intact.
export async function importQaIssues(base44, bookKey, qaEntries) {
  await base44.asServiceRole.entities.QA_Issues.deleteMany({ book_id: bookKey });
  for (const e of qaEntries || []) {
    const severity = e.severity && String(e.severity).trim() ? mapQaSeverity(e.severity) : null;
    const payload = {
      book_id: bookKey,
      review_stage: mapQaReviewStage(e.review_stage),
      file_type: e.file_type || '',
      page_or_section: e.page_or_section || '',
      issue_type: e.issue_type || '',
      status: mapQaStatus(e.status),
      owner: e.owner || '',
      date_found: e.date_found || '',
      due_date: e.due_date || '',
      resolution: e.resolution || '',
      approval_date: e.approval_date || '',
      notes: e.notes || '',
    };
    if (severity) payload.severity = severity;
    await base44.asServiceRole.entities.QA_Issues.create(payload);
  }
}

// Flag the Cover for spine recheck when the interior version changes.
export async function createSpineRecheckIssue(base44, bookKey) {
  await base44.asServiceRole.entities.QA_Issues.create({
    book_id: bookKey,
    review_stage: 'Cover Review',
    file_type: 'Cover_Print',
    page_or_section: 'cover spine',
    issue_type: 'Spine recheck required (interior version changed)',
    severity: 'High',
    status: 'Open',
    resolution: 'Re-verify cover spine width against the new interior page count.',
  });
}

// Count open High-severity QA_Issues for a book (= blocking_issues).
export async function countBlockingIssues(base44, bookKey) {
  const issues = await base44.asServiceRole.entities.QA_Issues.filter(
    { book_id: bookKey, status: 'Open', severity: 'High' },
    null,
    500
  );
  return (issues || []).length;
}

// Derive the Books status. Never returns "Approved" unless the book is already
// approved AND still approval-ready (no missing files, no blocking issues).
// Kept for callers that want a one-shot status suggestion; the automation
// layer does not auto-change status except rule 1 (creation) + rule 5 (gate).
export function deriveIntakeStatus(existing, missingCount, blocking) {
  if (missingCount > 0 || blocking > 0) return 'Needs Fixes';
  if (existing && existing.status === 'Approved') return 'Approved';
  if (existing && existing.status === 'Under Review') return 'Under Review';
  return 'Uploaded';
}

// Upsert a Books record by book_id (the intake folder id). Returns the Books
// record id (the platform row id). On create, status is set by rule 1
// (initialBookStatus); on update, status is preserved (not overridden).
export async function upsertIntakeBook(base44, data) {
  const existing = await base44.asServiceRole.entities.Books.filter(
    { book_id: data.book_id },
    null,
    5
  );
  const rec = {
    book_id: data.book_id,
    title: data.title || '',
    subtitle: data.subtitle || '',
    series: data.series || '',
    volume: data.volume ? Number(data.volume) : 0,
    author: data.author || '',
    illustrator: data.illustrator || '',
    language: data.language || '',
    isbn_print: data.isbn_print || '',
    isbn_digital: data.isbn_digital || '',
    trim_size: data.trim_size || '',
    page_count: data.page_count ? Number(data.page_count) : 0,
    reading_level: data.reading_level || '',
    age_range: data.age_range || '',
    publisher: data.publisher || '',
    drive_folder: data.drive_folder || '',
    cover_version: data.cover_version || '',
    interior_version: data.interior_version || '',
    audio_version: data.audio_version || '',
    timing_version: data.timing_version || '',
    qa_version: data.qa_version || '',
    missing_files: data.missing_files || '',
    blocking_issues: data.blocking_issues || 0,
    approval_ready: !!data.approval_ready,
    required_file_types: REQUIRED_FILE_TYPES.join(', '),
    received_file_types: '',
    version_match: false,
    open_high_issues: 0,
    open_total_issues: 0,
    spine_recheck_needed: false,
    readalong_ready: false,
  };
  if (existing && existing.length > 0) {
    await base44.asServiceRole.entities.Books.update(existing[0].id, rec);
    return existing[0].id;
  }
  const created = await base44.asServiceRole.entities.Books.create({
    ...rec,
    status: initialBookStatus(rec),
  });
  return created.id;
}