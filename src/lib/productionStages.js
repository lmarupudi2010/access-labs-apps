// Frontend mirror of base44/shared/productionStages.ts (labels + helpers only).

export const STAGES = ["Cover", "Interior", "ReadAlong", "Release"];

export const TERMINAL_STATUS = {
  Cover: "Approved",
  Interior: "Approved",
  ReadAlong: "Approved",
  Release: "Approved",
};

export const READY_STATUS = "Ready to Publish";
export const ARCHIVED_STATUS = "Archived";

export const ALL_STATUSES = ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved", "Ready to Publish", "Archived"];

export const STATUS_FLOW = {
  Cover: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved", "Archived"],
  Interior: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved", "Archived"],
  ReadAlong: ["Draft", "Uploaded", "Needs Fixes", "Under Review", "Approved", "Archived"],
  Release: ["Draft", "Under Review", "Approved", "Ready to Publish", "Archived"],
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

// ---- Intake package convention (Books_Upload_Ready) -----------------------
export const INTAKE_ROOT = "Books_Upload_Ready";

export const INTAKE_FOLDERS = [
  { key: "01_Cover", label: "Cover", files: ["Cover_Print", "Cover_Web"], stage: "Cover" },
  { key: "02_Interior", label: "Interior", files: ["Interior_Print", "Interior_Digital"], stage: "Interior" },
  { key: "03_Audio", label: "Audio", files: ["Narration_Master"], stage: "ReadAlong", allowReadmeSubstitute: true },
  { key: "04_Timing", label: "Timing", files: ["ReadAlong_Timing"], stage: "ReadAlong" },
  { key: "05_Metadata", label: "Metadata", files: ["Metadata"], stage: null },
  { key: "06_QA", label: "QA", files: ["QA_Log"], stage: "Release" },
];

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

export function parseDriveVersion(fileName) {
  const s = String(fileName || "");
  const m = s.match(/_v(\d{1,3})\./i) || s.match(/v(\d{1,3})(?=\.|$)/i);
  return m ? "v" + m[1].padStart(2, "0") : null;
}

export function validateIntakePackage(pkg) {
  const folders = (pkg && pkg.folders) || {};
  const missingFolders = [];
  const missingFiles = [];
  const versions = {};
  let audioSubstitute = false;
  for (const f of INTAKE_FOLDERS) {
    const present = folders[f.key] || [];
    if (present.length === 0) missingFolders.push(f.key);
    for (const req of f.files) {
      const found = present.find((file) => String(file.name || "").toLowerCase().startsWith(req.toLowerCase()));
      if (!found) {
        if (f.allowReadmeSubstitute && present.some((file) => /readme/i.test(file.name || ""))) {
          audioSubstitute = true;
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
  return { missingFolders, missingFiles, versions, versionMatch: vset.size <= 1, audioSubstitute };
}

export function pickActive(records) {
  if (!records || records.length === 0) return null;
  return records.find((r) => r && r.status !== ARCHIVED_STATUS) || records[0];
}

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
    case "Archived":
      return "bg-zinc-200 text-zinc-600";
    default:
      return "bg-muted text-muted-foreground";
  }
}