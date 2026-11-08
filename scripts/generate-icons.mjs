// Rasterises the project's existing brand mark (public/icon.svg — teal shield
// with a white check on #2D6A6A) into the PNG sizes a web app manifest needs.
// No new artwork is introduced: the same shapes and the same colour, drawn at
// 192, 512 and a full-bleed 512 maskable. Run with: node scripts/generate-icons.mjs
import zlib from "node:zlib";
import fs from "node:fs";
import path from "node:path";

const TEAL = [0x2d, 0x6a, 0x6a];
const WHITE = [0xff, 0xff, 0xff];

// The mark's geometry, in the 0–100 coordinate space of public/icon.svg.
const SCALE = 1; // unit space
const STROKE = 5;
const RADIUS = STROKE / 2;

function bezier(p0, c1, c2, p3, steps = 90) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}

function line(a, b, steps = 60) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

// Shield outline: M50 22 L74 32 V54 C74 68 64 76 50 80 C36 76 26 68 26 54 V32 Z
const shield = [
  ...line([50, 22], [74, 32]),
  ...line([74, 32], [74, 54]),
  ...bezier([74, 54], [74, 68], [64, 76], [50, 80]),
  ...bezier([50, 80], [36, 76], [26, 68], [26, 54]),
  ...line([26, 54], [26, 32]),
  ...line([26, 32], [50, 22]),
];

// Check: M38 50 L46 58 L62 42
const check = [
  ...line([38, 50], [46, 58]),
  ...line([46, 58], [62, 42]),
];

function render(size, { bleed }) {
  const px = new Float32Array(size * size); // white coverage 0..1
  const unit = size / 100; // pixels per unit
  const r = RADIUS * unit;
  const stamps = [...shield, ...check];

  // Stamp a soft disk at every sample along every stroked path. Sampling is
  // dense enough that consecutive disks overlap, so the stroke reads as solid
  // with an antialiased edge.
  for (const [ux, uy] of stamps) {
    const cx = ux * unit;
    const cy = uy * unit;
    const x0 = Math.max(0, Math.floor(cx - r - 2));
    const x1 = Math.min(size - 1, Math.ceil(cx + r + 2));
    const y0 = Math.max(0, Math.floor(cy - r - 2));
    const y1 = Math.min(size - 1, Math.ceil(cy + r + 2));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        const a = Math.max(0, Math.min(1, r + 0.5 - d));
        if (a <= 0) continue;
        const i = y * size + x;
        if (a > px[i]) px[i] = a;
      }
    }
  }

  // Background: the mark's own rounded square (#2D6A6A). A maskable icon is
  // full bleed so the OS can crop it to any shape.
  const corner = bleed ? 0 : 22 * unit;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter byte
    for (let x = 0; x < size; x++) {
      let bg = 1;
      if (corner > 0) {
        const dx = Math.max(corner - (x + 0.5), 0, x + 0.5 - (size - corner));
        const dy = Math.max(corner - (y + 0.5), 0, y + 0.5 - (size - corner));
        const d = Math.hypot(dx, dy);
        bg = Math.max(0, Math.min(1, corner - d + 0.5));
      }
      const a = px[y * size + x];
      const o = y * (size * 4 + 1) + 1 + x * 4;
      for (let c = 0; c < 3; c++) {
        raw[o + c] = Math.round(TEAL[c] * (1 - a) + WHITE[c] * a);
      }
      raw[o + 3] = Math.round(bg * 255);
    }
  }
  return encodePng(size, size, raw);
}

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(w, h, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // truecolour + alpha
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const out = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(out, { recursive: true });
const targets = [
  ["icon-192.png", 192, { bleed: false }],
  ["icon-512.png", 512, { bleed: false }],
  ["icon-maskable-512.png", 512, { bleed: true }],
  ["apple-touch-icon.png", 180, { bleed: true }],
];
for (const [name, size, opts] of targets) {
  const png = render(size, opts);
  fs.writeFileSync(path.join(out, name), png);
  console.log(name, png.length, "bytes");
}