import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { clearTeacherVerification, recordTeacherVerification } from '../../shared/teacherAccess.ts';

// Teacher verification is an admin decision. Only this function writes
// UserProfile.teacherVerification / teacherVerifiedAt (the profile entity lets a
// user edit their own row, so the trusted write lives here behind an explicit
// admin check). The 30-day trial counts from teacherVerifiedAt, which is stamped
// the first time a teacher is marked verified and never moved afterwards.
//
//   list — every profile that has asked to be verified, with email and state
//   set  — unverified | pending | verified, for one profile
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');
    const profiles = base44.asServiceRole.entities.UserProfile;

    if (action === 'list') {
      const rows = await profiles.filter(
        { teacherVerification: { $in: ['pending', 'verified'] } },
        '-updated_date',
        100
      );
      const users = await base44.asServiceRole.entities.User.list().catch(() => []);
      const byId = new Map((users || []).map((u) => [u.id, u]));
      return Response.json({
        ok: true,
        teachers: (rows || []).map((row) => ({
          profileId: row.id,
          userId: row.userId,
          state: row.teacherVerification || 'unverified',
          verifiedAt: row.teacherVerifiedAt || null,
          email: byId.get(row.userId)?.email || '',
          displayName: row.displayName || '',
        })),
      });
    }

    if (action === 'set') {
      const profileId = String(body.profileId || '');
      const state = String(body.state || '');
      if (!['unverified', 'pending', 'verified'].includes(state)) {
        return Response.json({ error: 'Unknown state' }, { status: 400 });
      }
      const row = await profiles.get(profileId).catch((e) =>
        e.status === 404 ? null : Promise.reject(e)
      );
      if (!row) return Response.json({ error: 'Profile not found' }, { status: 404 });

      const patch = { teacherVerification: state };
      // The trial clock starts when verification happens, once.
      if (state === 'verified' && !row.teacherVerifiedAt) {
        patch.teacherVerifiedAt = new Date().toISOString();
      }
      await profiles.update(profileId, patch);

      // The trusted record every teacher-only check reads. Only an admin or a
      // redeemed school code can write it; the profile row above is a mirror.
      if (state === 'verified') {
        await recordTeacherVerification(base44, {
          userId: row.userId,
          schoolName: row.teacherSchool || '',
          schoolCode: row.teacherSchoolCode || '',
          verifiedBy: 'admin',
          verifiedAt: patch.teacherVerifiedAt || row.teacherVerifiedAt || undefined,
        });
      } else {
        await clearTeacherVerification(base44, row.userId);
      }

      return Response.json({ ok: true, teacherVerification: state, teacherVerifiedAt: patch.teacherVerifiedAt || row.teacherVerifiedAt || null });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('adminTeacherVerification failed', error);
    return internalError(error, 'adminTeacherVerification');
  }
}