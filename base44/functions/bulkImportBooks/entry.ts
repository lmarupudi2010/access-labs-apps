import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { parseCsv } from "../../shared/csvParse.ts";

const MAX_ROWS = 500;
const CATEGORIES = ["Picture Book", "Chapter Book", "Guide", "Anthology"];

// Frozen rule for the printed QR campaign (/read/{slug}): lowercase, drop
// apostrophes, collapse non-alphanumeric runs to one hyphen, trim. Imports
// must produce exactly the slug the printed QR code points at.
function slugify(value: string): string {
  return String(value || "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toNumber(value: string): number | undefined {
  if (value === "" || value === undefined) return undefined;
  const n = Number(String(value).replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : undefined;
}

function toBool(value: string, fallback: boolean): boolean {
  const v = String(value || "").trim().toLowerCase();
  if (["true", "yes", "y", "1"].includes(v)) return true;
  if (["false", "no", "n", "0"].includes(v)) return false;
  return fallback;
}

// Admin-only CSV import for the book catalogue. Validates every row on the
// server before writing, keeps the stable fields the public pages read, and
// never touches the reader or entitlement data.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => null);
    const csv = typeof body?.csv === "string" ? body.csv : "";
    if (!csv.trim()) return Response.json({ error: "empty_csv" }, { status: 400 });

    const { headers, rows } = parseCsv(csv);
    if (!headers.length) return Response.json({ error: "no_header" }, { status: 400 });
    if (rows.length > MAX_ROWS) return Response.json({ error: "too_many_rows", max: MAX_ROWS }, { status: 400 });

    const records: Record<string, unknown>[] = [];
    const skipped: { row: number; reason: string }[] = [];

    rows.forEach((row, index) => {
      const rowNumber = index + 2; // 1-based, +1 for the header line
      const title = String(row.title || "").trim().slice(0, 200);
      if (!title) {
        skipped.push({ row: rowNumber, reason: "missing title" });
        return;
      }
      const category = CATEGORIES.includes(row.category) ? row.category : undefined;
      if (row.category && !category) {
        skipped.push({ row: rowNumber, reason: `unknown category "${row.category}"` });
        return;
      }
      const themes = String(row.themes || "").trim().slice(0, 300);
      const themeTags = String(row.theme_tags || "")
        .split(/[;,]/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 20);

      records.push({
        title,
        slug: String(row.slug || "").trim().slice(0, 70) || slugify(title),
        author: String(row.author || "").trim().slice(0, 120) || "Namu Marupudi",
        description: String(row.description || "").trim().slice(0, 2000),
        short_description: String(row.short_description || "").trim().slice(0, 200),
        long_description: String(row.long_description || "").trim().slice(0, 6000),
        themes,
        theme_tags: themeTags,
        ageRange: String(row.age_range || row.agerange || "").trim().slice(0, 40),
        age_min: toNumber(row.age_min),
        age_max: toNumber(row.age_max),
        reading_time_minutes: toNumber(row.reading_time_minutes || row.reading_minutes),
        readingLevel: String(row.readinglevel || row.reading_level || "").trim().slice(0, 60),
        price: toNumber(row.price) ?? 0,
        coverImageUrl: String(row.coverimageurl || row.cover_image_url || "").trim().slice(0, 500),
        amazon_url: String(row.amazon_url || "").trim().slice(0, 500),
        category,
        isPublished: toBool(row.ispublished, true),
        status: row.status === "draft" ? "draft" : "published",
        language: String(row.language || "en").trim().slice(0, 8),
        isbn: String(row.isbn || "").trim().slice(0, 32),
      });
    });

    if (!records.length) {
      return Response.json({ error: "no_valid_rows", skipped }, { status: 400 });
    }

    let created = 0;
    for (let i = 0; i < records.length; i += 100) {
      const chunk = records.slice(i, i + 100);
      await base44.asServiceRole.entities.Book.bulkCreate(chunk);
      created += chunk.length;
    }

    return Response.json({ ok: true, created, skipped, totalRows: rows.length });
  } catch (error) {
    return internalError(error, "bulkImportBooks");
  }
}