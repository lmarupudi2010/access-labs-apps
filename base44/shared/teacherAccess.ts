// A teacher's verified status lives in TeacherVerification, an admin-only entity
// that only redeemTeacherCode and adminTeacherVerification write (service role).
//
// UserProfile is editable by its owner, so its teacher fields are a display
// mirror for the teacher's own screens and are never used to decide who gets
// teacher-only data, a trial, or a stamped download.

export async function verifiedTeacher(base44: any, userId: string) {
  if (!userId) return null;
  const rows = await base44.asServiceRole.entities.TeacherVerification.filter(
    { userId, isActive: true },
    '-created_date',
    1
  ).catch(() => []);
  return (rows || [])[0] || null;
}

export async function isVerifiedTeacher(base44: any, user: any) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return Boolean(await verifiedTeacher(base44, user.id));
}

// Stamps a teacher as verified once. verifiedAt is only set the first time, so a
// second redemption cannot restart the trial.
export async function recordTeacherVerification(
  base44: any,
  { userId, schoolName, schoolCode, verifiedBy, verifiedAt }: any
) {
  if (!userId) return null;
  const rows = await base44.asServiceRole.entities.TeacherVerification.filter(
    { userId },
    '-created_date',
    1
  ).catch(() => []);
  const row = (rows || [])[0] || null;
  const patch = {
    userId,
    schoolName: schoolName || '',
    schoolCode: schoolCode || '',
    verifiedAt: verifiedAt || new Date().toISOString(),
    verifiedBy: verifiedBy === 'admin' ? 'admin' : 'school_code',
    isActive: true,
  };
  if (row) return await base44.asServiceRole.entities.TeacherVerification.update(row.id, patch);
  return await base44.asServiceRole.entities.TeacherVerification.create(patch);
}

export async function clearTeacherVerification(base44: any, userId: string) {
  if (!userId) return null;
  const rows = await base44.asServiceRole.entities.TeacherVerification.filter(
    { userId },
    '-created_date',
    1
  ).catch(() => []);
  const row = (rows || [])[0] || null;
  if (!row) return null;
  return await base44.asServiceRole.entities.TeacherVerification.update(row.id, { isActive: false });
}