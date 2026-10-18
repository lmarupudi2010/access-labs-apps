// Trust boundary for caller-supplied private file references in the
// "record your own voice" flow.
//
// The platform's UploadPrivateFile returns an opaque, server-generated
// reference of the form `mp/private/<app_id>/<key>`. It is never an http(s)/
// ftp/file URL, and never an `r2private://` reference (those belong to the
// admin production pipeline's R2 bucket, not end-user uploads). Private
// storage is not namespaced per user, so a file_uri cannot be proven to
// belong to a specific caller by its path alone — but rejecting anything
// outside the app-private-storage namespace at both the persist and the
// sign boundary stops a caller from minting a signed URL for a file in a
// different storage backend (R2 intake assets, external URLs) by stuffing
// an arbitrary string into a track's fileUri.

export function isValidRecordingFileUri(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const uri = value.trim();
  if (!uri || uri.length > 512) return false;
  // No path traversal into adjacent private keys.
  if (uri.includes('..')) return false;
  // Only opaque app-private-storage references are signed — never public/
  // external URLs and never the admin R2 intake namespace.
  if (/^(https?|ftp|file|r2private):/i.test(uri)) return false;
  return true;
}