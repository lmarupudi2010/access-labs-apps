// Reviewer grants for the translation studio live in TranslationReviewer, an
// admin-only entity written only by translationStudio's grantAccess and
// revokeAccess actions.
//
// User.translator and User.translatorLanguages are editable by the account
// holder, so they are a display mirror for the studio's own screens and are
// never used to decide who may read, edit or mark reviewed a translation.

export async function activeReviewer(base44: any, user: any) {
  if (!user?.id) return null;
  const rows = await base44.asServiceRole.entities.TranslationReviewer.filter(
    { userId: user.id, isActive: true },
    '-created_date',
    1
  ).catch(() => []);
  return (rows || [])[0] || null;
}

export async function isActiveReviewer(base44: any, userId: string) {
  if (!userId) return false;
  const rows = await base44.asServiceRole.entities.TranslationReviewer.filter(
    { userId, isActive: true },
    '-created_date',
    1
  ).catch(() => []);
  return Boolean((rows || [])[0]);
}

export function reviewerLanguages(row: any): string[] {
  return Array.isArray(row?.languages)
    ? row.languages.filter((code: any) => typeof code === 'string' && code)
    : [];
}

export async function saveReviewerGrant(base44: any, { userId, email, languages }: any) {
  const rows = await base44.asServiceRole.entities.TranslationReviewer.filter(
    { userId },
    '-created_date',
    1
  ).catch(() => []);
  const row = (rows || [])[0] || null;
  const patch = {
    userId,
    email: email || '',
    languages: Array.isArray(languages) ? languages : [],
    isActive: true,
    grantedAt: new Date().toISOString(),
  };
  if (row) return await base44.asServiceRole.entities.TranslationReviewer.update(row.id, patch);
  return await base44.asServiceRole.entities.TranslationReviewer.create(patch);
}

export async function clearReviewerGrant(base44: any, userId: string) {
  const rows = await base44.asServiceRole.entities.TranslationReviewer.filter(
    { userId },
    '-created_date',
    1
  ).catch(() => []);
  const row = (rows || [])[0] || null;
  if (!row) return null;
  return await base44.asServiceRole.entities.TranslationReviewer.update(row.id, {
    isActive: false,
    languages: [],
  });
}