/**
 * Tiny fixture test: generate + decode-verify Canva QR PNGs in a temp dir.
 * Does not touch F: or G:.
 *
 *   cd scripts/qr-rebuild && npm test
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { loadMapping } from "../lib/mapping.mjs";
import { normalizeCanvaShareUrl } from "../lib/canvaUrl.mjs";
import { generateAndVerify, decodeQrPng, PRINT_QR_DEFAULTS } from "../lib/qr.mjs";
import { bookPaths, DEFAULT_QR_RELPATH } from "../lib/paths.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const SAMPLE_CSV = path.join(ROOT, "sample-mapping.csv");

test("PRINT_QR_DEFAULTS use error correction H and print-sized width", () => {
  assert.equal(PRINT_QR_DEFAULTS.errorCorrectionLevel, "H");
  assert.ok(PRINT_QR_DEFAULTS.width >= 1000);
});

test("normalizeCanvaShareUrl accepts /view and /s/ only", () => {
  assert.equal(
    normalizeCanvaShareUrl("https://www.canva.com/design/DAGabc/view").ok,
    true,
  );
  assert.equal(normalizeCanvaShareUrl("https://www.canva.com/s/xyz").ok, true);
  assert.equal(
    normalizeCanvaShareUrl("https://www.canva.com/design/DAGabc/edit").ok,
    false,
  );
  assert.equal(
    normalizeCanvaShareUrl("https://accesslabsapps.com/read/sea-life-coloring-book").ok,
    false,
  );
  assert.equal(
    normalizeCanvaShareUrl("https://accesslabsapps.com/color/sea-life/1").ok,
    false,
  );
});

test("sample-mapping.csv loads two coloring folders", () => {
  const rows = loadMapping(SAMPLE_CSV);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].folder, "589_Sea-Life-Coloring-Book");
  assert.match(rows[0].canvaUrl, /^https:\/\/www\.canva\.com\//);
});

test("generateAndVerify writes a PNG whose decode matches the Canva URL", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qr-rebuild-"));
  try {
    const rows = loadMapping(SAMPLE_CSV);
    for (const row of rows) {
      const dest = path.join(tmp, row.folder, path.win32.basename(DEFAULT_QR_RELPATH));
      const result = await generateAndVerify(row.canvaUrl, dest);
      assert.equal(result.decoded, row.canvaUrl);
      assert.ok(fs.existsSync(result.path));
      const again = decodeQrPng(result.path);
      assert.equal(again, row.canvaUrl);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("bookPaths never implies G→F (F and G stay separate roots)", () => {
  const p = bookPaths("589_Sea-Life-Coloring-Book", {
    fRoot: "/tmp/fake-F/Coloring Books",
    gRoot: "/tmp/fake-G/Coloring books",
  });
  assert.ok(p.fQr.startsWith("/tmp/fake-F/"));
  assert.ok(p.gQr.startsWith("/tmp/fake-G/"));
  assert.notEqual(p.fQr, p.gQr);
});
