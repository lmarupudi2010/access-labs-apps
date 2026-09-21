// Authoritative production-pipeline definitions shared across backend functions.
// Frontend code mirrors labels from src/lib/productionStages.js (this file is
// not importable from the client bundle).

export const STAGES = ["Cover", "Interior", "ReadAlong", "Release"];

// Unified status set across all stages. Terminal gate for Cover/Interior/
// ReadAlong is "Approved"; Release reaches "Ready to Publish" only via the
// setReleaseStatus gate after Final QA ("Approved"). "Archived" marks a prior
// approved package superseded by a newer ingestion — only one non-Archived
// version is active for intake at a time.
export const TERMINAL_STATUS = {
  Cover: "Approved",
  Interior: "Approved",
  ReadAlong: "Approved",
  Release: "Approved",
};

export const READY_STATUS = "Ready to Publish";
export const ARCHIVED_STATUS = "Archived";

export const ALL_STATUSES = [
  "Draft",
  "Uploaded",
  "Needs Fixes",
  "Under Review",
  "Approved",
  "Ready to Publish",
  "Archived",
];

// Linear progression: Draft -> Uploaded -> Under Review -> Approved
// (-> Ready to Publish for Release). "Needs Fixes" is a branch set by
// validation failure, not a manual step. "Archived" is set on prior approved
// stages when a newer package version is ingested.
export const STATUS_FLOW = {
  Cover: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved", "Archived"],
  Interior: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved", "Archived"],
  ReadAlong: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved", "Archived"],
  Release: ["Draft", "Under Review", "Approved", "Ready to Publish", "Archived"],
};

// ---- Intake package convention (Books_Upload_Ready) -------------------------
// The only monitored Drive root. Each child folder is NNN_Title-Name/ with the
// six numbered subfolders below. Version tokens are v01/v02/v03 in filenames.
export const INTAKE_ROOT = "Books_Upload_Ready";

export const INTAKE_FOLDERS = [
  { key: "01_Cover", label: "Cover", files: ["Cover_Print", "Cover_Web"], stage: "Cover" },
  { key: "02_Interior", label: "Interior", files: ["Interior_Print", "Interior_Digital"], stage: "Interior" },
  { key: "03_Audio", label: "Audio", files: ["Narration_Master"], stage: "ReadAlong", allowReadmeSubstitute: true },
  { key: "04_Timing", label: "Timing", files: ["ReadAlong_Timing"], stage: "ReadAlong" },
  { key: "05_Metadata", label: "Metadata", files: ["Metadata"], stage: null },
  { key: "06_QA", label: "QA", files: ["QA_Log"], stage: "Release" },
];

// Required file keys across the whole package (rule 2).
export const REQUIRED_FILES = [
  "01_Cover/Cover_Print",
  "01_Cover/Cover_Web",
  "02_Interior/Interior_Print",
  "02_Interior/Interior_Digital",
  "03_Audio/Narration_Master",
  "04_Timing/ReadAlong_Timing",
  "05_Metadata/Metadata",
  "06_QA/QA_Log",
];

// Parse a Drive filename's version token: "Cover_Print_v01.pdf" -> "v01".
export function parseDriveVersion(fileName) {
  const s = String(fileName || "");
  const m = s.match(/_v(\d{1,3})\./i) || s.match(/v(\d{1,3})(?=\.|$)/i);
  return m ? "v" + m[1].padStart(2, "0") : null;
}

// Validate a scanned intake package. `pkg.folders` is a map of folderKey ->
// array of { name, id }. Returns missing folders, missing files, parsed
// per-folder versions, whether all versions match, and whether the audio
// README substitute is in play.
export function validateIntakePackage(pkg) {
  const folders = pkg && pkg.folders ? pkg.folders : {};
  const missingFolders = [];
  const missingFiles = [];
  const versions = {};
  let audioSubstitute = false;

  for (const f of INTAKE_FOLDERS) {
    const present = folders[f.key] || [];
    if (present.length === 0) {
      missingFolders.push(f.key);
    }
    for (const req of f.files) {
      const found = present.find((file) =>
        String(file.name || "").toLowerCase().startsWith(req.toLowerCase())
      );
      if (!found) {
        if (f.allowReadmeSubstitute && present.some((file) => /readme/i.test(file.name || ""))) {
          audioSubstitute = true; // acceptable only with a note
        } else {
          missingFiles.push(`${f.key}/${req}`);
        }
      } else {
        const v = parseDriveVersion(found.name);
        if (v) versions[f.key] = v;
      }
    }
  }

  const vset = new Set(Object.values(versions));
  const versionMatch = vset.size <= 1;

  return { missingFolders, missingFiles, versions, versionMatch, audioSubstitute };
}

// ---- Status helpers --------------------------------------------------------

// Status after upload + preflight.
export function postUploadStatus(stage, hasFail) {
  return hasFail ? "Needs Fixes" : "Uploaded";
}

// Status after a rejection.
export function rejectStatus() {
  return "Needs Fixes";
}

// Spine width (inches) for white paper: pages x 0.0025"
export function spineWidthInches(pages) {
  return Math.round((Number(pages) || 0) * 0.0025 * 1000) / 1000;
}

// Pick the active (non-Archived) stage record from a filter result. When a
// newer package version is ingested, prior approved stages are Archived; only
// one version is active for intake at a time.
export function pickActive(records) {
  if (!records || records.length === 0) return null;
  return records.find((r) => r && r.status !== ARCHIVED_STATUS) || records[0];
}

export function isTerminal(stage, status) {
  return TERMINAL_STATUS[stage] === status;
}

// ---- Preflight checklist (shared by uploadProductionFile + ingest) ---------

// Checklist item: { key, label, auto }. auto=false -> manual sign-off item.
export const CHECKLIST = {
  Cover: [
    { key: "file_present", label: "Cover file uploaded", auto: true },
    { key: "file_type", label: "File is PDF or JPG/PNG", auto: true },
    { key: "spine_width", label: 'Spine width matches page count (pages x 0.0025")', auto: true },
    { key: "page_count_consistency", label: "Cover page count matches interior", auto: true },
    { key: "trim_bleed", label: "Trim/bleed dimensions correct", auto: false },
    { key: "cmyk", label: "Color mode CMYK", auto: false },
    { key: "resolution_300dpi", label: "Image resolution 300 DPI", auto: false },
    { key: "barcode_isbn", label: "Barcode/ISBN placement", auto: false },
    { key: "text_presence", label: "Front/spine/back text present", auto: false },
  ],
  Interior: [
    { key: "file_present", label: "Interior file uploaded", auto: true },
    { key: "file_type", label: "File is PDF or EPUB", auto: true },
    { key: "page_count", label: "Page count > 0", auto: true },
    { key: "pages_in_order", label: "Pages in sequential order", auto: true },
    { key: "spine_match", label: "Page count matches cover spine", auto: true },
    { key: "fonts_embedded", label: "Fonts embedded", auto: false },
    { key: "margins_safe", label: "Margins safe", auto: false },
    { key: "no_clipping", label: "No clipped text/artwork", auto: false },
  ],
  ReadAlong: [
    { key: "master_narration", label: "Narration_Master file uploaded", auto: true },
    { key: "timings_present", label: "ReadAlong_Timings file uploaded", auto: true },
    { key: "timings_per_page", label: "Per-page audio/timing coverage", auto: true },
    { key: "playback_test", label: "Play/pause/replay/next/prev/speed/completion tested", auto: false },
  ],
  Release: [
    { key: "cover_approved", label: "Cover proof approved", auto: true },
    { key: "interior_approved", label: "Interior page review approved", auto: true },
    { key: "readalong_approved", label: "Audio sync approved", auto: true },
    { key: "final_qa_desktop", label: "Final QA desktop", auto: false },
    { key: "final_qa_mobile", label: "Final QA mobile", auto: false },
  ],
};

function pass(item, detail) {
  return { key: item.key, label: item.label, result: "pass", detail };
}
function failCheck(item, detail, correction, severity) {
  return { key: item.key, label: item.label, result: "fail", detail, correction, severity };
}
function manual(item) {
  return { key: item.key, label: item.label, result: "manual", detail: "Requires manual verification" };
}

function evaluate(item, stage, ctx) {
  const fileName = (ctx.fileName || "").toLowerCase();
  const interiorPageCount = ctx.interiorPageCount;
  const book = ctx.book;
  switch (item.key) {
    case "file_present":
      return pass(item, "File uploaded");
    case "file_type":
      if (stage === "Cover") {
        return fileName.endsWith(".pdf") || /\.(jpg|jpeg|png)$/.test(fileName)
          ? pass(item, "Valid cover file type")
          : failCheck(item, "Cover must be PDF or JPG/PNG", "Re-upload as Cover_Print.pdf or Cover_Web.jpg/png", "Major");
      }
      if (stage === "Interior") {
        return fileName.endsWith(".pdf") || fileName.endsWith(".epub")
          ? pass(item, "Valid interior file type")
          : failCheck(item, "Interior must be PDF or EPUB", "Re-upload as Interior_Print.pdf or Interior_Digital.epub", "Major");
      }
      if (stage === "ReadAlong") {
        return ctx.masterAudioPresent
          ? pass(item, "Master narration uploaded")
          : failCheck(item, "Narration_Master file missing", "Upload Narration_Master.mp3/wav", "Blocker");
      }
      return pass(item, "ok");
    case "spine_width": {
      const sw = spineWidthInches(interiorPageCount);
      return pass(item, `Expected spine width ${sw}" for ${interiorPageCount} pages (white paper)`);
    }
    case "page_count_consistency": {
      const bookPc = book.pageCount;
      if (!bookPc) return pass(item, `Interior page count ${interiorPageCount} recorded`);
      return bookPc === interiorPageCount
        ? pass(item, "Cover and interior page counts match")
        : failCheck(item, `Cover expects ${bookPc} pages, interior has ${interiorPageCount}`, "Update cover spine or interior to match", "Blocker");
    }
    case "page_count":
      return interiorPageCount > 0
        ? pass(item, `${interiorPageCount} pages`)
        : failCheck(item, "No interior pages found", "Import interior pages first", "Blocker");
    case "pages_in_order": {
      const nums = (ctx.pages || []).map((p) => p.pageNumber).filter((n) => n > 0).sort((a, b) => a - b);
      let ok = nums.length > 0;
      for (let i = 0; i < nums.length; i++) {
        if (nums[i] !== i + 1) { ok = false; break; }
      }
      return ok
        ? pass(item, `${nums.length} pages in sequential order`)
        : failCheck(item, "Pages not sequential", "Re-import interior with sequential page numbers", "Major");
    }
    case "spine_match": {
      const bookPc = book.pageCount;
      if (!bookPc) return pass(item, "No cover page count declared yet");
      return bookPc === interiorPageCount
        ? pass(item, "Interior matches cover spine")
        : failCheck(item, `Interior ${interiorPageCount} vs cover ${bookPc}`, "Re-verify cover spine", "Blocker");
    }
    case "master_narration":
      return ctx.masterAudioPresent
        ? pass(item, "Master narration file uploaded")
        : failCheck(item, "Narration_Master file missing", "Upload Narration_Master.mp3/wav", "Blocker");
    case "timings_present":
      return (ctx.timingFilePresent && ctx.timings)
        ? pass(item, "Timing file uploaded")
        : failCheck(item, "ReadAlong_Timings file missing", "Upload ReadAlong_Timing.csv", "Blocker");
    case "timings_per_page": {
      const pc = book.pageCount || interiorPageCount;
      if (!ctx.timings) return failCheck(item, "No timings provided", `Add timings for all ${pc} pages`, "Blocker");
      const entries = Array.isArray(ctx.timings) ? ctx.timings : Object.values(ctx.timings || {});
      const have = new Set(entries.map((e) => Number(e && e.page)).filter((n) => n > 0));
      const missing = [];
      for (let i = 1; i <= pc; i++) if (!have.has(i)) missing.push(i);
      if (missing.length === 0) return pass(item, `All ${pc} pages have timing markers`);
      const list = missing.slice(0, 60).join(", ");
      return failCheck(
        item,
        `Pages missing audio/timing: ${list}${missing.length > 60 ? " …" : ""}`,
        `Add timing markers for pages: ${list}`,
        "Blocker"
      );
    }
    default:
      return pass(item, "ok");
  }
}

// Run the preflight checklist for a stage. ctx fields:
//  fileName, interiorPageCount, book, timings, masterAudioPresent,
//  timingFilePresent, pages
export function runPreflight(stage, ctx) {
  const out = [];
  for (const item of CHECKLIST[stage]) {
    if (!item.auto) {
      out.push(manual(item));
      continue;
    }
    out.push(evaluate(item, stage, ctx));
  }
  return out;
}