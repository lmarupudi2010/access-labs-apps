import fs from "node:fs";
import path from "node:path";
import { assertCanvaShareUrl } from "./canvaUrl.mjs";

/**
 * Parse folder → Canva URL mappings from CSV or plain text.
 *
 * CSV (header optional):
 *   folder,canva_url
 *   589_Sea-Life-Coloring-Book,https://www.canva.com/design/.../view
 *
 * Text (one per line):
 *   589_Sea-Life-Coloring-Book<TAB or whitespace>https://www.canva.com/...
 *   # comments and blank lines ignored
 */

function splitCsvLine(line) {
  const cells = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      cells.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function looksLikeHeader(cells) {
  const joined = cells.map((c) => c.toLowerCase()).join("|");
  return (
    joined.includes("folder") ||
    joined.includes("canva") ||
    joined.includes("url") ||
    joined.includes("book")
  );
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith("#"));
  if (lines.length === 0) return [];

  let start = 0;
  const first = splitCsvLine(lines[0]);
  let folderIdx = 0;
  let urlIdx = 1;
  if (looksLikeHeader(first)) {
    folderIdx = first.findIndex((c) => /folder|book|name/i.test(c));
    urlIdx = first.findIndex((c) => /canva|url|link|share/i.test(c));
    if (folderIdx < 0) folderIdx = 0;
    if (urlIdx < 0) urlIdx = 1;
    start = 1;
  }

  const rows = [];
  for (let i = start; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    const folder = cells[folderIdx];
    const url = cells[urlIdx];
    if (!folder && !url) continue;
    rows.push({ folder: String(folder || "").trim(), canvaUrl: String(url || "").trim(), line: i + 1 });
  }
  return rows;
}

function parseText(text) {
  const rows = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw || raw.startsWith("#")) continue;
    // folder<TAB>url  or  folder  url  (URL starts with https)
    const tab = raw.indexOf("\t");
    let folder;
    let canvaUrl;
    if (tab >= 0) {
      folder = raw.slice(0, tab).trim();
      canvaUrl = raw.slice(tab + 1).trim();
    } else {
      const m = raw.match(/^(\S+)\s+(https?:\/\/\S+)\s*$/i);
      if (!m) {
        throw new Error(`Line ${i + 1}: expected "folder<TAB|space>https://..." got: ${raw}`);
      }
      folder = m[1];
      canvaUrl = m[2];
    }
    rows.push({ folder, canvaUrl, line: i + 1 });
  }
  return rows;
}

export function loadMapping(filePath) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Mapping file not found: ${abs}`);
  }
  const text = fs.readFileSync(abs, "utf8");
  const ext = path.extname(abs).toLowerCase();
  const rows = ext === ".csv" ? parseCsv(text) : parseText(text);

  const out = [];
  const seen = new Set();
  for (const row of rows) {
    if (!row.folder) throw new Error(`Line ${row.line}: missing folder name`);
    if (!row.canvaUrl) throw new Error(`Line ${row.line} (${row.folder}): missing Canva URL`);
    const key = row.folder.toLowerCase();
    if (seen.has(key)) {
      throw new Error(`Duplicate folder mapping: ${row.folder}`);
    }
    seen.add(key);
    const canvaUrl = assertCanvaShareUrl(row.canvaUrl);
    out.push({ folder: row.folder, canvaUrl });
  }
  return out;
}
