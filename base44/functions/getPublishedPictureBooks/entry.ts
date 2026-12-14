import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Public reader feed. Returns only Version 2 rows that are published and
// unlocked, joined to a published title — nothing draft, ready or archived ever
// leaves this function, and no admin file links are included.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const slug = String(body.slug || '').trim();

    const versionPage = await base44.asServiceRole.entities.PictureBookVersion.filter(
      { version_number: 2, status: 'published', is_locked: false },
      { limit: 200 }
    );
    const versions = versionPage.items || versionPage || [];
    if (versions.length === 0) return Response.json(slug ? { book: null } : { books: [] });

    const titlePage = await base44.asServiceRole.entities.PictureBookTitle.filter(
      { status: 'published' },
      { limit: 200 }
    );
    const titles = new Map((titlePage.items || titlePage || []).map((title) => [title.id, title]));

    const books = versions
      .map((version) => {
        const title = titles.get(version.title_id);
        if (!title) return null;
        if (slug && String(title.slug || '') !== slug) return null;
        const files = version.files || {};
        return {
          id: title.id,
          title: title.title || '',
          book_number: title.book_number || '',
          slug: title.slug || '',
          description: title.description || '',
          cover_image_url: files.front_cover || title.cover_image_url || '',
          published_at: version.published_at || version.updated_at || '',
          version_id: version.id,
          version_number: Number(version.version_number) || 2,
          files: {
            read_along_page: files.read_along_page || '',
            parents_teachers_guide: files.parents_teachers_guide || '',
            complete_book_pdf: files.complete_book_pdf || '',
          },
        };
      })
      .filter(Boolean)
      .sort((a, b) => String(a.book_number).localeCompare(String(b.book_number)));

    if (slug) return Response.json({ book: books[0] || null });
    return Response.json({ books });
  } catch (error) {
    console.log('getPublishedPictureBooks failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}