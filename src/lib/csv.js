// CSV helpers for the admin panel: building an export, reading an uploaded
// file, and triggering the download. Kept dependency-free.

function escapeCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// columns: [{ key, label }]
export function toCsv(rows, columns) {
  const header = columns.map((c) => escapeCell(c.label)).join(",");
  const body = (rows || [])
    .map((row) => columns.map((c) => escapeCell(typeof c.value === "function" ? c.value(row) : row[c.key])).join(","))
    .join("\n");
  return `${header}\n${body}`;
}

export function parseCsv(text) {
  const clean = String(text || "").replace(/^\uFEFF/, "");
  const records = [];
  let field = "";
  let record = [];
  let inQuotes = false;
  for (let i = 0; i < clean.length; i += 1) {
    const char = clean[i];
    if (inQuotes) {
      if (char === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += char;
      continue;
    }
    if (char === '"') inQuotes = true;
    else if (char === ",") {
      record.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && clean[i + 1] === "\n") i += 1;
      record.push(field);
      field = "";
      if (record.some((v) => v.trim() !== "")) records.push(record);
      record = [];
    } else field += char;
  }
  record.push(field);
  if (record.some((v) => v.trim() !== "")) records.push(record);
  return records;
}

export function downloadCsv(filename, csv) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}