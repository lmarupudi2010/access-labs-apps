import { base44 } from "@/api/base44Client";

// Client helpers for the "Record your own voice" premium perk. Recordings are
// private to the owner (RLS: created_by_id only). Audio blobs are uploaded to
// private storage (UploadPrivateFile -> file_uri); playback URLs are minted
// server-side by getRecordingPlayback after the entitlement gate is re-checked.

export async function listRecordings(bookId) {
  if (!bookId) return [];
  try {
    return await base44.entities.UserBookRecording.filter({ book_id: bookId });
  } catch {
    return [];
  }
}

export async function saveRecording({ bookId, title, voiceLabel, tracks, profileId }) {
  const res = await base44.functions.invoke("saveUserRecording", {
    bookId,
    title,
    voiceLabel,
    tracks,
    profileId: profileId || null,
  });
  return res?.data?.recording || null;
}

export async function getRecordingPlayback(recordingId) {
  const res = await base44.functions.invoke("getRecordingPlayback", { recordingId });
  return res?.data || null;
}

export async function deleteRecording(recordingId) {
  try {
    await base44.entities.UserBookRecording.delete(recordingId);
    return true;
  } catch {
    return false;
  }
}

// Upload a recorded audio blob to private storage; returns the private file_uri.
export async function uploadRecordingBlob(file) {
  const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
  return file_uri;
}