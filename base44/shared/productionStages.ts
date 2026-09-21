// Authoritative production-pipeline definitions shared across backend functions.
// Frontend code mirrors labels from src/lib/productionStages.js (this file is
// not importable from the client bundle).

export const STAGES = ["Cover", "Interior", "ReadAlong", "Release"];

// Unified status set across all stages. Terminal gate for Cover/Interior/
// ReadAlong is "Approved"; Release reaches "Ready to Publish" only via the
// setReleaseStatus gate after Final QA ("Approved").
export const TERMINAL_STATUS = {
  Cover: "Approved",
  Interior: "Approved",
  ReadAlong: "Approved",
  Release: "Approved",
};

export const READY_STATUS = "Ready to Publish";

// Linear progression: Draft -> Uploaded -> Under Review -> Approved
// (-> Ready to Publish for Release). "Needs Fixes" is a branch set by
// validation failure, not a manual step.
export const STATUS_FLOW = {
  Cover: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved"],
  Interior: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved"],
  ReadAlong: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved"],
  Release: ["Draft", "Under Review", "Approved", "Ready to Publish"],
};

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

export function isTerminal(stage, status) {
  return TERMINAL_STATUS[stage] === status;
}