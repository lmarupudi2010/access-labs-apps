import fs from "node:fs";
import path from "node:path";

/** Default Windows roots used on the Access Labs desktop. */
export const DEFAULT_F_ROOT = "F:\\Coloring Books";
export const DEFAULT_G_ROOT = "G:\\My Drive\\Coloring books";

/** Existing coloring print QR filename convention (not storybook-specific logic). */
export const DEFAULT_QR_RELPATH = "02_Interior\\ReadAlong_QR_Code.png";

/** Sidecar recommended by the Canva rebuild plan. */
export const DEFAULT_SIDECAR_RELPATH = "05_Metadata\\canva-share-url.txt";

/** Join F/G Windows book paths even when this CLI is dry-run on Linux/macOS. */
function winJoin(...parts) {
  return path.win32.join(...parts);
}

export function bookPaths(folder, opts = {}) {
  const fRoot = opts.fRoot ?? DEFAULT_F_ROOT;
  const gRoot = opts.gRoot ?? DEFAULT_G_ROOT;
  const qrRel = opts.qrRelpath ?? DEFAULT_QR_RELPATH;
  const sidecarRel = opts.sidecarRelpath ?? DEFAULT_SIDECAR_RELPATH;

  // Local fixture roots (POSIX) keep host path.join; Windows drive letters use win32.
  const isWinRoot = (root) => /^[A-Za-z]:[\\/]/.test(root) || root.includes("\\");
  const joinRoot = (root, ...rest) =>
    isWinRoot(root) ? winJoin(root, ...rest) : path.join(root, ...rest);

  const fBook = joinRoot(fRoot, folder);
  const gBook = joinRoot(gRoot, folder);
  return {
    folder,
    fBook,
    gBook,
    fQr: joinRoot(fBook, qrRel),
    gQr: joinRoot(gBook, qrRel),
    fSidecar: joinRoot(fBook, sidecarRel),
    gSidecar: joinRoot(gBook, sidecarRel),
    qrRel,
    sidecarRel,
  };
}

/**
 * Copy one file F → G only. Never G → F.
 * Creates parent dirs on G as needed.
 */
export function copyFtoG(fPath, gPath, { dryRun = false } = {}) {
  const from = path.resolve(fPath);
  const to = path.resolve(gPath);
  if (!fs.existsSync(from)) {
    throw new Error(`F source missing (cannot copy F→G): ${from}`);
  }
  if (dryRun) {
    return { action: "would-copy-f-to-g", from, to };
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  return { action: "copied-f-to-g", from, to };
}

export function writeTextFile(destPath, contents, { dryRun = false } = {}) {
  const abs = path.resolve(destPath);
  if (dryRun) {
    return { action: "would-write", path: abs };
  }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, contents, "utf8");
  return { action: "wrote", path: abs };
}
