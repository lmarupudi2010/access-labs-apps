import { openPdf } from "@/lib/pdfPageRender";
import { drawLineArt } from "@/lib/coloringLineArt";
import { detectLastPage, detectStartPage } from "@/lib/printColoringPdf";
import { workSize } from "@/lib/coloringEngine";
import { nearestPicture } from "@/lib/coloringPageKinds";

// One coloring book, kept open while its pages are colored. Turning a page no
// longer opens the whole file again. The address of a paid book's file works for
// fifteen minutes only, so when a read fails a new one is asked for, once.
export default class ColoringPdf {
  constructor(url, refresh) {
    this.url = url;
    this.refresh = refresh;
    this.opening = null;
    this.closed = false;
  }

  open() {
    if (!this.opening) {
      this.opening = openPdf(this.url);
      this.opening.catch(() => { this.opening = null; });
    }
    return this.opening;
  }

  async use(act) {
    try {
      return await act(await this.open());
    } catch (error) {
      if (this.closed || !this.refresh) throw error;
      const url = await this.refresh();
      if (!url || this.closed) throw error;
      const old = this.opening;
      this.opening = null;
      old?.then((pdf) => pdf.destroy()).catch(() => {});
      this.url = url;
      return act(await this.open());
    }
  }

  // Every page from the first picture to the last printed one.
  pages() {
    return this.use(async (pdf) => {
      const start = await detectStartPage(pdf);
      const end = await detectLastPage(pdf, start);
      const all = Array.from({ length: end - start + 1 }, (_, index) => start + index);
      const first = await this.nearest(pdf, { pages: all, from: start, step: 1, include: true });
      return first ? all.filter((n) => n >= first) : all;
    });
  }

  nearest(pdf, ask) {
    return nearestPicture({
      ...ask,
      pageCount: pdf.numPages,
      readText: async (n) => {
        const page = await pdf.getPage(n);
        const content = await page.getTextContent();
        return (content.items || []).map((item) => item.str || "").join(" ");
      },
    });
  }

  turn(pages, from, step) {
    return this.use((pdf) => this.nearest(pdf, { pages, from, step }));
  }

  // Painted at the size the picture is worked on, whatever the page's shape.
  draw(pageNumber) {
    return this.use(async (pdf) => {
      const page = await pdf.getPage(pageNumber);
      const { width, height } = page.getViewport({ scale: 1 });
      return drawLineArt(pdf, pageNumber, workSize(width, height).width, 6);
    });
  }

  close() {
    this.closed = true;
    this.opening?.then((pdf) => pdf.destroy()).catch(() => {});
    this.opening = null;
  }
}
