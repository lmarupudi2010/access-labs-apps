import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';

// Admin management of school access codes. The SchoolAccessCode entity is
// admin-only, so codes can never be listed or read by a teacher or visitor —
// a teacher only ever learns whether the one code they typed is good, through
// redeemTeacherCode.
//
//   list      — every code with its school, state and redemption count
//   create    — a new code for a school (generated here, never supplied)
//   setActive — retire (false) or re-open (true) one code
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;

function newSchoolCode() {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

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
    const codes = base44.asServiceRole.entities.SchoolAccessCode;

    if (action === 'list') {
      const page = await codes.filter({}, '-created_date', 100);
      const rows = Array.isArray(page) ? page : page?.items || [];
      return Response.json({
        ok: true,
        codes: rows.map((row) => ({
          id: row.id,
          code: row.code,
          schoolName: row.schoolName,
          isActive: row.isActive !== false,
          note: row.note || '',
          redeemedCount: Number(row.redeemedCount || 0),
          lastRedeemedAt: row.lastRedeemedAt || null,
        })),
      });
    }

    if (action === 'create') {
      const schoolName = String(body.schoolName || '').trim().slice(0, 120);
      if (!schoolName) return Response.json({ error: 'Please name the school.' }, { status: 400 });

      let code = newSchoolCode();
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const clash = await codes.filter({ code });
        if (!clash || clash.length === 0) break;
        code = newSchoolCode();
      }

      const created = await codes.create({
        code,
        schoolName,
        note: body.note ? String(body.note).slice(0, 300) : null,
        isActive: true,
        redeemedCount: 0,
      });
      return Response.json({ ok: true, code: created });
    }

    if (action === 'setActive') {
      const codeId = String(body.codeId || '');
      if (!codeId) return Response.json({ error: 'codeId is required' }, { status: 400 });
      const row = await codes.get(codeId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!row) return Response.json({ error: 'Code not found' }, { status: 404 });
      await codes.update(codeId, { isActive: body.isActive !== false });
      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('schoolAccessCodes failed', error);
    return internalError(error, 'schoolAccessCodes');
  }
}