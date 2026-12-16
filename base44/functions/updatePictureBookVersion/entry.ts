import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  resolveEditor,
  PICTURE_BOOK_FILE_KEYS,
  PICTURE_BOOK_STATUSES,
} from '../../shared/pictureBookAccess.ts';

// Saves an editor's changes to a Version 2 record and writes one history row per
// changed field. Version 1 (or anything locked) is refused outright.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const isEditor = await resolveEditor(base44, user);
    if (!isEditor) return Response.json({ error: 'Editors only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const versionId = String(body.versionId || '').trim();
    if (!versionId) return Response.json({ error: 'versionId is required' }, { status: 400 });

    const version = await base44.asServiceRole.entities.PictureBookVersion
      .get(versionId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!version) return Response.json({ error: 'Version not found' }, { status: 404 });

    if (Number(version.version_number) === 1 || version.is_locked === true) {
      return Response.json({ error: 'Version 1 is locked and cannot be edited.' }, { status: 403 });
    }

    const now = new Date().toISOString();
    const patch = { updated_at: now };
    const changes = [];

    if (body.status !== undefined) {
      const nextStatus = String(body.status || '').trim();
      if (!PICTURE_BOOK_STATUSES.includes(nextStatus)) {
        return Response.json({ error: 'Unknown status' }, { status: 400 });
      }
      if (nextStatus !== version.status) {
        patch.status = nextStatus;
        changes.push({ field: 'status', old_value: version.status || '', new_value: nextStatus });
        if (nextStatus === 'published') patch.published_at = now;
      }
    }

    if (body.files && typeof body.files === 'object') {
      const merged = { ...(version.files || {}) };
      let filesChanged = false;
      for (const key of PICTURE_BOOK_FILE_KEYS) {
        if (!(key in body.files)) continue;
        const nextValue = String(body.files[key] ?? '').trim();
        const previous = String(merged[key] ?? '');
        if (nextValue === previous) continue;
        merged[key] = nextValue;
        filesChanged = true;
        changes.push({ field: key, old_value: previous, new_value: nextValue });
      }
      if (filesChanged) patch.files = merged;
    }

    if (changes.length === 0) {
      return Response.json({ version, changes: [], unchanged: true });
    }

    const updated = await base44.asServiceRole.entities.PictureBookVersion.update(versionId, patch);

    await base44.asServiceRole.entities.PictureBookChange.bulkCreate(
      changes.map((change) => ({
        version_id: versionId,
        title_id: version.title_id,
        title_name: version.title_name || '',
        version_number: Number(version.version_number),
        changed_at: now,
        editor_email: user.email || '',
        field: change.field,
        old_value: change.old_value,
        new_value: change.new_value,
        note: '',
      }))
    );

    // The reader lists a title only while it is published, and always serves the
    // title's current version, so the title is kept in step with its Version 2.
    const titlePatch = { current_version: 2 };
    if (patch.status) titlePatch.status = patch.status;
    const frontCover = patch.files ? patch.files.front_cover : '';
    if (frontCover) titlePatch.cover_image_url = frontCover;
    await base44.asServiceRole.entities.PictureBookTitle
      .update(version.title_id, titlePatch)
      .catch((e) => console.log('title sync skipped:', e.message));

    return Response.json({ version: updated, changes });
  } catch (error) {
    console.log('updatePictureBookVersion failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}