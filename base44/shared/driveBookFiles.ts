// Which file in a Drive book folder is the front cover, and which is the
// finished book. Shared by the batch publisher (publishDriveBooks) and the
// single-title publisher (publishStorybook), so both choose the same way.

// The cover is the front artwork, never the back, the wrap, a mockup, a preview
// collage or a Kindle-only cover. "Paperback" contains "back", so a back cover is
// matched by its own label rather than by the letters alone.
export function pickCover(files: any[]) {
  const images = files.filter((f: any) => /\.(jpe?g|png)$/i.test(String(f.name)));
  const skip = (f: any) =>
    /back[-_ ]?cover|back-cover|wrap|mockup|preview|qr|spread|kindle|thumbnail/i.test(String(f.name));
  const fronts = images.filter((f: any) => /front/i.test(String(f.name)) && !skip(f));
  const paperback = fronts.filter((f: any) => /paperback/i.test(f.name));
  if (paperback.length) return paperback[0];
  if (fronts.length) return fronts.sort((a: any, b: any) => Number(b.size || 0) - Number(a.size || 0))[0];
  const titled = images.find((f: any) => /cover[_ -]titled/i.test(f.name));
  if (titled) return titled;
  const plain = images.filter((f: any) => !skip(f));
  return plain.sort((a: any, b: any) => Number(b.size || 0) - Number(a.size || 0))[0] || null;
}

// The finished book: never a cover, a guide, a reader file, a preview or a Canva
// working file.
export function pickPdf(files: any[]) {
  const pdfs = files.filter((f: any) => /\.pdf$/i.test(String(f.name)));
  const skip = (f: any) =>
    /cover|guide|preview|thumbnail|qr|spread|wrap|classroom-reader|read-to-myself/i.test(String(f.name));
  const clean = pdfs.filter((f: any) => !skip(f));
  return (
    clean.find((f: any) => /_complete-book\.pdf$/i.test(f.name)) ||
    clean.find((f: any) => /_complete\.pdf$/i.test(f.name)) ||
    clean.find((f: any) => /complete.*\.pdf$/i.test(f.name) && !/canva/i.test(f.name)) ||
    null
  );
}