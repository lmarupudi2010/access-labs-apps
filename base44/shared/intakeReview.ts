// CSV-first intake review helpers shared by processIntakePackage. Reads the
// Metadata_vNN.csv (source of truth for title details + expected per-file
// versions) and QA_Log_vNN.csv (review findings by stage), cross-checks the
// metadata version fields against the actual filename versions, reconciles
// QA-log + version-mismatch issues onto the production tracker, and upserts
// the BookPackage dashboard record. All entity writes run as the service role.

import { norm } from './driveIntake.ts';

// Pick the highest-version CSV file in a folder matching a prefix.
export function pickHighestVersionCsv(files, prefix) {
  const matches = (files || []).filter((f) => {
    const n = String(f.name || '').toLowerCase();
    return n.startsWith(prefix.toLowerCase()) && n.endsWith('.csv');
  });
  if (matches.length === 0) return null;
  matches.sort((a, b) => (b.version || '').localeCompare(a.version || ''));
  return matches[0];
}

// Download a Drive file's text content (CSV).
export async function downloadText(auth, fileId, name) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: auth }
  );
  if (!r.ok) throw new Error(`Drive download failed for ${name} (${r.status})`);
  return await r.text();
}

function splitCsv(text) {
  const rows = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    rows.push(line.split(',').map((s) => s.trim().replace(/^"|"$/g, '')));
  }
  return rows;
}

const META_COLUMNS = [
  'book_id', 'title', 'subtitle', 'series', 'volume', 'author', 'illustrator',
  'language', 'isbn_print', 'isbn_digital', 'trim_size', 'page_count',
  'reading_level', 'age_range', 'rights_region', 'publisher',
  'publication_status', 'cover_version', 'interior_version', 'audio_version',
  'timing_version', 'qa_version', 'drive_folder', 'last_updated',
];

// Parse metadata CSV: header-style (one column per field) or key-value
// (field,value rows). Returns a flat lowercase-keyed map.
export function parseMetadataCsv(text) {
  const rows = splitCsv(text);
  if (rows.length === 0) return {};
  const first = rows[0].map((c) => c.toLowerCase());
  const isHeader = first.some((c) => META_COLUMNS.includes(c)) || first.length > 2;
  if (isHeader) {
    const header = first;
    const data = rows[1] || [];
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
    for (let j = 0; j < header.length; j++) {
      if (header[j]) entry[header[j]] = r[j] || '';
    }
    out.push(entry);
  }
  return out;
}

// Cross-check metadata version fields vs the actual parsed filename versions.
export function crossCheckVersions(metadata, pkgVersions) {
  const map = {
    cover_version: '01_Cover',
    interior_version: '02_Interior',
    audio_version: '03_Audio',
    timing_version: '04_Timing',
    qa_version: '06_QA',
  };
  const mismatches = [];
  for (const [field, folderKey] of Object.entries(map)) {
    const expected = (metadata[field] || '').trim();
    const actual = (pkgVersions && pkgVersions[folderKey]) || '';
    if (expected && actual && expected !== actual) {
      mismatches.push({ field, folder: folderKey, expected, actual });
    }
  }
  return mismatches;
}

export function mapQaStage(reviewStage) {
  const s = String(reviewStage || '').toLowerCase();
  if (s.includes('cover')) return 'Cover';
  if (s.includes('interior')) return 'Interior';
  if (s.includes('readalong') || s.includes('read along') || s.includes('audio')) return 'ReadAlong';
  return 'Release';
}

export function mapQaSeverity(sev) {
  const s = String(sev || '').toLowerCase();
  if (s.startsWith('high')) return 'Blocker';
  if (s.startsWith('low')) return 'Minor';
  if (s.startsWith('medium')) return 'Major';
  return 'Major';
}

// Reconcile QA-log-derived issues: delete the prior qa_log set for the book,
// then create fresh records from the CSV (source of truth).
export async function reconcileQaIssues(base44, bookId, titleId, qaEntries, reviewer) {
  await base44.asServiceRole.entities.ProductionIssue.deleteMany({
    bookId,
    mismatch_type: 'qa_log',
  });
  for (const e of qaEntries || []) {
    const status = String(e.status || '').toLowerCase().startsWith('clos') ? 'Resolved' : 'Open';
    const desc = [e.issue_type, e.notes].filter(Boolean).join(' — ');
    await base44.asServiceRole.entities.ProductionIssue.create({
      bookId,
      title_id: titleId,
      stage: mapQaStage(e.review_stage),
      severity: mapQaSeverity(e.severity),
      mismatch_type: 'qa_log',
      location: e.page_or_section || e.file_type || '',
      description: desc || e.review_stage || 'QA log entry',
      recommended_correction: e.resolution || '',
      owner: e.owner || '',
      dueDate: e.due_date || '',
      approvalDate: e.approval_date || '',
      reviewer: reviewer || 'intake',
      status,
    });
  }
}

// Reconcile metadata-vs-filename version cross-check issues (Blockers).
export async function reconcileCrossCheckIssues(base44, bookId, titleId, mismatches, reviewer) {
  await base44.asServiceRole.entities.ProductionIssue.deleteMany({
    bookId,
    mismatch_type: 'version_crosscheck',
  });
  for (const m of mismatches || []) {
    await base44.asServiceRole.entities.ProductionIssue.create({
      bookId,
      title_id: titleId,
      stage: 'Release',
      severity: 'Blocker',
      mismatch_type: 'version_crosscheck',
      location: m.folder,
      description: `Version mismatch: metadata ${m.field}=${m.expected} but file is ${m.actual}`,
      recommended_correction: `Align ${m.folder} file version to ${m.expected} (or update metadata).`,
      reviewer: reviewer || 'intake',
      status: 'Open',
    });
  }
}

// Count open + blocking (Blocker) issues for a book.
export async function countIssues(base44, bookId) {
  const issues = await base44.asServiceRole.entities.ProductionIssue.filter({ bookId }, null, 500);
  const open = (issues || []).filter((i) => i.status === 'Open');
  const blocking = open.filter((i) => i.severity === 'Blocker');
  return { open: open.length, blocking: blocking.length };
}

// Derive the dashboard publication_status from active stages + missing files
// + blocking issue count.
export function derivePublicationStatus(activeStages, missingFiles, blocking) {
  if (blocking > 0 || (missingFiles && missingFiles.length > 0)) return 'Needs Fixes';
  const statuses = (activeStages || []).map((s) => s.status);
  if (statuses.includes('Ready to Publish')) return 'Approved';
  if (statuses.length >= 3 && statuses.every((s) => s === 'Approved')) return 'Approved';
  if (statuses.includes('Under Review')) return 'Under Review';
  if (activeStages && activeStages.length > 0) return 'Uploaded';
  return 'Draft';
}

// Short summary of QA review stages: "Cover Review: 1/2 open; Final QA: 0/1 open".
export function reviewStageSummary(qaEntries) {
  if (!qaEntries || qaEntries.length === 0) return '';
  const stages = {};
  for (const e of qaEntries) {
    const st = e.review_stage || 'Unknown';
    const open = String(e.status || '').toLowerCase().startsWith('clos') ? 0 : 1;
    if (!stages[st]) stages[st] = { open: 0, total: 0 };
    stages[st].total++;
    stages[st].open += open;
  }
  return Object.entries(stages).map(([k, v]) => `${k}: ${v.open}/${v.total} open`).join('; ');
}

// Upsert a BookPackage record by book_id.
export async function upsertBookPackage(base44, data) {
  const existing = await base44.asServiceRole.entities.BookPackage.filter(
    { book_id: data.book_id },
    null,
    5
  );
  const pkg = {
    book_id: data.book_id,
    title: data.title || '',
    series: data.series || '',
    volume: data.volume || '',
    language: data.language || '',
    trim_size: data.trim_size || '',
    page_count: data.page_count || 0,
    age_range: data.age_range || '',
    publication_status: data.publication_status || 'Draft',
    cover_version: data.cover_version || '',
    interior_version: data.interior_version || '',
    audio_version: data.audio_version || '',
    timing_version: data.timing_version || '',
    qa_version: data.qa_version || '',
    drive_folder: data.drive_folder || '',
    last_updated: data.last_updated || new Date().toISOString(),
    missing_files: data.missing_files || [],
    open_issues_count: data.open_issues_count || 0,
    blocking_issues_count: data.blocking_issues_count || 0,
    review_stage_summary: data.review_stage_summary || '',
  };
  if (existing && existing.length > 0) {
    await base44.asServiceRole.entities.BookPackage.update(existing[0].id, pkg);
    return existing[0].id;
  }
  const created = await base44.asServiceRole.entities.BookPackage.create(pkg);
  return created.id;
}