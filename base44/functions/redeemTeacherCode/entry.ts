import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { checkIpRateLimit } from '../../shared/ipRateLimit.ts';
import { recordTeacherVerification, verifiedTeacher } from '../../shared/teacherAccess.ts';

// School access codes: the only way a teacher becomes verified.
//
// The teacher types the code their school gave them. Nothing about trust comes
// from the client: the code is looked up server-side, and this function is the
// only writer of UserProfile.teacherVerification / teacherVerifiedAt /
// teacherSchool, so a teacher cannot verify themselves by editing their own
// profile row. teacherVerifiedAt is stamped once and never moved, which is what
// the 30-day teacher trial counts from.
//
// Redemption is a deliberate no-op for a teacher who is already verified, so a
// second code cannot restart the trial or land on another school.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // A code can be guessed, so attempts are capped per caller: ten tries in
    // ten minutes is far more than a real teacher needs.
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: 'redeem_teacher_code',
      windowMs: 10 * 60 * 1000,
      max: 10,
    });
    if (!allowed) {
      return Response.json({ error: 'Too many attempts. Please wait a few minutes.' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const submitted = String(body.code || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (submitted.length < 4 || submitted.length > 20) {
      return Response.json(
        { error: 'That code does not look right. Please check it with your school office.' },
        { status: 400 }
      );
    }

    const { SchoolAccessCode, UserProfile } = base44.asServiceRole.entities;

    const matches = await SchoolAccessCode.filter({ code: submitted, isActive: true });
    const school = (matches || [])[0];
    if (!school) {
      return Response.json(
        { error: 'That code was not recognised. Please check it with your school office.' },
        { status: 400 }
      );
    }

    // The trusted record is the one that decides everything; the profile row is
    // only a display mirror for the teacher's own screens.
    const already = await verifiedTeacher(base44, user.id);
    const existing = await UserProfile.filter({ userId: user.id }, '-created_date', 1);
    const profile = (existing || [])[0] || null;

    if (already) {
      return Response.json({
        ok: true,
        alreadyVerified: true,
        teacherVerification: 'verified',
        teacherVerifiedAt: already.verifiedAt,
        teacherSchool: already.schoolName || '',
        teacherSchoolCode: already.schoolCode || '',
      });
    }

    const verifiedAt = new Date().toISOString();
    const patch = {
      teacherVerification: 'verified',
      teacherVerifiedAt: verifiedAt,
      teacherSchool: school.schoolName,
      // Kept so the printables this teacher downloads can be stamped with the
      // code their school was given, without ever asking them to retype it.
      teacherSchoolCode: school.code,
    };

    // Written first, and only here, in an entity no account can edit itself.
    await recordTeacherVerification(base44, {
      userId: user.id,
      schoolName: school.schoolName,
      schoolCode: school.code,
      verifiedBy: 'school_code',
      verifiedAt,
    });

    if (profile) {
      await UserProfile.update(profile.id, patch);
    } else {
      await UserProfile.create({ userId: user.id, ...patch });
    }

    await SchoolAccessCode.update(school.id, {
      redeemedCount: Number(school.redeemedCount || 0) + 1,
      lastRedeemedAt: verifiedAt,
    });

    return Response.json({
      ok: true,
      teacherVerification: 'verified',
      teacherVerifiedAt: verifiedAt,
      teacherSchool: school.schoolName,
      teacherSchoolCode: school.code,
    });
  } catch (error) {
    console.error('redeemTeacherCode failed', error);
    return internalError(error, 'redeemTeacherCode');
  }
}