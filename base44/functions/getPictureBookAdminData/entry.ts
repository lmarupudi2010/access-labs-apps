import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { resolveEditor } from '../../shared/pictureBookAccess.ts';

// Everything the publishing screens need, for admins and listed editors only.
// A caller who is not an editor gets `authorized: false` and no data at all.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ authorized: false, signedIn: false });

    const isEditor = await resolveEditor(base44, user);
    if (!isEditor) return Response.json({ authorized: false, signedIn: true });

    const body = await req.json().catch(() => ({}));
    const titleId = String(body.titleId || '').trim();

    const [titlePage, versionPage] = await Promise.all([
      base44.asServiceRole.entities.PictureBookTitle.list({ sort: 'book_number', limit: 200 }),
      base44.asServiceRole.entities.PictureBookVersion.list({ sort: '-version_number', limit: 400 }),
    ]);

    const titles = titlePage.items || titlePage || [];
    const versions = versionPage.items || versionPage || [];

    const byTitle = new Map();
    versions.forEach((version) => {
      const key = version.title_id;
      if (!byTitle.has(key)) byTitle.set(key, []);
      byTitle.get(key).push(version);
    });

    const rows = titles.map((title) => {
      const list = (byTitle.get(title.id) || [])
        .slice()
        .sort((a, b) => Number(b.version_number) - Number(a.version_number));
      const lastUpdated = list.reduce(
        (latest, version) => (String(version.updated_at || '') > latest ? String(version.updated_at || '') : latest),
        ''
      );
      return { ...title, versions: list, last_updated: lastUpdated };
    });

    const counts = {
      titles: rows.length,
      version1: versions.filter((v) => Number(v.version_number) === 1).length,
      version2: versions.filter((v) => Number(v.version_number) === 2).length,
      published: rows.filter((r) => r.status === 'published').length,
      ready: rows.filter((r) => r.status === 'ready').length,
      draft: rows.filter((r) => r.status === 'draft').length,
    };

    let changes = [];
    if (titleId) {
      const changePage = await base44.asServiceRole.entities.PictureBookChange.filter(
        { title_id: titleId },
        { sort: '-changed_at', limit: 100 }
      );
      changes = changePage.items || changePage || [];
    }

    return Response.json({
      authorized: true,
      email: user.email || '',
      titles: rows,
      counts,
      changes,
    });
  } catch (error) {
    console.log('getPictureBookAdminData failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}