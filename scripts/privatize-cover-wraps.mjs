#!/usr/bin/env node
// Move Book.coverWrapPdfUrl into private storage (mp/private/...) and clear the
// public field. Writes sourceCoverPdfUrl (live admin-only field) and also
// privateFiles.coverWrap when the published schema accepts that key.
//
// Dry run by default:
//   BASE44_API_KEY=... node scripts/privatize-cover-wraps.mjs
//   BASE44_API_KEY=... node scripts/privatize-cover-wraps.mjs --apply
//   BASE44_API_KEY=... node scripts/privatize-cover-wraps.mjs --apply --limit 5

import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const APP = process.env.BASE44_APP_ID || "6aac5b702d3cebcc19353126";
const KEY = process.env.BASE44_API_KEY || process.env.base44_api_key;
const BASE = `https://app.base44.com/api/apps/${APP}`;

if (!KEY) {
  console.error("set BASE44_API_KEY");
  process.exit(1);
}

const opts = { apply: false, limit: Infinity };
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === "--apply") opts.apply = true;
  else if (process.argv[i] === "--limit") opts.limit = Number(process.argv[++i]) || 0;
  else throw new Error(`unknown argument ${process.argv[i]}`);
}

const headers = { Authorization: `Bearer ${KEY}`, Accept: "application/json" };

async function api(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { ...headers, "Content-Type": "application/json" } : headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${String(text).slice(0, 300)}`);
  return data;
}

async function listBooks() {
  const rows = [];
  for (let skip = 0; skip < 5000; skip += 100) {
    const data = await api("GET", `/entities/Book?limit=100&skip=${skip}`);
    const items = Array.isArray(data) ? data : data?.items || [];
    rows.push(...items);
    if (items.length < 100) break;
  }
  return rows;
}

async function uploadPrivate(bytes, filename) {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "application/pdf" }), filename);
  const res = await fetch(`${BASE}/integration-endpoints/Core/UploadPrivateFile`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}` },
    body: form,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) throw new Error(`UploadPrivateFile ${res.status} ${String(text).slice(0, 300)}`);
  const uri = data?.file_uri || data?.fileUri;
  if (!uri || !String(uri).startsWith("mp/private/")) {
    throw new Error(`UploadPrivateFile missing mp/private uri: ${JSON.stringify(data)}`);
  }
  return String(uri);
}

function fileNameFromUrl(url, fallback) {
  try {
    const base = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
    if (/\.pdf$/i.test(base)) return base.replace(/[^\w.\-]+/g, "_");
  } catch {
    /* ignore */
  }
  return fallback;
}

const books = (await listBooks()).filter((b) => String(b.coverWrapPdfUrl || "").trim());
console.log(`${opts.apply ? "APPLY" : "DRY RUN"}: ${books.length} books with coverWrapPdfUrl`);

const results = [];
let done = 0;
for (const book of books) {
  if (done >= opts.limit) break;
  const url = String(book.coverWrapPdfUrl || "").trim();
  const existingPrivate =
    book.privateFiles && typeof book.privateFiles === "object" ? { ...book.privateFiles } : {};
  const already = String(existingPrivate.coverWrap || "").trim();
  const row = {
    id: book.id,
    title: book.title,
    folder: book.folderNumber ?? null,
    catalog: book.catalogNumber ?? null,
    publicUrl: url,
    existingPrivate: already || null,
  };

  if (!opts.apply) {
    row.action = already ? "would clear public (private already set)" : "would upload private + clear public";
    results.push(row);
    done += 1;
    continue;
  }

  try {
    let ref = already;
    if (!ref) {
      const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(180000) });
      if (!res.ok) throw new Error(`download ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      const name = fileNameFromUrl(url, `${book.folderNumber || book.id}_Cover-Wrap.pdf`);
      ref = await uploadPrivate(bytes, name);
      row.uploadedBytes = bytes.length;
    }
    existingPrivate.coverWrap = ref;
    // sourceCoverPdfUrl is the live schema holder; privateFiles.coverWrap is
    // kept too so a later schema publish does not need a second upload.
    await api("PUT", `/entities/Book/${book.id}`, {
      privateFiles: existingPrivate,
      sourceCoverPdfUrl: ref,
      coverWrapPdfUrl: "",
    });
    row.action = already ? "cleared public" : "uploaded private + cleared public";
    row.privateRef = ref;
    done += 1;
    console.log(`ok ${done}/${Math.min(books.length, opts.limit)} ${book.title}`);
  } catch (error) {
    row.action = "error";
    row.error = error?.message || String(error);
    console.error(`fail ${book.title}: ${row.error}`);
  }
  results.push(row);
}

const outPath = join(tmpdir(), `privatize-cover-wraps-${Date.now()}.json`);
writeFileSync(outPath, JSON.stringify({ mode: opts.apply ? "apply" : "dry", count: results.length, results }, null, 2));
console.log(JSON.stringify({ mode: opts.apply ? "apply" : "dry", processed: results.length, outPath }, null, 2));
