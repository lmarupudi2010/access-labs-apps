import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { scanIntakePackages } from '../../shared/driveIntake.ts';

// Admin-only: scan the owner's Google Drive for the final book intake
// convention. The only monitored root is "Books_Upload_Ready"; each child is a
// book folder named NNN_Title-Name/ containing the six numbered subfolders
// (01_Cover .. 06_QA). Returns a preview list of packages with their folder
// structure, detected files, parsed versions, and validation flags — no file
// contents are downloaded and no Drive folder IDs leak to guest APIs.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'admin only' }, { status: 403 });
    }
    const result = await scanIntakePackages(base44);
    return Response.json(result);
  } catch (error) {
    return internalError(error, "driveScan");
  }
}