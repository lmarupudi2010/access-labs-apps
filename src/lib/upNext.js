import { base44 } from "@/api/base44Client";

// The child's "Up next" path, computed on the server from real records. Reads
// work for the profile's own parent; pin / hide / show are parent actions.
export async function fetchUpNext(profileId) {
  if (!profileId) return null;
  try {
    const res = await base44.functions.invoke("upNext", { action: "get", profileId });
    return res?.data || null;
  } catch {
    return null;
  }
}

export async function updateUpNext(profileId, action, bookId) {
  const res = await base44.functions.invoke("upNext", { action, profileId, bookId });
  return res?.data || null;
}