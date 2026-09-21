// Server-side automation rules for the intake data model (Books / Files /
// QA_Issues). Shared by processIntakePackage, setIntakeBookStatus, and the
// entity-triggered workflows (onFileChange / recomputeIntakeState). All entity
// writes run as the service role.
//
// Join key: the stable intake folder id (e.g. "007_Bunnys-Calm-Pillow"), stored
// as `book_id` on Books (unique), Files, and QA_Issues. Not the platform row id.

export const REQUIRED_FILE_TYPES = [
  'Cover_Print',
  'Cover_Web',
  'Interior_Print',
  'Interior_Digital',
  'Narration_Master',
  'ReadAlong_Timing',
  'Metadata',
  'QA_Log',
];

export const REQUIRED_VERSION_FIELDS = [
  'cover_version',
  'interior_version',
  'audio_version',
  'timing_version',
  'qa_version',
];

// Maps a Files.file_type to the Books field holding its expected version.
// Metadata has no per-file version on Books.
export function versionFieldForType(fileType) {
  switch (fileType) {
    case 'Cover_Print':
    case 'Cover_Web':
      return 'cover_version';
    case 'Interior_Print':
    case 'Interior_Digital':
      return 'interior_version';
    case 'Narration_Master':
      return 'audio_version';
    case 'ReadAlong_Timing':
      return 'timing_version';
    case 'QA_Log':
      return 'qa_version';
    default:
      return null;
  }
}

export function reviewStageForFile(fileType) {
  if (fileType.startsWith('Cover')) return 'Cover Review';
  if (fileType.startsWith('Interior')) return 'Interior Review';
  if (fileType === 'Narration_Master' || fileType === 'ReadAlong_Timing') return 'ReadAlong Review';
  return 'Final QA';
}

// Rule 1: a Books record's initial status. "Draft" unless every required
// version field is non-empty, in which case "Uploaded".
export function initialBookStatus(book) {
  const ready = REQUIRED_VERSION_FIELDS.every(
    (f) => book[f] && String(book[f]).trim() !== ''
  );
  return ready ? 'Uploaded' : 'Draft';
}

// Rule 2 payload: returns a QA_Issues-shaped object when a File's version
// mismatches the Books version field, else null.
export function versionMismatchIssue(book, file) {
  const field = versionFieldForType(file.file_type);
  if (!field) return null;
  const expected = book[field] ? String(book[field]).trim() : '';
  const actual = file.file_version ? String(file.file_version).trim() : '';
  if (!expected || !actual || expected === actual) return null;
  return {
    review_stage: reviewStageForFile(file.file_type),
    file_type: file.file_type,
    page_or_section: '',
    issue_type: 'Version mismatch',
    severity: 'High',
    status: 'Open',
    notes: `File version ${actual} does not match ${field} ${expected} on Books`,
  };
}

// Find the Books record for a folder-id book_key.
export async function findIntakeBook(base44, bookKey) {
  const rows = await base44.asServiceRole.entities.Books.filter(
    { book_id: bookKey },
    null,
    5
  );
  return (rows || [])[0] || null;
}

// Rule 2 (batch): reconcile Version-mismatch QA_Issues for every File of a
// book against the Books version fields. Creates an Open High issue for each
// mismatch (idempotent), and closes any open mismatch issue whose file now
// matches or is gone. Returns { created, closed }.
export async function syncVersionMismatchIssues(base44, bookKey) {
  const book = await findIntakeBook(base44, bookKey);
  if (!book) return { created: 0, closed: 0 };
  const [files, issues] = await Promise.all([
    base44.asServiceRole.entities.Files.filter({ book_id: bookKey }, null, 100),
    base44.asServiceRole.entities.QA_Issues.filter(
      { book_id: bookKey, issue_type: 'Version mismatch' },
      null,
      500
    ),
  ]);
  const byType = {};
  for (const f of files || []) byType[f.file_type] = f;

  let created = 0;
  let closed = 0;
  for (const f of files || []) {
    const payload = versionMismatchIssue(book, f);
    if (!payload) continue;
    const exists = (issues || []).some(
      (i) => i.file_type === f.file_type && i.status === 'Open'
    );
    if (!exists) {
      await base44.asServiceRole.entities.QA_Issues.create({
        book_id: bookKey,
        ...payload,
      });
      created++;
    }
  }
  // Close open mismatch issues whose file no longer mismatches.
  for (const i of issues || []) {
    if (i.status !== 'Open') continue;
    const f = byType[i.file_type];
    const stillMismatch = f ? !!versionMismatchIssue(book, f) : false;
    if (!stillMismatch) {
      await base44.asServiceRole.entities.QA_Issues.update(i.id, {
        status: 'Closed',
        resolution: 'Version match restored',
      });
      closed++;
    }
  }
  return { created, closed };
}

// Rules 3 + 4: recompute blocking_issues, approval_ready, and missing_files
// from the live Files + QA_Issues, and update the Books record. Idempotent:
// creates/updates nothing but Books. Status is NOT touched here (rule 1 sets
// it at creation; rule 5 gates Approved via setIntakeBookStatus). Returns the
// recomputed values, or null if no Books record exists.
export async function recomputeBookState(base44, bookKey) {
  const book = await findIntakeBook(base44, bookKey);
  if (!book) return null;
  const [files, issues] = await Promise.all([
    base44.asServiceRole.entities.Files.filter({ book_id: bookKey }, null, 100),
    base44.asServiceRole.entities.QA_Issues.filter({ book_id: bookKey }, null, 500),
  ]);
  const blocking = (issues || []).filter(
    (i) => i.severity === 'High' && i.status === 'Open'
  ).length;
  const presentTypes = new Set((files || []).map((f) => f.file_type));
  const missing = REQUIRED_FILE_TYPES.filter((t) => !presentTypes.has(t));
  const approvalReady = blocking === 0 && missing.length === 0;
  const missingText = missing.join(', ');

  const updates = {};
  if (book.blocking_issues !== blocking) updates.blocking_issues = blocking;
  if (book.approval_ready !== approvalReady) updates.approval_ready = approvalReady;
  if (book.missing_files !== missingText) updates.missing_files = missingText;
  if (Object.keys(updates).length > 0) {
    await base44.asServiceRole.entities.Books.update(book.id, updates);
  }
  return {
    book_id: bookKey,
    blocking_issues: blocking,
    approval_ready: approvalReady,
    missing_files: missingText,
  };
}