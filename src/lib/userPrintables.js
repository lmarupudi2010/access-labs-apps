import { base44 } from "@/api/base44Client";
import { buildFilledPdfBlob } from "@/lib/filledPdf";
import { pdfFileName } from "@/lib/printableFill";

// Client helpers for "Fill online + save to profile". A family keeps one
// UserPrintable per printable (reopening edits rather than duplicating), the
// records are private to their owner through RLS, and filled PDFs live in
// private storage with the download link signed on demand.

export async function findSavedPrintable(userId, sourceId) {
  if (!userId || !sourceId) return null;
  const rows = await base44.entities.UserPrintable.filter(
    { user_id: userId, source_id: sourceId },
    "-updated_date",
    1
  );
  return rows[0] || null;
}

export async function listUserPrintables(userId) {
  if (!userId) return [];
  try {
    return await base44.entities.UserPrintable.filter({ user_id: userId }, "-updated_date", 100);
  } catch {
    return [];
  }
}

// `source` is { id, title, kind } — the digital product or free printable the
// sheet was filled from.
export async function saveUserPrintable({ userId, source, entries, existing }) {
  const filled_data = entries || {};
  if (existing?.id) {
    return await base44.entities.UserPrintable.update(existing.id, {
      filled_data,
      status: "saved",
    });
  }
  return await base44.entities.UserPrintable.create({
    user_id: userId,
    source_type: source.kind,
    source_id: source.id,
    source_title: source.title,
    filled_data,
    status: "saved",
  });
}

export async function deleteUserPrintable(recordId) {
  await base44.entities.UserPrintable.delete(recordId);
}

// Mint a short-lived link for a stored private PDF and open it.
export async function openStoredPdf(fileUri) {
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
    file_uri: fileUri,
  });
  window.open(signed_url, "_blank", "noopener");
}

// Build the filled sheet from the family's entries, upload it privately, keep
// its reference on the record, then open the download.
export async function exportFilledPdf({ form, entries, record }) {
  const blob = buildFilledPdfBlob(form, entries);
  const file = new File([blob], pdfFileName(form), { type: "application/pdf" });
  const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
  const updated = await base44.entities.UserPrintable.update(record.id, { pdf_url: file_uri });
  await openStoredPdf(file_uri);
  return updated;
}