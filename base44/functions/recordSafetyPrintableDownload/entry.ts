import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { PDFDocument, StandardFonts, degrees, rgb } from 'npm:pdf-lib@1.17.1';
import { internalError } from "../../shared/internalError.ts";
import { checkIpRateLimit } from "../../shared/ipRateLimit.ts";
import { logPrintableDownload } from "../../shared/downloadSheet.ts";

const VARIANTS = ["a4_colour", "a4_bw", "letter_colour", "letter_bw"];
const MAX_STAMP_BYTES = 15 * 1024 * 1024;

// The PDF's built-in Helvetica can only encode WinAnsi, so a name set in another
// script is reduced to what that font can draw rather than throwing a save error.
function pdfSafe(value: unknown, max = 70): string {
  const text = String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.replace(/[^\x20-\x7e\xa0-\xff]/g, "").trim().slice(0, max);
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// Who to stamp onto the sheet: only a verified teacher, resolved server-side
// from their own profile — never from anything the caller sends.
async function teacherMark(base44, user) {
  if (!user) return null;
  const base44Entities = base44.asServiceRole.entities;
  const profiles = await base44Entities.UserProfile.filter({ userId: user.id }, "-created_date", 1);
  const profile = (profiles || [])[0];
  if (!profile || !profile.teacherVerifiedAt) return null;

  const name = pdfSafe(profile.displayName || user.full_name, 60);
  const school = pdfSafe(profile.teacherSchool, 60);
  let code = pdfSafe(profile.teacherSchoolCode, 20);

  // Teachers verified before the code was kept on the profile, or by an admin,
  // still get their school's active code rather than losing the stamp.
  if (!code && profile.teacherSchool) {
    const matches = await base44Entities.SchoolAccessCode.filter({
      schoolName: profile.teacherSchool,
      isActive: true,
    });
    code = pdfSafe((matches || [])[0]?.code, 20);
  }

  if (!name && !code) return null;
  return { name, school, code };
}

// Downloads the sheet, stamps every page with the teacher's name and school
// code, and returns the file's bytes. Returns null when the source cannot be
// read, so the caller can hand back the plain sheet instead of failing.
async function stampedPdf(record, url, mark) {
  const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
  if (!res.ok) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > MAX_STAMP_BYTES) return null;

  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const foot = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const footerLine = ["Printed for " + (mark.name || "a teacher"), mark.school, mark.code ? `School code ${mark.code}` : ""]
    .filter(Boolean)
    .join("  ·  ");
  const markLine = [mark.name, mark.code].filter(Boolean).join("  ·  ");
  const teal = rgb(0.18, 0.42, 0.42);

  doc.getPages().forEach((page) => {
    const { width } = page.getSize();

    page.drawText(footerLine, {
      x: 18,
      y: 12,
      size: 8,
      font: foot,
      color: teal,
      opacity: 0.85,
    });

    if (!markLine) return;
    const size = Math.max(20, Math.min(width * 0.085, 44));
    const textWidth = bold.widthOfTextAtSize(markLine, size);
    page.drawText(markLine, {
      x: Math.max(24, (width - textWidth * 0.72) / 2),
      y: page.getSize().height / 2 - size / 2,
      size,
      font: bold,
      color: teal,
      opacity: 0.09,
      rotate: degrees(45),
    });
  });

  doc.setTitle(`${record.title || "Safety printable"} - for ${mark.name || "teacher"}`);
  doc.setCreator("Access Labs Apps");
  const out = await doc.save();
  return toBase64(out);
}

// Counts a real download and hands back the file. Public and free — the service
// role is used only to read one record, write its download counters for
// signed-out visitors, and read the caller's own teacher profile. A verified
// teacher's copy is stamped with their name and school code; everyone else gets
// the plain sheet exactly as before.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    const printableId = String(body?.printableId || "").trim();
    const variant = String(body?.variant || "").trim();
    if (!printableId || !VARIANTS.includes(variant)) {
      return Response.json({ error: "invalid_request" }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const record = await base44.asServiceRole.entities.SafetyPrintable.get(printableId).catch(() => null);
    if (!record || record.status !== "published") {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const url = record[`pdf_${variant}`];
    if (!url) return Response.json({ error: "unavailable" }, { status: 404 });

    // A person downloads a sheet by hand, so a cap this size never blocks one —
    // but a scripted caller can no longer inflate the published "Downloaded N
    // times" counters or drive endless service-role writes. Same helper and
    // budget as recordPrintableDownload.
    const allowed = await checkIpRateLimit(base44, req, {
      prefix: "safety_printable",
      windowMs: 60 * 60 * 1000,
      max: 120,
    });
    if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });

    // The same visitor counts once per sheet per day, whichever layout they
    // pick: the PDF still downloads every time, but the published counters can
    // no longer be inflated by a script.
    const counted = await checkIpRateLimit(base44, req, {
      prefix: `safety_printable_count_${printableId}`,
      windowMs: 24 * 60 * 60 * 1000,
      max: 1,
    });

    const counts: Record<string, number> = { ...(record.variant_downloads || {}) };
    let total = Number(record.download_count || 0);
    if (counted) {
      counts[variant] = Number(counts[variant] || 0) + 1;
      total += 1;
      await base44.asServiceRole.entities.SafetyPrintable.update(record.id, {
        download_count: total,
        variant_downloads: counts,
      });

      // Also written to the owner's download sheet. Best-effort: the file is
      // returned either way.
      await logPrintableDownload(base44, {
        kind: "Safety printable",
        id: record.id,
        title: record.title || "",
        category: record.category || "",
        language: record.language || "",
        variant,
      });
    }

    // A signed-in verified teacher gets the stamped copy. Anything that fails
    // here — not a teacher, an unreadable source — falls back to the plain file.
    let base64: string | null = null;
    let mark = null;
    try {
      const user = await base44.auth
        .me()
        .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
      mark = await teacherMark(base44, user);
      if (mark) base64 = await stampedPdf(record, url, mark);
    } catch (error) {
      console.error("safety printable watermark failed", record.id, error?.message);
    }

    if (base64) {
      const filename = `${record.slug || record.id}-${variant.replace(/_/g, "-")}.pdf`;
      return Response.json({
        base64,
        filename,
        watermark: mark,
        download_count: total,
        variant_downloads: counts,
      });
    }

    return Response.json({ url, download_count: total, variant_downloads: counts });
  } catch (error) {
    return internalError(error, "recordSafetyPrintableDownload");
  }
}