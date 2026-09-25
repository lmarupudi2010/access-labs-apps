// Shared authorization for workflow-invoked backend functions.
//
// Allows admin users (manual admin calls via SDK) and platform-authenticated
// calls (workflows, service-role functions.invoke) while rejecting anonymous
// direct HTTP calls. The platform signs the `base44-service-authorization`
// header with a JWT that anonymous callers cannot forge, so its presence on a
// userless request proves the call originated from the platform.

export async function isPlatformAuthorized(req, base44) {
  const user = await base44.auth.me().catch(() => null);
  if (user && user.role === 'admin') return true;
  if (!user && req.headers.get('base44-service-authorization')) return true;
  return false;
}