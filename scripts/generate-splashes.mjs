// iOS launch images: the theme background (#FAF9F5) with the existing brand mark
// centred on it, so an installed launch never shows a white flash. The artwork is
// the same shield from public/icon.svg — no new artwork is introduced. Run with:
//   node scripts/generate-splashes.mjs
import zlib from "node:zlib";
import fs from "node:fs";
import path from "node:path";

const BACKGROUND = [0xfa, 0xf9, 0xf5]; // --background 48 33% 97%
const TEAL = [0x2d, 0x6a, 0x6a]; // --primary 180 40% 30%
const WHITE = [0xff, 0xff, 0xff];

const STROKE = 5;
const RADIUS = STROKE / 2;

function line(a, b, steps = 60) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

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

const shield = [
  ...line([50, 22], [74, 32]),
  ...line([74, 32], [74, 54]),
  ...bezier([74, 54], [74, 68], [64, 76], [50, 80]),
  ...bezier([50, 80], [36, 76], [26, 68], [26, 54]),
  ...line([26, 54], [26, 32]),
  ...line([26, 32], [50, 22]),
];
const check = [...line([38, 50], [46, 58]), ...line([46, 58], [62, 42])];

// The mark on its own, rendered once at 512 so every splash can scale from it.
function renderMark(size) {
  const px = new Float32Array(size * size);
  const unit = size / 100;
  const r = RADIUS * unit;
  for (const [ux, uy] of [...shield, ...check]) {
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
  const corner = 22 * unit;
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.max(corner - (x + 0.5), 0, x + 0.5 - (size - corner));
      const dy = Math.max(corner - (y + 0.5), 0, y + 0.5 - (size - corner));
      const bg = Math.max(0, Math.min(1, corner - Math.hypot(dx, dy) + 0.5));
      const a = px[y * size + x];
      const o = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) out[o + c] = Math.round(TEAL[c] * (1 - a) + WHITE[c] * a);
      out[o + 3] = Math.round(bg * 255);
    }
  }
  return out;
}

const MARK = renderMark(512);

function renderSplash(width, height) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  // The mark sits at about a third of the short side, centred — the same
  // proportion on a phone as on a tablet.
  const markSize = Math.round(Math.min(width, height) * 0.3);
  const left = Math.round((width - markSize) / 2);
  const top = Math.round((height - markSize) / 2);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const o = rowStart + 1 + x * 4;
      let r = BACKGROUND[0];
      let g = BACKGROUND[1];
      let b = BACKGROUND[2];

      if (x >= left && x < left + markSize && y >= top && y < top + markSize) {
        // Nearest-neighbour sample of the 512px mark, drawn over the background.
        const sx = Math.min(511, Math.floor(((x - left) / markSize) * 512));
        const sy = Math.min(511, Math.floor(((y - top) / markSize) * 512));
        const s = (sy * 512 + sx) * 4;
        const a = MARK[s + 3] / 255;
        if (a > 0) {
          r = Math.round(BACKGROUND[0] * (1 - a) + MARK[s] * a);
          g = Math.round(BACKGROUND[1] * (1 - a) + MARK[s + 1] * a);
          b = Math.round(BACKGROUND[2] * (1 - a) + MARK[s + 2] * a);
        }
      }

      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
      raw[o + 3] = 255;
    }
  }
  return encodePng(width, height, raw);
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
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const SIZES = [
  [1284, 2778],
  [1170, 2532],
  [1125, 2436],
  [1242, 2688],
  [828, 1792],
  [750, 1334],
  [2048, 2732],
  [1668, 2388],
  [1536, 2048],
];

const out = path.join(process.cwd(), "public", "splash");
fs.mkdirSync(out, { recursive: true });
for (const [w, h] of SIZES) {
  const png = renderSplash(w, h);
  const name = `splash-${w}x${h}.png`;
  fs.writeFileSync(path.join(out, name), png);
  console.log(name, png.length, "bytes");
}