import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { norm } from '../../shared/driveIntake.ts';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';

// Automated Drive storybook PDF watcher. Triggered by the Google Drive
// connector "changes" webhook (via the Drive Intake Watcher workflow) or by an
// admin manual button. Authorization: an authenticated admin identity is
// required (shared/functionAuth.ts) — request headers cannot authorize this. Scans the Storybook_PDFs_Upload folder for new PDF
// files and imports each one into the shared storybook catalog:
//   - Exports the PDF text via the Drive API (text/plain export, split on \f
//     form-feed to get per-page text — no server-side canvas needed).
//   - Downloads and stores the PDF privately (sourcePdfUrl) for future
//     re-processing (illustration rendering, OCR).
//   - Creates a Storybook record (isCatalog=true, importStatus='ready') and
//     StorybookPage records(s) with the extracted text.
//   - Generates end-of-book activities via InvokeLLM (best-effort).
// Dedup: skips PDFs whose title slug already matches an existing Storybook.

const STORYBOOK_PDFS_FOLDER = 'Storybook_PDFs_Upload';
const MAX_PAGES = 200;
const MAX_TEXT_CHARS = 60000;

async function driveList(q, fields, auth) {
  const items = [];
  let pageToken = null;
  do {
    const params = new URLSearchParams({ q, fields: `${fields},nextPageToken`, pageSize: '1000' });
    if (pageToken) params.set('pageToken', pageToken);
    const r = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, { headers: auth });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      throw new Error(`Drive list failed (${r.status}): ${t.slice(0, 160)}`);
    }
    const j = await r.json();
    items.push(...(j.files || []));
    pageToken = j.nextPageToken || null;
  } while (pageToken);
  return items;
}

function titleFromFilename(name) {
  const base = (name || '')
    .replace(/\.pdf$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!base) return 'Untitled Story';
  return base.replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({})) || {};
    const data = (body && body.data) || {};
    const meta = data._provider_meta || {};
    const state = meta['x-goog-resource-state'];

    // 'sync' is the initial webhook registration ack — nothing to import yet.
    if (state === 'sync') return Response.json({ status: 'sync_ack' });

    // Auth: allow platform workflow calls and admin manual calls; reject
    // anonymous direct callers.
    if (!(await isPlatformAuthorized(req, base44))) {
      return Response.json({ error: 'unauthorized' }, { status: 403 });
    }
    const user = await base44.auth.me().catch(() => null);

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    // Find the Storybook_PDFs_Upload folder.
    const folders = await driveList(
      "mimeType='application/vnd.google-apps.folder' and trashed=false",
      'files(id,name)',
      auth
    );
    const root = folders.find((f) => f.name === STORYBOOK_PDFS_FOLDER);
    if (!root) {
      return Response.json({
        status: 'no_folder',
        folder: STORYBOOK_PDFS_FOLDER,
        imported: [],
        skipped: [],
      });
    }

    // List PDFs in the folder.
    const pdfs = await driveList(
      `'${root.id}' in parents and mimeType='application/pdf' and trashed=false`,
      'files(id,name,size,modifiedTime)',
      auth
    );

    // Dedup against existing storybooks by title slug.
    const existing = await base44.asServiceRole.entities.Storybook.list(null, 500);
    const existingSlugs = new Set((existing || []).map((b) => norm(b.title)));

    const ownerId = user?.id || 'drive-sync-system';
    const imported = [];
    const skipped = [];

    for (const pdf of pdfs) {
      const title = titleFromFilename(pdf.name);
      const slug = norm(title);

      if (existingSlugs.has(slug)) {
        skipped.push({ name: pdf.name, reason: 'already_imported' });
        continue;
      }

      try {
        // Export the PDF text via Drive API (text/plain). The export uses \f
        // (form feed) as a page separator, so splitting gives per-page text.
        let pageTexts = [];
        const textRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(pdf.id)}/export?mimeType=text/plain`,
          { headers: auth }
        );
        if (textRes.ok) {
          const fullText = await textRes.text();
          pageTexts = fullText
            .split('\f')
            .map((p) => p.replace(/\s+/g, ' ').trim());
        }
        if (pageTexts.length === 0) pageTexts = [''];
        if (pageTexts.length > MAX_PAGES) pageTexts = pageTexts.slice(0, MAX_PAGES);

        // Download and store the PDF privately (for future re-processing).
        let sourcePdfUri = '';
        try {
          const dlRes = await fetch(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(pdf.id)}?alt=media`,
            { headers: auth }
          );
          if (dlRes.ok) {
            const buf = await dlRes.arrayBuffer();
            const file = new File(
              [new Blob([buf], { type: 'application/pdf' })],
              pdf.name,
              { type: 'application/pdf' }
            );
            const up = await base44.asServiceRole.integrations.Core.UploadPrivateFile({ file });
            sourcePdfUri = up.file_uri || '';
          }
        } catch {}

        // Create the Storybook (catalog = visible to all readers).
        const book = await base44.asServiceRole.entities.Storybook.create({
          title,
          author: '',
          ageRange: '',
          ownerId,
          isCatalog: true,
          coverImageUrl: '',
          pageCount: pageTexts.length,
          voiceName: 'honey',
          activityContent: '',
          sourcePdfUrl: sourcePdfUri,
          importStatus: 'ready',
        });

        // Create the page records.
        const pagePayloads = pageTexts.map((text, i) => ({
          storybookId: book.id,
          pageNumber: i + 1,
          pageText: text.slice(0, 5000),
          illustrationUrl: '',
          narrationUrl: '',
          durationMs: 0,
          ownerId,
          isCatalog: true,
        }));
        await base44.asServiceRole.entities.StorybookPage.bulkCreate(pagePayloads);

        // Best-effort activity generation.
        try {
          const storyText = pageTexts.join('\n\n').slice(0, MAX_TEXT_CHARS);
          if (storyText.trim()) {
            const llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
              prompt:
                "You are creating gentle, age-appropriate end-of-book activities for a children's picture book. " +
                "Given the story text below, produce a short set of activities for a parent to do with their child after reading.\n\n" +
                "Return JSON with:\n" +
                "- vocabulary: 4 to 6 key words, each with a simple kid-friendly definition\n" +
                "- discussionQuestions: 4 to 5 open questions about the story\n" +
                "- whatWeLearn: 2 to 3 short themes or takeaways\n" +
                "- parentsNotes: one short encouraging note to the parent\n\n" +
                "Story text:\n" + storyText,
              response_json_schema: {
                type: 'object',
                properties: {
                  vocabulary: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: { word: { type: 'string' }, definition: { type: 'string' } },
                      required: ['word', 'definition'],
                    },
                  },
                  discussionQuestions: { type: 'array', items: { type: 'string' } },
                  whatWeLearn: { type: 'array', items: { type: 'string' } },
                  parentsNotes: { type: 'string' },
                },
                required: ['vocabulary', 'discussionQuestions', 'whatWeLearn', 'parentsNotes'],
              },
            });
            const activityContent = typeof llm === 'string' ? llm : JSON.stringify(llm);
            if (activityContent) {
              await base44.asServiceRole.entities.Storybook.update(book.id, { activityContent });
            }
          }
        } catch {}

        existingSlugs.add(slug);
        imported.push({ name: pdf.name, title, bookId: book.id, pages: pageTexts.length });
      } catch (e) {
        skipped.push({ name: pdf.name, reason: 'error', error: e.message });
      }
    }

    return Response.json({
      status: 'processed',
      folder: STORYBOOK_PDFS_FOLDER,
      total: pdfs.length,
      imported,
      skipped,
    });
  } catch (error) {
    return internalError(error, "driveStorybookSync");
  }
}