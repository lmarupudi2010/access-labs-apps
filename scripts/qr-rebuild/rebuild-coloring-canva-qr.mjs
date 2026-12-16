#!/usr/bin/env node
/**
 * Rebuild coloring-book print QR PNGs so they encode Canva share URLs.
 *
 * Scope: coloring books → Canva only. Storybook /read QRs are out of scope.
 *
 * Safety:
 *   - Default is --dry-run (no F/G writes).
 *   - --apply writes QR + sidecar on F first, then copies F→G (never G→F).
 *   - Every generated PNG is decode-verified against the expected Canva URL.
 *
 * Usage:
 *   node rebuild-coloring-canva-qr.mjs --map sample-mapping.csv --dry-run
 *   node rebuild-coloring-canva-qr.mjs --map sample-mapping.csv --dry-run --out-dir ./out-dry
 *   node rebuild-coloring-canva-qr.mjs --map mapping.csv --apply
 *   node rebuild-coloring-canva-qr.mjs --verify-png path/to/qr.png --expect 'https://www.canva.com/s/...'
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadMapping } from "./lib/mapping.mjs";
import { assertCanvaShareUrl } from "./lib/canvaUrl.mjs";
import { generateAndVerify, decodeQrPng, PRINT_QR_DEFAULTS } from "./lib/qr.mjs";
import {
  bookPaths,
  copyFtoG,
  writeTextFile,
  DEFAULT_F_ROOT,
  DEFAULT_G_ROOT,
  DEFAULT_QR_RELPATH,
} from "./lib/paths.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function printHelp() {
  console.log(`Coloring-book Canva QR rebuild

Usage:
  node rebuild-coloring-canva-qr.mjs --map <csv|txt> [options]
  node rebuild-coloring-canva-qr.mjs --verify-png <png> --expect <url>

Options:
  --map <file>          Folder → Canva URL mapping (CSV or text)
  --dry-run             Plan only (default). No F/G writes.
  --apply               Write QR + sidecar on F, then copy F→G
  --out-dir <dir>       With --dry-run: also generate verified PNGs here
  --f-root <path>       Default: ${DEFAULT_F_ROOT}
  --g-root <path>       Default: ${DEFAULT_G_ROOT}
  --qr-relpath <rel>    Default: ${DEFAULT_QR_RELPATH}
  --no-copy-g           With --apply: write F only (skip F→G)
  --width <px>          PNG width (default ${PRINT_QR_DEFAULTS.width})
  --verify-png <png>    Decode one PNG and compare to --expect
  --expect <url>        Expected Canva URL for --verify-png
  --help                Show this help

Mapping formats:
  CSV:  folder,canva_url
  Text: folder<TAB>https://www.canva.com/...

Never runs against live books unless --apply is set.
Storybook QRs are out of scope.`);
}

function parseArgs(argv) {
  const args = {
    map: null,
    dryRun: true,
    apply: false,
    outDir: null,
    fRoot: DEFAULT_F_ROOT,
    gRoot: DEFAULT_G_ROOT,
    qrRelpath: DEFAULT_QR_RELPATH,
    copyG: true,
    width: PRINT_QR_DEFAULTS.width,
    verifyPng: null,
    expect: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v == null) throw new Error(`Missing value after ${a}`);
      return v;
    };
    switch (a) {
      case "--help":
      case "-h":
        args.help = true;
        break;
      case "--map":
        args.map = next();
        break;
      case "--dry-run":
        args.dryRun = true;
        args.apply = false;
        break;
      case "--apply":
        args.apply = true;
        args.dryRun = false;
        break;
      case "--out-dir":
        args.outDir = next();
        break;
      case "--f-root":
        args.fRoot = next();
        break;
      case "--g-root":
        args.gRoot = next();
        break;
      case "--qr-relpath":
        args.qrRelpath = next();
        break;
      case "--no-copy-g":
        args.copyG = false;
        break;
      case "--width":
        args.width = Number(next());
        if (!Number.isFinite(args.width) || args.width < 200) {
          throw new Error("--width must be a number >= 200");
        }
        break;
      case "--verify-png":
        args.verifyPng = next();
        break;
      case "--expect":
        args.expect = next();
        break;
      default:
        throw new Error(`Unknown argument: ${a}`);
    }
  }
  return args;
}

async function verifyOne(pngPath, expectUrl) {
  const expected = assertCanvaShareUrl(expectUrl);
  const decoded = decodeQrPng(pngPath);
  if (decoded !== expected) {
    console.error(`VERIFY FAIL\n  file:     ${pngPath}\n  expected: ${expected}\n  decoded:  ${decoded}`);
    process.exitCode = 1;
    return;
  }
  console.log(`VERIFY OK  ${pngPath}`);
  console.log(`  decoded: ${decoded}`);
}

async function processMapping(args) {
  const rows = loadMapping(args.map);
  console.log(`Loaded ${rows.length} coloring-book mapping(s) from ${path.resolve(args.map)}`);
  console.log(
    args.apply
      ? "MODE: --apply (write F, then F→G)"
      : "MODE: --dry-run (no F/G writes)",
  );
  if (args.outDir) {
    console.log(`OUT-DIR: ${path.resolve(args.outDir)}`);
  }

  const results = [];
  let failed = 0;

  for (const row of rows) {
    const paths = bookPaths(row.folder, {
      fRoot: args.fRoot,
      gRoot: args.gRoot,
      qrRelpath: args.qrRelpath,
    });
    const entry = {
      folder: row.folder,
      canvaUrl: row.canvaUrl,
      fQr: paths.fQr,
      gQr: paths.gQr,
      status: "ok",
      steps: [],
    };

    try {
      if (args.dryRun) {
        entry.steps.push(`would-write-f-qr: ${paths.fQr}`);
        entry.steps.push(`would-write-f-sidecar: ${paths.fSidecar}`);
        if (args.copyG) {
          entry.steps.push(`would-copy-f-to-g: ${paths.gQr}`);
          entry.steps.push(`would-copy-f-to-g: ${paths.gSidecar}`);
        }
        if (args.outDir) {
          const dest = path.join(args.outDir, row.folder, path.win32.basename(paths.qrRel));
          const verified = await generateAndVerify(row.canvaUrl, dest, {
            width: args.width,
            errorCorrectionLevel: "H",
          });
          entry.steps.push(`generated+verified: ${verified.path}`);
        } else {
          entry.steps.push("skip-generate (pass --out-dir to emit verified PNGs without touching F/G)");
        }
      } else {
        // Live apply: F first
        if (!fs.existsSync(paths.fBook)) {
          throw new Error(`F book folder missing: ${paths.fBook}`);
        }
        const verified = await generateAndVerify(row.canvaUrl, paths.fQr, {
          width: args.width,
          errorCorrectionLevel: "H",
        });
        entry.steps.push(`wrote+verified-f-qr: ${verified.path}`);
        writeTextFile(paths.fSidecar, `${row.canvaUrl}\n`);
        entry.steps.push(`wrote-f-sidecar: ${paths.fSidecar}`);

        if (args.copyG) {
          const qrCopy = copyFtoG(paths.fQr, paths.gQr);
          entry.steps.push(`${qrCopy.action}: ${qrCopy.to}`);
          const sideCopy = copyFtoG(paths.fSidecar, paths.gSidecar);
          entry.steps.push(`${sideCopy.action}: ${sideCopy.to}`);
          // Decode-verify G copy as well
          const gDecoded = decodeQrPng(paths.gQr);
          if (gDecoded !== row.canvaUrl) {
            throw new Error(`G QR decode mismatch: ${gDecoded}`);
          }
          entry.steps.push(`verified-g-qr: ${paths.gQr}`);
        }
      }
    } catch (err) {
      failed += 1;
      entry.status = "fail";
      entry.error = err instanceof Error ? err.message : String(err);
    }

    results.push(entry);
    const tag = entry.status === "ok" ? "OK" : "FAIL";
    console.log(`\n[${tag}] ${row.folder}`);
    console.log(`  url: ${row.canvaUrl}`);
    for (const step of entry.steps) console.log(`  - ${step}`);
    if (entry.error) console.log(`  error: ${entry.error}`);
  }

  console.log(`\nDone. ${results.length - failed} ok, ${failed} failed.`);
  if (failed) process.exitCode = 1;
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message || err);
    printHelp();
    process.exit(2);
  }

  if (args.help || process.argv.length <= 2) {
    printHelp();
    return;
  }

  if (args.verifyPng) {
    if (!args.expect) {
      console.error("--verify-png requires --expect <canva-url>");
      process.exit(2);
    }
    await verifyOne(args.verifyPng, args.expect);
    return;
  }

  if (!args.map) {
    console.error("--map <file> is required (or use --verify-png)");
    printHelp();
    process.exit(2);
  }

  if (args.apply && args.dryRun) {
    // apply wins when both somehow set; parseArgs already clears dryRun on --apply
  }

  await processMapping(args);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
