// Shared authorization for privileged maintenance / workflow-invoked backend
// functions (Drive intake, weekly digest, entitlement revert, intake recompute).
//
// Authorization requires a real, verifiable identity: the caller must be a
// signed-in admin (`base44.auth.me()` → role "admin"). That covers manual admin
// calls and admin-dashboard invocations, and it rejects anonymous direct HTTP
// calls.
//
// A request header is NOT proof of origin: on a direct HTTP call to a function
// URL the headers are fully attacker-controlled, so the mere presence of a
// value such as `base44-service-authorization` must never authorize a request.

export async function isPlatformAuthorized(req, base44) {
  const user = await base44.auth.me().catch(() => null);
  return !!(user && user.role === 'admin');
}