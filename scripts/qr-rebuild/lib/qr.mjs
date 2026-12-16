import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { PNG } from "pngjs";

/** Print-appropriate defaults: high ECC, large modules, quiet zone. */
export const PRINT_QR_DEFAULTS = {
  errorCorrectionLevel: "H",
  width: 1200,
  margin: 4,
  color: { dark: "#000000", light: "#FFFFFF" },
};

/**
 * Write a scannable PNG encoding `payload` (the Canva share URL).
 * Returns absolute path written.
 */
export async function writeQrPng(payload, destPath, options = {}) {
  const opts = { ...PRINT_QR_DEFAULTS, ...options };
  const abs = path.resolve(destPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  await QRCode.toFile(abs, payload, {
    errorCorrectionLevel: opts.errorCorrectionLevel,
    width: opts.width,
    margin: opts.margin,
    color: opts.color,
    type: "png",
  });
  return abs;
}

/**
 * Decode the first QR payload found in a PNG file.
 * Throws if undecodable or empty.
 */
export function decodeQrPng(filePath) {
  const abs = path.resolve(filePath);
  const buf = fs.readFileSync(abs);
  const png = PNG.sync.read(buf);
  const { data, width, height } = png;
  // jsQR wants Uint8ClampedRGBA
  const clamped = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
  const code = jsQR(clamped, width, height, { inversionAttempts: "dontInvert" });
  if (!code || !code.data) {
    // Retry with inversion for odd printers / exports
    const retry = jsQR(clamped, width, height, { inversionAttempts: "attemptBoth" });
    if (!retry || !retry.data) {
      throw new Error(`Could not decode QR from ${abs}`);
    }
    return retry.data;
  }
  return code.data;
}

/**
 * Generate then decode-verify. Returns { path, expected, decoded }.
 * Throws if decoded payload !== expected URL.
 */
export async function generateAndVerify(payload, destPath, options = {}) {
  const written = await writeQrPng(payload, destPath, options);
  const decoded = decodeQrPng(written);
  if (decoded !== payload) {
    throw new Error(
      `QR verify failed for ${written}\n  expected: ${payload}\n  decoded:  ${decoded}`,
    );
  }
  return { path: written, expected: payload, decoded };
}
