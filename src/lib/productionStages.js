// Frontend mirror of base44/shared/productionStages.ts (labels + helpers only).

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

export function parseChecks(preflightResults) {
  try {
    return JSON.parse(preflightResults || "{}").checks || [];
  } catch {
    return [];
  }
}