import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { activeReviewer, reviewerLanguages } from '../../shared/translationReviewers.ts';

// The only server surface for the site's interface labels. SiteLabel is
// admin-only at the data layer, so a translator reaches it through here, where
// every save re-checks who is asking and which languages they may edit.
//
//   save   { language, labels: [{ key, value }] } — an empty value clears the
//          override and puts the wording built into the label file back.

const LANGUAGES = ['es', 'hi', 'te', 'ta'];
const MAX_LABELS = 200;
const MAX_KEY_CHARS = 200;
const MAX_VALUE_CHARS = 600;

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const isAdmin = user.role === 'admin';
    // Language assignments come from the admin-only TranslationReviewer record,
    // never from the caller's own editable User fields.
    const reviewer = isAdmin ? null : await activeReviewer(base44, user);
    if (!isAdmin && !reviewer) {
      return Response.json({ error: 'Translator access required' }, { status: 403 });
    }

    const assigned: string[] = isAdmin ? [] : reviewerLanguages(reviewer);
    const mayEditLanguage = (language: string) =>
      isAdmin || assigned.length === 0 || assigned.includes(language);

    const body = await req.json().catch(() => ({}));
    if (String(body.action || 'save') !== 'save') {
      return Response.json({ error: 'Unknown action' }, { status: 400 });
    }

    const language = String(body.language || '');
    if (!LANGUAGES.includes(language)) {
      return Response.json({ error: 'Unknown language' }, { status: 400 });
    }
    if (!mayEditLanguage(language)) {
      return Response.json({ error: 'You are not assigned to this language' }, { status: 403 });
    }

    const entries = Array.isArray(body.labels) ? body.labels.slice(0, MAX_LABELS) : [];
    if (entries.length === 0) return Response.json({ saved: 0, cleared: 0 });

    const existing = await base44.asServiceRole.entities.SiteLabel.filter({ language });
    const byKey = new Map<string, any>((existing || []).map((row: any) => [row.key, row]));

    const toCreate: any[] = [];
    const toUpdate: any[] = [];
    const toDelete: string[] = [];
    const now = new Date().toISOString();
    const author = user.full_name || user.email || '';

    for (const entry of entries) {
      const key = String(entry?.key || '').slice(0, MAX_KEY_CHARS).trim();
      if (!key) continue;
      const value = String(entry?.value ?? '').trim().slice(0, MAX_VALUE_CHARS);
      const row = byKey.get(key);
      if (!value) {
        if (row) toDelete.push(row.id);
        continue;
      }
      const payload = { key, language, value, updated_by_name: author, updated_at: now };
      if (row) toUpdate.push({ id: row.id, ...payload });
      else toCreate.push(payload);
    }

    if (toCreate.length > 0) await base44.asServiceRole.entities.SiteLabel.bulkCreate(toCreate);
    if (toUpdate.length > 0) await base44.asServiceRole.entities.SiteLabel.bulkUpdate(toUpdate);
    if (toDelete.length > 0) {
      await base44.asServiceRole.entities.SiteLabel.deleteMany({ id: { $in: toDelete } });
    }

    return Response.json({ saved: toCreate.length + toUpdate.length, cleared: toDelete.length });
  } catch (error: any) {
    console.error('siteLabels failed', error?.message || error);
    return Response.json({ error: 'Could not save the labels' }, { status: 500 });
  }
}