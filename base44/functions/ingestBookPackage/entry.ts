import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import {
  STAGES,
  spineWidthInches,
  pickActive,
  runPreflight,
  validateIntakePackage,
  ARCHIVED_STATUS,
} from '../../shared/productionStages.ts';

function fail(msg, status = 400) {
  return Response.json({ error: msg }, { status });
}

function norm(s) {
  return (s || '')
    .toLowerCase()
    .replace(/['’`]/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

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
function parseMetadataCsv(text) {
  const rows = parseCsv(text);
  const map = {};
  for (const r of rows) {
    if (!r[0]) continue;
    const k = r[0].toLowerCase();
    if (k === 'field' || k === 'key') continue; // header
    map[k] = r[1] || '';
  }
  return map;
}

// Download a Drive file's bytes and store it privately; returns { file_uri }.
async function downloadPrivate(base44, auth, fileId, name) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: auth }
  );
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    throw new Error(`Drive download failed for ${name} (${r.status}): ${t.slice(0, 120)}`);
  }
  const buf = await r.arrayBuffer();
  const type = r.headers.get('Content-Type') || 'application/octet-stream';
  const file = new File([new Blob([buf], { type })], name, { type });
  const out = await base44.asServiceRole.integrations.Core.UploadPrivateFile({ file });
  return out.file_uri;
}

// Download a Drive file's bytes and store it publicly; returns { file_url }.
async function downloadPublic(base44, auth, fileId, name) {
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: auth }
  );
  if (!r.ok) throw new Error(`Drive download failed for ${name} (${r.status})`);
  const buf = await r.arrayBuffer();
  const type = r.headers.get('Content-Type') || 'application/octet-stream';
  const file = new File([new Blob([buf], { type })], name, { type });
  const out = await base44.asServiceRole.integrations.Core.UploadPublicFile({ file });
  return out.file_url;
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

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return fail('admin only', 403);
    const body = await req.json().catch(() => ({}));
    const { bookId, titleId, folders } = body || {};
    if (!titleId) return fail('titleId required');
    if (!folders || typeof folders !== 'object') return fail('folders map required');

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const reviewer = user.email || user.id;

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

    if (coverPrint) coverPrintUri = await downloadPrivate(base44, auth, coverPrint.id, coverPrint.name);
    if (coverWeb) {
      try { coverWebUrl = await downloadPublic(base44, auth, coverWeb.id, coverWeb.name); } catch { /* optional */ }
    }
    if (interiorPrint) interiorPrintUri = await downloadPrivate(base44, auth, interiorPrint.id, interiorPrint.name);
    if (interiorDigital) interiorDigitalUri = await downloadPrivate(base44, auth, interiorDigital.id, interiorDigital.name);
    if (narrationMaster) narrationUri = await downloadPrivate(base44, auth, narrationMaster.id, narrationMaster.name);
    if (timingCsv) {
      timingUri = await downloadPrivate(base44, auth, timingCsv.id, timingCsv.name);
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
      isbn: metadata.isbn || metadata.isbn13 || metadata.isbn10 || '',
      trimSize: metadata.trim_size || metadata.trimsize || metadata.trim || '',
      language: metadata.language || 'en',
      versionNumber: metadata.version || '',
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
        pageCount: Number(metadata.page_count) || 0,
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
        secondaryUri: interiorDigitalUri ? '' : '', // cover has no secondary in this convention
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

    return Response.json({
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
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}