import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { scanIntakePackages } from '../../shared/driveIntake.ts';
import { ingestPackage } from '../../shared/bookIngest.ts';
import { ARCHIVED_STATUS } from '../../shared/productionStages.ts';
import { isPlatformAuthorized } from '../../shared/functionAuth.ts';

// Automated Drive intake watcher. Triggered by the Google Drive connector
// (googledrive "changes" webhook) via a workflow. Drive webhooks only signal
// that something changed — the body is empty — so on each fire we re-scan the
// Books_Upload_Ready root and ingest any NEW complete, valid package (all six
// subfolders present, all required files present, versions match) that has
// not already been ingested for its version. Partial / already-ingested
// packages are skipped. Authorization: the platform's workflow call resolves an
// admin identity, which the handler verifies; all work runs as the service role.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const data = (body && body.data) || {};
    const meta = data._provider_meta || {};
    const state = meta['x-goog-resource-state'];

    // 'sync' is the initial webhook registration ack — nothing to import yet.
    if (state === 'sync') return Response.json({ status: 'sync_ack' });

    // Reject anonymous direct callers; allow admin + platform workflow calls.
    if (!(await isPlatformAuthorized(req, base44))) {
      return Response.json({ error: 'unauthorized' }, { status: 403 });
    }

    // Re-scan the intake folder for packages.
    const { groups, uploadRootFound } = await scanIntakePackages(base44);
    if (!uploadRootFound) return Response.json({ status: 'no_root', ingested: [], skipped: [] });

    const ingested = [];
    const skipped = [];
    for (const pkg of groups) {
      // Only auto-import complete, valid packages.
      const complete =
        pkg.missingFolders.length === 0 && pkg.missingFiles.length === 0 && pkg.versionMatch;
      if (!complete) {
        skipped.push({ titleId: pkg.titleId, reason: 'incomplete' });
        continue;
      }

      // Package version = first non-null version across folders.
      const pkgVersion = Object.values(pkg.versions || {}).find((v) => v) || null;

      // Dedup: skip if an active (non-archived) stage already exists for this
      // title_id + version (same version already ingested).
      const stages = await base44.asServiceRole.entities.ProductionStage.filter(
        { title_id: pkg.titleId },
        null,
        50
      );
      const activeStages = (stages || []).filter((s) => s.status !== ARCHIVED_STATUS);
      const alreadyIngested = pkgVersion
        ? activeStages.some((s) => s.file_version === pkgVersion)
        : activeStages.length > 0;
      if (alreadyIngested) {
        skipped.push({ titleId: pkg.titleId, reason: 'already_ingested' });
        continue;
      }

      // Ingest the package (downloads + stores files, creates stages + issues).
      try {
        const result = await ingestPackage(base44, {
          bookId: pkg.matchedBookId || null,
          titleId: pkg.titleId,
          folders: pkg.folders,
          reviewer: 'drive-watch-sync',
        });
        ingested.push({ titleId: pkg.titleId, bookId: result.bookId });
      } catch (e) {
        skipped.push({ titleId: pkg.titleId, reason: 'error', error: e.message });
      }
    }

    return Response.json({ status: 'processed', total: groups.length, ingested, skipped });
  } catch (error) {
    return internalError(error, "driveWatchSync");
  }
}