import {
  STAGES,
  spineWidthInches,
  runPreflight,
  validateIntakePackage,
  ARCHIVED_STATUS,
} from './productionStages.ts';
import { norm } from './driveIntake.ts';
import { parseMetadataCsv } from './intakeReview.ts';
import { uploadPublicAsset, uploadPrivateAsset, assetKey } from './r2Storage.ts';
import { newBookPriceFields } from './newBookPrice.ts';

// Shared book-package ingestion core used by the admin "ingest" action
// (ingestBookPackage) and the automated Drive watcher (driveWatchSync).
// Downloads the package's production files from Drive, stores them, resolves or
// creates the Book, archives prior approved stages, and creates fresh stage
// records + issues. Caller is responsible for authorization.

// --- Minimal CSV helpers (no external dep) ---------------------------------
function parseCsv(text) {
  const rows = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    rows.push(line.split(',').map((s) => s.trim().replace(/^"|"$/g, '')));
  }
  return rows;
}
function parseTimingCsv(text) {
  const rows = parseCsv(text);
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    if (i === 0 && isNaN(Number(r[0]))) continue; // header
    const page = Number(r[0]);
    if (isNaN(page)) continue;
    out.push({ page, start: Number(r[1]) || 0, end: Number(r[2]) || 0 });
  }
  return out;
}
// parseMetadataCsv is imported from intakeReview.ts (handles header + key-value).

const CONTENT_TYPES = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  epub: 'application/epub+zip',
  csv: 'text/csv',
  txt: 'text/plain',
};

// Drive's `alt=media` response can come back as octet-stream, which would make
// a CDN-hosted cover or clip render wrong — the file extension is the reliable
// content type for the stored copy.
function contentTypeFor(header, name) {
  const type = String(header || '').toLowerCase();
  if (type && type !== 'application/octet-stream' && type !== 'binary/octet-stream') return type;
  const ext = String(name || '').split('.').pop().toLowerCase();
  return CONTENT_TYPES[ext] || 'application/octet-stream';
}

// Download a Drive file's bytes into R2 private storage; returns the storable
// `r2private://` reference (presigned on demand, never a public url).
async function downloadPrivate(auth, fileId, name, key) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: auth }
  );
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    throw new Error(`Drive download failed for ${name} (${r.status}): ${t.slice(0, 120)}`);
  }
  const buf = await r.arrayBuffer();
  return await uploadPrivateAsset(key, new Uint8Array(buf), contentTypeFor(r.headers.get('Content-Type'), name));
}

// Download a Drive file's bytes into R2 public storage; returns the CDN url.
async function downloadPublic(auth, fileId, name, key) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: auth }
  );
  if (!r.ok) throw new Error(`Drive download failed for ${name} (${r.status})`);
  const buf = await r.arrayBuffer();
  return await uploadPublicAsset(key, new Uint8Array(buf), contentTypeFor(r.headers.get('Content-Type'), name));
}

// Download a Drive file's text content (CSV).
async function downloadText(auth, fileId, name) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: auth }
  );
  if (!r.ok) throw new Error(`Drive download failed for ${name} (${r.status})`);
  return await r.text();
}

function findFile(files, prefix) {
  return (files || []).find((f) => String(f.name || '').toLowerCase().startsWith(prefix.toLowerCase()));
}

// Ingest one validated package. `base44` must have asServiceRole (connectors,
// entities, integrations). `reviewer` is recorded on issues/logs.
export async function ingestPackage(base44, { bookId, titleId, folders, reviewer }) {
  const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
  const auth = { Authorization: `Bearer ${accessToken}` };

  // Every stored asset is keyed by intake folder + file name, so re-ingesting a
  // package overwrites its own objects instead of piling up copies.
  const fileKey = (folder, name) => assetKey('books', titleId, folder, name || 'file');

  // Re-validate the package server-side.
  const validation = validateIntakePackage({ folders });

  // --- Download + store production files ---------------------------------
  const coverFiles = folders['01_Cover'] || [];
  const interiorFiles = folders['02_Interior'] || [];
  const audioFiles = folders['03_Audio'] || [];
  const timingFiles = folders['04_Timing'] || [];
  const metadataFiles = folders['05_Metadata'] || [];

  const coverPrint = findFile(coverFiles, 'Cover_Print');
  const coverWeb = findFile(coverFiles, 'Cover_Web');
  const interiorPrint = findFile(interiorFiles, 'Interior_Print');
  const interiorDigital = findFile(interiorFiles, 'Interior_Digital');
  const narrationMaster = findFile(audioFiles, 'Narration_Master');
  const timingCsv = findFile(timingFiles, 'ReadAlong_Timing');
  const metadataCsv = findFile(metadataFiles, 'Metadata');

  let coverPrintUri = '', interiorPrintUri = '', interiorDigitalUri = '', narrationUri = '', timingUri = '';
  let coverWebUrl = '';
  let timingsArr = null;
  let metadata = {};

  if (coverPrint) coverPrintUri = await downloadPrivate(auth, coverPrint.id, coverPrint.name, fileKey('01_Cover', coverPrint.name));
  if (coverWeb) {
    try {
      coverWebUrl = await downloadPublic(auth, coverWeb.id, coverWeb.name, fileKey('01_Cover', coverWeb.name));
    } catch { /* optional */ }
  }
  if (interiorPrint) interiorPrintUri = await downloadPrivate(auth, interiorPrint.id, interiorPrint.name, fileKey('02_Interior', interiorPrint.name));
  if (interiorDigital) interiorDigitalUri = await downloadPrivate(auth, interiorDigital.id, interiorDigital.name, fileKey('02_Interior', interiorDigital.name));
  if (narrationMaster) narrationUri = await downloadPrivate(auth, narrationMaster.id, narrationMaster.name, fileKey('03_Audio', narrationMaster.name));
  if (timingCsv) {
    timingUri = await downloadPrivate(auth, timingCsv.id, timingCsv.name, fileKey('04_Timing', timingCsv.name));
    try {
      const txt = await downloadText(auth, timingCsv.id, timingCsv.name);
      timingsArr = parseTimingCsv(txt);
    } catch { timingsArr = null; }
  }
  if (metadataCsv) {
    try {
      const txt = await downloadText(auth, metadataCsv.id, metadataCsv.name);
      metadata = parseMetadataCsv(txt);
    } catch { metadata = {}; }
  }

  // --- Resolve / create the Book -----------------------------------------
  const parsedTitle = metadata.title || String(titleId).replace(/^\d+[_\-\s]+/, '').replace(/[_\-]+/g, ' ').trim();
  let book = null;
  if (bookId) {
    book = await base44.asServiceRole.entities.Book.get(bookId).catch(() => null);
  }
  if (!book) {
    // Try to match by slug of the parsed title.
    const all = await base44.asServiceRole.entities.Book.list(null, 500);
    book = (all || []).find((b) => norm(b.title) === norm(parsedTitle)) || null;
  }
  const bookPatch = {
    isbn: metadata.isbn || metadata.isbn_print || metadata.isbn13 || metadata.isbn10 || '',
    trimSize: metadata.trim_size || metadata.trimsize || metadata.trim || '',
    language: metadata.language || 'en',
    versionNumber: metadata.version || metadata.qa_version || '',
  };
  if (metadata.author) bookPatch.author = metadata.author;
  if (metadata.page_count) bookPatch.pageCount = Number(metadata.page_count) || 0;
  if (parsedTitle) bookPatch.title = parsedTitle;
  if (interiorPrintUri) {
    bookPatch.sourcePdfUrl = interiorPrintUri;
    bookPatch.importStatus = 'review';
  }
  if (coverPrintUri) bookPatch.sourceCoverPdfUrl = coverPrintUri;
  if (coverWebUrl) bookPatch.coverImageUrl = coverWebUrl;

  if (book) {
    await base44.asServiceRole.entities.Book.update(book.id, bookPatch);
  } else {
    const pageCount = Number(metadata.page_count) || 0;
    book = await base44.asServiceRole.entities.Book.create({
      title: parsedTitle || titleId,
      author: metadata.author || 'Namu Marupudi',
      language: metadata.language || 'en',
      sourcePdfUrl: interiorPrintUri,
      sourceCoverPdfUrl: coverPrintUri,
      coverImageUrl: coverWebUrl,
      importStatus: interiorPrintUri ? 'review' : 'none',
      isPublished: false,
      readAlongEnabled: true,
      isbn: bookPatch.isbn,
      trimSize: bookPatch.trimSize,
      versionNumber: bookPatch.versionNumber,
      pageCount,
      // Only this new book. An existing book updated above keeps its price,
      // and 100 pages or more is not given one here.
      ...(newBookPriceFields(pageCount, false) || {}),
    });
  }

  const interiorPageCount = Number(metadata.page_count) || book.pageCount || 0;

  // --- Archive prior approved stages (only one active version) ----------
  const prior = await base44.asServiceRole.entities.ProductionStage.filter({ bookId: book.id }, null, 50);
  for (const s of prior || []) {
    if (s.status !== ARCHIVED_STATUS) {
      await base44.asServiceRole.entities.ProductionStage.update(s.id, {
        status: ARCHIVED_STATUS,
        approved_by: null,
        approved_date: null,
      });
    }
  }

  // --- Create fresh stage records + run preflight ------------------------
  const stageDefs = [
    {
      stage: 'Cover',
      primaryUri: coverPrintUri, primaryName: coverPrint ? coverPrint.name : '', version: coverPrint ? (coverPrint.version || '') : '',
      secondaryUri: '', secondaryName: '', secondaryVersion: '',
      ctx: { fileName: coverPrint ? coverPrint.name : '', masterAudioPresent: false, timingFilePresent: false },
    },
    {
      stage: 'Interior',
      primaryUri: interiorPrintUri, primaryName: interiorPrint ? interiorPrint.name : '', version: interiorPrint ? (interiorPrint.version || '') : '',
      secondaryUri: interiorDigitalUri, secondaryName: interiorDigital ? interiorDigital.name : '', secondaryVersion: interiorDigital ? (interiorDigital.version || '') : '',
      ctx: { fileName: interiorPrint ? interiorPrint.name : '', masterAudioPresent: false, timingFilePresent: false },
    },
    {
      stage: 'ReadAlong',
      primaryUri: narrationUri, primaryName: narrationMaster ? narrationMaster.name : '', version: narrationMaster ? (narrationMaster.version || '') : '',
      secondaryUri: timingUri, secondaryName: timingCsv ? timingCsv.name : '', secondaryVersion: timingCsv ? (timingCsv.version || '') : '',
      ctx: { fileName: narrationMaster ? narrationMaster.name : '', masterAudioPresent: !!narrationUri, timingFilePresent: !!timingUri, timings: timingsArr },
    },
  ];

  const created = {};
  for (const def of stageDefs) {
    const checks = runPreflight(def.stage, {
      ...def.ctx,
      interiorPageCount,
      book: { pageCount: interiorPageCount },
      pages: [],
    });
    const missingFile = !def.primaryUri && (def.stage !== 'ReadAlong' || !def.secondaryUri);
    const hasFail = checks.some((c) => c.result === 'fail') || missingFile || !validation.versionMatch;
    const status = hasFail ? 'Needs Fixes' : 'Uploaded';
    const preflightResults = JSON.stringify({ checks, runAt: new Date().toISOString(), version: def.version });

    const rec = await base44.asServiceRole.entities.ProductionStage.create({
      bookId: book.id,
      title_id: titleId,
      stage: def.stage,
      status,
      file_version: def.version,
      file_url: def.primaryUri,
      file_name: def.primaryName,
      secondary_file_url: def.secondaryUri || '',
      secondary_file_name: def.secondaryName || '',
      secondary_file_version: def.secondaryVersion || '',
      timings: def.stage === 'ReadAlong' && timingsArr ? JSON.stringify(timingsArr) : '',
      preflight_results: preflightResults,
    });
    created[def.stage] = { id: rec.id, status };

    // Issues for failed preflight checks.
    for (const c of checks) {
      if (c.result === 'fail') {
        await base44.asServiceRole.entities.ProductionIssue.create({
          bookId: book.id,
          title_id: titleId,
          stage: def.stage,
          severity: c.severity || 'Major',
          location: c.key,
          mismatch_type: c.key === 'version_match' ? 'version' : (c.key === 'page_count_consistency' || c.key === 'spine_match' ? 'page_count' : ''),
          description: c.detail || c.label,
          recommended_correction: c.correction || '',
          reviewer,
          status: 'Open',
        });
      }
    }
    // Missing-file issue for the stage's primary.
    if (!def.primaryUri) {
      const missingItem =
        def.stage === 'Cover' ? '01_Cover/Cover_Print' :
        def.stage === 'Interior' ? '02_Interior/Interior_Print' :
        '03_Audio/Narration_Master';
      await base44.asServiceRole.entities.ProductionIssue.create({
        bookId: book.id,
        title_id: titleId,
        stage: def.stage,
        severity: 'Blocker',
        location: 'file_present',
        missing_item: missingItem,
        description: `Missing required file: ${missingItem}`,
        recommended_correction: `Add ${missingItem} to the intake folder and re-scan.`,
        reviewer,
        status: 'Open',
      });
    }
  }

  // --- Package-level issues: missing folders / files / version mismatch --
  for (const fk of validation.missingFolders) {
    await base44.asServiceRole.entities.ProductionIssue.create({
      bookId: book.id,
      title_id: titleId,
      stage: 'Release',
      severity: 'Blocker',
      location: 'intake_folder',
      missing_item: fk,
      description: `Missing required intake folder: ${fk}`,
      recommended_correction: `Create the ${fk} subfolder in ${titleId}.`,
      reviewer,
      status: 'Open',
    });
  }
  for (const mf of validation.missingFiles) {
    await base44.asServiceRole.entities.ProductionIssue.create({
      bookId: book.id,
      title_id: titleId,
      stage: 'Release',
      severity: 'Blocker',
      location: 'intake_file',
      missing_item: mf,
      description: `Missing required file: ${mf}`,
      recommended_correction: `Add ${mf} to the intake package.`,
      reviewer,
      status: 'Open',
    });
  }
  if (!validation.versionMatch) {
    const vs = Object.entries(validation.versions).map(([k, v]) => `${k}=${v}`).join(', ');
    await base44.asServiceRole.entities.ProductionIssue.create({
      bookId: book.id,
      title_id: titleId,
      stage: 'Release',
      severity: 'Blocker',
      location: 'version_match',
      mismatch_type: 'version',
      description: `Version mismatch across package: ${vs}`,
      recommended_correction: 'All files for the same release must share the same version number (v01/v02/...).',
      reviewer,
      status: 'Open',
    });
  }
  if (validation.audioSubstitute) {
    await base44.asServiceRole.entities.ProductionIssue.create({
      bookId: book.id,
      title_id: titleId,
      stage: 'ReadAlong',
      severity: 'Minor',
      location: 'audio_substitute',
      missing_item: '03_Audio/Narration_Master',
      description: 'Narration_Master substituted by an Audio README (TTS-narrated title).',
      recommended_correction: 'Confirm TTS narration is intended; provide Narration_Master if not.',
      reviewer,
      status: 'Open',
    });
  }

  return {
    bookId: book.id,
    titleId,
    stages: created,
    validation: {
      missingFolders: validation.missingFolders,
      missingFiles: validation.missingFiles,
      versionMatch: validation.versionMatch,
      audioSubstitute: validation.audioSubstitute,
    },
    interiorPageCount,
    spineWidthInches: spineWidthInches(interiorPageCount),
  };
}