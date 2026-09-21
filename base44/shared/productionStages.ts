// Authoritative production-pipeline definitions shared across backend functions.
// Frontend code should mirror labels from src/lib/productionStages.js (this file
// is not importable from the client bundle).

export const STAGES = ["Cover", "Interior", "ReadAlong", "Release"];

export const TERMINAL_STATUS = {
  Cover: "Proof approved",
  Interior: "Page review approved",
  ReadAlong: "Approved",
  Release: "Final QA passed",
};

export const READY_STATUS = "Ready to publish";

export const STATUS_FLOW = {
  Cover: ["Draft", "Uploaded", "Preflight passed", "Proof approved"],
  Interior: ["Draft", "Uploaded", "Preflight passed", "Page review approved"],
  ReadAlong: ["Audio uploaded", "Synced", "Playback tested", "Approved"],
  Release: ["Final QA passed", "Ready to publish"],
};

// After a successful upload + preflight (no fails), the stage advances to:
export function postUploadStatus(stage) {
  if (stage === "ReadAlong") return "Synced";
  return "Preflight passed";
}

// Reset status used after a rejection (preflight was run).
export function rejectStatus(stage, hadPreflight) {
  if (stage === "ReadAlong") return hadPreflight ? "Synced" : "Audio uploaded";
  return hadPreflight ? "Preflight passed" : "Uploaded";
}

// Spine width (inches) for white paper: pages x 0.0025"
export function spineWidthInches(pages) {
  return Math.round((Number(pages) || 0) * 0.0025 * 1000) / 1000;
}

// Checklist item: { key, label, auto }. auto=false → manual sign-off item.
export const CHECKLIST = {
  Cover: [
    { key: "file_present", label: "Cover file uploaded", auto: true },
    { key: "file_type", label: "File is Cover_Print.pdf or Cover_Web image", auto: true },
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
    { key: "file_type", label: "File is Interior_Print.pdf or Interior.epub", auto: true },
    { key: "page_count", label: "Page count > 0", auto: true },
    { key: "pages_in_order", label: "Pages in sequential order", auto: true },
    { key: "spine_match", label: "Page count matches cover spine", auto: true },
    { key: "fonts_embedded", label: "Fonts embedded", auto: false },
    { key: "margins_safe", label: "Margins safe", auto: false },
    { key: "no_clipping", label: "No clipped text/artwork", auto: false },
  ],
  ReadAlong: [
    { key: "master_narration", label: "Narration_Master file uploaded", auto: true },
    { key: "timings_present", label: "ReadAlong_Timings provided", auto: true },
    { key: "timings_per_page", label: "Sync markers for every page", auto: true },
    { key: "playback_test", label: "Play/pause/replay/next/prev/speed/completion tested", auto: false },
  ],
  Release: [
    { key: "cover_approved", label: "Cover proof approved", auto: true },
    { key: "interior_approved", label: "Interior page review approved", auto: true },
    { key: "readalong_approved", label: "ReadAlong approved", auto: true },
    { key: "final_qa_desktop", label: "Final QA desktop", auto: false },
    { key: "final_qa_mobile", label: "Final QA mobile", auto: false },
  ],
};

export function isTerminal(stage, status) {
  return TERMINAL_STATUS[stage] === status;
}