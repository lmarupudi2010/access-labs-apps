// Minimal 8-bit PNG decode/encode for the square-thumbnail builder.
//
// The runtime has no image library that survives here (pngjs fails on pako), so
// this does the two jobs the thumbnail actually needs: read an 8-bit PNG or JPEG
// into RGBA pixels, and write RGBA pixels back out as a PNG. Decompression uses
// the platform's own DecompressionStream; compression writes PNG's allowed
// uncompressed deflate blocks, which every reader accepts.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes) {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function isPng(bytes) {
  return PNG_SIGNATURE.every((value, index) => bytes[index] === value);
}

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

// 8-bit, non-interlaced PNG → { data: RGBA, width, height }.
export async function decodePng(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  let bitDepth = 0;
  let interlace = 0;
  const idat = [];

  while (offset < bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    const start = offset + 8;
    if (type === 'IHDR') {
      width = view.getUint32(start);
      height = view.getUint32(start + 4);
      bitDepth = bytes[start + 8];
      colorType = bytes[start + 9];
      interlace = bytes[start + 12];
    } else if (type === 'IDAT') {
      idat.push(bytes.subarray(start, start + length));
    } else if (type === 'IEND') {
      break;
    }
    offset = start + length + 4;
  }

  if (!width || !height) throw new Error('PNG has no size');
  if (bitDepth !== 8 || interlace !== 0) throw new Error('PNG format not supported');

  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 0 ? 1 : 0;
  if (!channels) throw new Error('PNG colour type not supported');

  const compressed = new Uint8Array(idat.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  idat.forEach((part) => {
    compressed.set(part, at);
    at += part.length;
  });

  const raw = await inflate(compressed);
  const stride = width * channels;
  const pixels = new Uint8Array(height * stride);

  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const outStart = y * stride;
    for (let x = 0; x < stride; x += 1) {
      const value = raw[rowStart + x];
      const left = x >= channels ? pixels[outStart + x - channels] : 0;
      const up = y > 0 ? pixels[outStart - stride + x] : 0;
      const upLeft = y > 0 && x >= channels ? pixels[outStart - stride + x - channels] : 0;
      let result = value;
      if (filter === 1) result = value + left;
      else if (filter === 2) result = value + up;
      else if (filter === 3) result = value + ((left + up) >> 1);
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        result = value + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft);
      }
      pixels[outStart + x] = result & 0xff;
    }
  }

  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const s = i * channels;
    const d = i * 4;
    if (channels >= 3) {
      data[d] = pixels[s];
      data[d + 1] = pixels[s + 1];
      data[d + 2] = pixels[s + 2];
      data[d + 3] = channels === 4 ? pixels[s + 3] : 255;
    } else {
      data[d] = pixels[s];
      data[d + 1] = pixels[s];
      data[d + 2] = pixels[s];
      data[d + 3] = channels === 2 ? pixels[s + 1] : 255;
    }
  }
  return { data, width, height };
}

function chunk(type, body) {
  const out = new Uint8Array(body.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  view.setUint32(body.length + 8, crc32(out.subarray(4, body.length + 8)));
  return out;
}

// RGBA → PNG bytes, using stored (uncompressed) deflate blocks.
export function encodePng(data, width, height) {
  const stride = width * 4;
  const raw = new Uint8Array(height * (stride + 1));
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    raw.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }

  const blocks = [];
  for (let at = 0; at < raw.length; at += 65535) {
    const part = raw.subarray(at, Math.min(at + 65535, raw.length));
    const header = new Uint8Array(5);
    header[0] = at + part.length >= raw.length ? 1 : 0;
    header[1] = part.length & 0xff;
    header[2] = (part.length >> 8) & 0xff;
    header[3] = ~part.length & 0xff;
    header[4] = (~part.length >> 8) & 0xff;
    blocks.push(header, part);
  }
  const zlibLength = 2 + blocks.reduce((sum, part) => sum + part.length, 0) + 4;
  const zlib = new Uint8Array(zlibLength);
  zlib[0] = 0x78;
  zlib[1] = 0x01;
  let at = 2;
  blocks.forEach((part) => {
    zlib.set(part, at);
    at += part.length;
  });
  new DataView(zlib.buffer).setUint32(at, adler32(raw));

  const ihdr = new Uint8Array(13);
  const headerView = new DataView(ihdr.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const parts = [
    new Uint8Array(PNG_SIGNATURE),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib),
    chunk('IEND', new Uint8Array(0)),
  ];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  parts.forEach((part) => {
    out.set(part, cursor);
    cursor += part.length;
  });
  return out;
}