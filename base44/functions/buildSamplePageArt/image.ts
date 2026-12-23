import { PNG } from 'npm:pngjs@7.0.0';
import jpeg from 'npm:jpeg-js@0.4.4';

// Just enough image handling to turn a publisher's full-size page picture into a
// small sample: decode PNG or JPEG to RGBA, average it down, encode it as JPEG.
// No canvas is available in a function, so the scaling is a plain box filter.

export function decodeImage(bytes: Uint8Array) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) {
    const png = PNG.sync.read(Buffer.from(bytes));
    return { data: png.data, width: png.width, height: png.height };
  }
  const img = jpeg.decode(Buffer.from(bytes), { useTArray: true });
  return { data: img.data, width: img.width, height: img.height };
}

// Never enlarges: a picture already narrower than `target` is returned as it is.
// Pixels are picked one per output pixel rather than averaged: a sample page is
// a thumbnail, and averaging every source pixel cost more CPU than a run allows.
export function shrink(data: Uint8Array, width: number, height: number, target: number) {
  if (width <= target) return { data, width, height };
  const outW = target;
  const outH = Math.max(1, Math.round((height * target) / width));
  const out = new Uint8Array(outW * outH * 4);
  const stepX = width / outW;
  const stepY = height / outH;
  for (let y = 0; y < outH; y += 1) {
    const sy = Math.min(height - 1, Math.floor((y + 0.5) * stepY));
    const rowStart = sy * width;
    for (let x = 0; x < outW; x += 1) {
      const sx = Math.min(width - 1, Math.floor((x + 0.5) * stepX));
      const i = (rowStart + sx) * 4;
      const o = (y * outW + x) * 4;
      out[o] = data[i];
      out[o + 1] = data[i + 1];
      out[o + 2] = data[i + 2];
      out[o + 3] = 255;
    }
  }
  return { data: out, width: outW, height: outH };
}

export function encodeJpeg(data: Uint8Array, width: number, height: number, quality = 82) {
  return new Uint8Array(jpeg.encode({ data, width, height }, quality).data);
}