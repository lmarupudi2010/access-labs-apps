// Reads page pictures straight out of a Kindle EPUB.
//
// An EPUB is a zip. Where a book's intake folder has no loose page images, the
// Kindle edition still carries them (OEBPS/images/Scene_NN.jpg) — the same
// pictures its Complete-Book PDF is printed from. This reads the zip's own
// directory and inflates the entries we ask for, so no image work is needed
// beyond what the caller already does.

type Entry = { name: string; method: number; offset: number; compressed: number; size: number };

const u16 = (b: Uint8Array, at: number) => b[at] | (b[at + 1] << 8);
const u32 = (b: Uint8Array, at: number) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;

function findEocd(bytes: Uint8Array) {
  const stop = Math.max(0, bytes.length - 66000);
  for (let i = bytes.length - 22; i >= stop; i -= 1) {
    if (u32(bytes, i) === 0x06054b50) return i;
  }
  return -1;
}

export function zipEntries(bytes: Uint8Array): Entry[] {
  const eocd = findEocd(bytes);
  if (eocd < 0) return [];
  const count = u16(bytes, eocd + 10);
  let at = u32(bytes, eocd + 16);
  const entries: Entry[] = [];
  for (let i = 0; i < count; i += 1) {
    if (u32(bytes, at) !== 0x02014b50) break;
    const method = u16(bytes, at + 10);
    const compressed = u32(bytes, at + 20);
    const size = u32(bytes, at + 24);
    const nameLen = u16(bytes, at + 28);
    const extraLen = u16(bytes, at + 30);
    const commentLen = u16(bytes, at + 32);
    const offset = u32(bytes, at + 42);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLen));
    entries.push({ name, method, offset, compressed, size });
    at += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function inflateRaw(bytes: Uint8Array) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function readEntry(bytes: Uint8Array, entry: Entry) {
  if (u32(bytes, entry.offset) !== 0x04034b50) return null;
  const nameLen = u16(bytes, entry.offset + 26);
  const extraLen = u16(bytes, entry.offset + 28);
  const start = entry.offset + 30 + nameLen + extraLen;
  const data = bytes.subarray(start, start + entry.compressed);
  if (entry.method === 0) return data;
  if (entry.method === 8) return inflateRaw(data);
  return null;
}

// Scene_NN → its entry, the same naming the folder images use.
export function sceneEntries(bytes: Uint8Array) {
  const map = new Map<number, Entry>();
  for (const entry of zipEntries(bytes)) {
    if (!/\.(jpe?g|png)$/i.test(entry.name)) continue;
    const match = entry.name.match(/scene[\s_-]*(\d{1,3})\.(?:jpe?g|png)$/i);
    if (match) map.set(Number(match[1]), entry);
  }
  return map;
}