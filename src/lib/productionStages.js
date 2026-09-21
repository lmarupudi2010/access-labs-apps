// Frontend mirror of base44/shared/productionStages.ts (labels + helpers only).

export const STAGES = ["Cover", "Interior", "ReadAlong", "Release"];

export const TERMINAL_STATUS = {
  Cover: "Approved",
  Interior: "Approved",
  ReadAlong: "Approved",
  Release: "Approved",
};

export const READY_STATUS = "Ready to Publish";

export const ALL_STATUSES = ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved", "Ready to Publish"];

export const STATUS_FLOW = {
  Cover: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved"],
  Interior: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved"],
  ReadAlong: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved"],
  Release: ["Draft", "Under Review", "Approved", "Ready to Publish"],
};

export const STAGE_META = {
  Cover: { color: "#2D6A6A" },
  Interior: { color: "#1C2B2A" },
  ReadAlong: { color: "#E9A23B" },
  Release: { color: "#7C3AED" },
};

export const SEVERITY_META = {
  Blocker: { color: "#DC2626" },
  Major: { color: "#E9A23B" },
  Minor: { color: "#6B7280" },
};

// The six dashboard sections, mapped onto the four stage gates.
export const SECTIONS = [
  { key: "cover", label: "Cover Upload", stage: "Cover", fileKind: "primary", checks: ["file_present", "file_type", "spine_width", "page_count_consistency", "trim_bleed", "cmyk", "resolution_300dpi", "barcode_isbn", "text_presence"] },
  { key: "interior", label: "Interior Upload", stage: "Interior", fileKind: "primary", checks: ["file_present", "file_type", "page_count", "pages_in_order", "spine_match", "fonts_embedded", "margins_safe", "no_clipping"] },
  { key: "audio", label: "Narration Audio", stage: "ReadAlong", fileKind: "primary", checks: ["master_narration", "playback_test"] },
  { key: "timing", label: "Read-Along Timing", stage: "ReadAlong", fileKind: "timing", checks: ["timings_present", "timings_per_page"] },
  { key: "qa", label: "QA Review", stage: "Release", kind: "qa" },
  { key: "publish", label: "Publish Approval", stage: "Release", kind: "publish" },
];

export function parseChecks(preflightResults) {
  try {
    return JSON.parse(preflightResults || "{}").checks || [];
  } catch {
    return [];
  }
}

export function statusBadgeClass(status) {
  switch (status) {
    case "Uploaded":
      return "bg-blue-100 text-blue-700";
    case "Needs Fixes":
      return "bg-red-100 text-red-700";
    case "Under Review":
      return "bg-amber-100 text-amber-700";
    case "Approved":
      return "bg-emerald-100 text-emerald-700";
    case "Ready to Publish":
      return "bg-emerald-600 text-white";
    default:
      return "bg-muted text-muted-foreground";
  }
}