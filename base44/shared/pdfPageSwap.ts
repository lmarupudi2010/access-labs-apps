// Replaces single pages of a large PDF without rewriting it.
//
// A print-ready picture book is 40 to 85 MB, which is more than a function can
// hold in memory twice. PDF allows an "incremental update": the original bytes
// stay exactly as they are and the changed objects, with a new cross-reference
// section, are added at the end. So only the end of the file is built here; the
// original is streamed straight through by the caller.
//
// Only the plain file layout the book builder writes is supported (one classic
// xref table, no encryption). Anything else is refused rather than guessed at.

const latin = new TextDecoder('latin1');
const encoder = new TextEncoder();

export type NewObject = { dict: string; stream?: Uint8Array };
// `page` is 1-based. In `dict` and in `pageDict`, "{{3}}" stands for a reference
// to the third object of this same list.
export type PageSwap = { page: number; pageDict: string; objects: NewObject[] };
type Read = (start: number, end: number) => Promise<Uint8Array>;

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export async function readPdfPages(size: number, read: Read) {
  const head = latin.decode(await read(0, 16));
  if (!head.startsWith('%PDF-')) throw new Error('not a PDF');
  const tail = latin.decode(await read(Math.max(size - 2048, 0), size));
  const startMatch = tail.match(/startxref\s+(\d+)\s+%%EOF\s*$/);
  if (!startMatch) throw new Error('no startxref');
  const xrefAt = Number(startMatch[1]);
  const xref = latin.decode(await read(xrefAt, size));
  const table = xref.match(/^xref\s+0\s+(\d+)\s*?\r?\n/);
  if (!table) throw new Error('unsupported xref layout');
  const count = Number(table[1]);
  const trailerAt = xref.indexOf('trailer');
  const trailer = xref.slice(trailerAt, xref.indexOf('startxref'));
  if (trailerAt < 0 || /\/(Prev|XRefStm|Encrypt)\b/.test(trailer)) throw new Error('unsupported trailer');
  const offsets: number[] = [];
  const entry = /(\d{10}) (\d{5}) ([nf])/g;
  entry.lastIndex = table[0].length;
  const body = xref.slice(0, trailerAt);
  for (let m = entry.exec(body); m; m = entry.exec(body)) offsets.push(m[3] === 'n' ? Number(m[1]) : -1);
  if (offsets.length !== count) throw new Error(`xref holds ${offsets.length} of ${count} entries`);

  const sorted = offsets.filter((o) => o >= 0).concat(xrefAt).sort((a, b) => a - b);
  const objectText = async (num: number) => {
    const at = offsets[num];
    if (!(at >= 0)) throw new Error(`object ${num} missing`);
    const next = sorted.find((o) => o > at) || xrefAt;
    const text = latin.decode(await read(at, Math.min(next, at + 20000)));
    if (!new RegExp(`^\\s*${num}\\s+0\\s+obj\\b`).test(text)) throw new Error(`object ${num} not where the xref says`);
    return text;
  };

  const root = Number(trailer.match(/\/Root\s+(\d+)\s+0\s+R/)?.[1]);
  const catalog = await objectText(root);
  const pagesRoot = Number(catalog.match(/\/Pages\s+(\d+)\s+0\s+R/)?.[1]);
  const pages: number[] = [];
  const walk = async (num: number, depth: number) => {
    const text = await objectText(num);
    if (depth > 8) throw new Error('page tree too deep');
    const kids = text.match(/\/Kids\s*\[([^\]]*)\]/);
    if (!kids) {
      pages.push(num);
      return;
    }
    // A flat tree's kids are pages already; only nested trees are read one by one.
    const refs = [...kids[1].matchAll(/(\d+)\s+0\s+R/g)].map((m) => Number(m[1]));
    const total = Number(text.match(/\/Count\s+(\d+)/)?.[1]);
    if (total === refs.length) pages.push(...refs);
    else for (const ref of refs) await walk(ref, depth + 1);
  };
  await walk(pagesRoot, 0);
  return { xrefAt, count, trailer, root, pages, offsets, objectText };
}

// The one full-page JPEG a picture page shows, exactly as stored in the PDF.
// Some books wrap each drawing in a form of its own; `object` looks inside one.
export async function pagePicture(
  pdf: Awaited<ReturnType<typeof readPdfPages>>,
  read: Read,
  page: number,
  object = pdf.pages[page - 1],
  depth = 0
): Promise<{ bytes: Uint8Array; info: string }> {
  const ref = (text: string, key: string) => Number(text.match(new RegExp(`/${key}\\s+(\\d+)\\s+0\\s+R`))?.[1]);
  let text = await pdf.objectText(object);
  if (ref(text, 'Resources')) text = await pdf.objectText(ref(text, 'Resources'));
  if (ref(text, 'XObject')) text = await pdf.objectText(ref(text, 'XObject'));
  const names = text.slice(text.indexOf('/XObject')).match(/<<([^>]*)>>/)?.[1] || text;
  for (const m of names.matchAll(/(\d+)\s+0\s+R/g)) {
    const num = Number(m[1]);
    const head = await pdf.objectText(num);
    const at = head.search(/stream\r?\n/);
    const dict = at > 0 ? head.slice(0, at) : head;
    if (/\/Subtype\s*\/Form/.test(dict) && depth < 2) {
      const inner = await pagePicture(pdf, read, page, num, depth + 1).catch(() => null);
      if (inner) return inner;
      continue;
    }
    if (!/\/Subtype\s*\/Image/.test(dict) || !/\/DCTDecode/.test(dict) || /\/FlateDecode/.test(dict)) continue;
    let length = Number(dict.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/)?.[1]);
    if (!length) length = Number((await pdf.objectText(ref(dict, 'Length'))).match(/obj\s+(\d+)/)?.[1]);
    const start = pdf.offsets[num] + at + head.slice(at).match(/^stream\r?\n/)![0].length;
    const bytes = await read(start, start + length);
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error(`page ${page} picture is not a JPEG`);
    return { bytes, info: `${dict.match(/\/Width\s+(\d+)/)?.[1]}x${dict.match(/\/Height\s+(\d+)/)?.[1]}` };
  }
  throw new Error(`page ${page} has no JPEG picture of its own`);
}

// The bytes to add after the original file so that the given pages show their
// new content. Nothing in the original is touched.
export async function buildPageSwap(size: number, read: Read, swaps: PageSwap[]) {
  const pdf = await readPdfPages(size, read);
  const parts: Uint8Array[] = [encoder.encode('\n')];
  let at = size + 1;
  const written: { num: number; at: number }[] = [];
  let next = pdf.count;
  const add = (num: number, chunks: Uint8Array[]) => {
    written.push({ num, at });
    const bytes = concat([encoder.encode(`${num} 0 obj\n`), ...chunks, encoder.encode('\nendobj\n')]);
    parts.push(bytes);
    at += bytes.length;
  };
  const before: string[] = [];
  for (const swap of swaps) {
    const pageNum = pdf.pages[swap.page - 1];
    if (!pageNum) throw new Error(`page ${swap.page} does not exist`);
    const old = await pdf.objectText(pageNum);
    const parent = old.match(/\/Parent\s+(\d+\s+0\s+R)/)?.[1];
    const box = old.match(/\/MediaBox\s*\[[^\]]*\]/)?.[0];
    if (!parent || !box) throw new Error(`page ${swap.page} has no parent or size of its own`);
    if (/\/Rotate\s+[1-9]/.test(old)) throw new Error(`page ${swap.page} is rotated`);
    before.push(`p${swap.page} obj${pageNum} ${box}`);
    const base = next;
    next += swap.objects.length;
    const fill = (text: string) => text.replace(/\{\{(\d+)\}\}/g, (_w, n) => `${base + Number(n) - 1} 0 R`);
    swap.objects.forEach((object, i) => {
      const chunks = [encoder.encode(fill(object.dict))];
      if (object.stream) {
        chunks.push(encoder.encode('\nstream\n'), object.stream, encoder.encode('\nendstream'));
      }
      add(base + i, chunks);
    });
    add(pageNum, [encoder.encode(`<</Type/Page/Parent ${parent}${box}${fill(swap.pageDict)}>>`)]);
  }

  written.sort((a, b) => a.num - b.num);
  let table = 'xref\n0 1\n0000000000 65535 f \n';
  for (let i = 0; i < written.length; ) {
    let j = i;
    while (j + 1 < written.length && written[j + 1].num === written[j].num + 1) j += 1;
    table += `${written[i].num} ${j - i + 1}\n`;
    for (let k = i; k <= j; k += 1) table += `${String(written[k].at).padStart(10, '0')} 00000 n \n`;
    i = j + 1;
  }
  const info = pdf.trailer.match(/\/Info\s+\d+\s+0\s+R/)?.[0] || '';
  const id = pdf.trailer.match(/\/ID\s*\[[^\]]*\]/)?.[0] || '';
  table += `trailer\n<</Size ${next}/Root ${pdf.root} 0 R${info}${id}/Prev ${pdf.xrefAt}>>\nstartxref\n${at}\n%%EOF\n`;
  parts.push(encoder.encode(table));
  return { append: concat(parts), pageCount: pdf.pages.length, before };
}

// A page that shows one JPEG edge to edge, cropped evenly where the shapes differ.
export function jpegPage(page: number, jpeg: Uint8Array, width: number, height: number): PageSwap {
  let at = 2;
  let w = 0;
  let h = 0;
  let colors = 3;
  while (at < jpeg.length) {
    if (jpeg[at] !== 0xff) throw new Error('not a JPEG');
    const marker = jpeg[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      h = jpeg[at + 5] * 256 + jpeg[at + 6];
      w = jpeg[at + 7] * 256 + jpeg[at + 8];
      colors = jpeg[at + 9];
      break;
    }
    at += 2 + jpeg[at + 2] * 256 + jpeg[at + 3];
  }
  if (!w || !h || colors !== 3) throw new Error('unsupported JPEG');
  const scale = Math.max(width / w, height / h);
  const dpi = 72 / scale;
  if (dpi < 275) throw new Error(`picture is only ${Math.floor(dpi)} DPI on the page`);
  const dw = w * scale;
  const dh = h * scale;
  const draw = encoder.encode(
    `q ${dw.toFixed(3)} 0 0 ${dh.toFixed(3)} ${((width - dw) / 2).toFixed(3)} ${((height - dh) / 2).toFixed(3)} cm /Im0 Do Q`
  );
  return {
    page,
    pageDict: '/Contents {{1}}/Resources<</XObject<</Im0 {{2}}>>>>',
    objects: [
      { dict: `<</Length ${draw.length}>>`, stream: draw },
      {
        dict: `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>`,
        stream: jpeg,
      },
    ],
  };
}
