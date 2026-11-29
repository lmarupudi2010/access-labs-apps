import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// Printing a coloring book sends its pages straight to the printer. The PDF is
// rendered page by page into a print-only sheet and the browser's print dialog
// opens on that sheet, so a grown-up prints the colouring pages themselves
// instead of landing in a PDF viewer and hunting for its print button.
const ROOT_ID = "coloring-print-root";

export async function printColoringPdf(url, onProgress) {
  if (!url) throw new Error("No printable PDF for this book.");

  const pdf = await pdfjsLib.getDocument({ url }).promise;
  const total = pdf.numPages;

  let root = document.getElementById(ROOT_ID);
  if (!root) {
    root = document.createElement("div");
    root.id = ROOT_ID;
    root.className = "print-sheet";
    document.body.appendChild(root);
  }
  root.innerHTML = "";

  try {
    for (let i = 1; i <= total; i++) {
      onProgress?.(i, total);
      const page = await pdf.getPage(i);
      const base = page.getViewport({ scale: 1 });
      // About 144 dpi across a US Letter page: crisp outlines, modest memory.
      const scale = Math.min(2.6, 1224 / base.width);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport }).promise;

      const img = document.createElement("img");
      img.src = canvas.toDataURL("image/jpeg", 0.9);
      img.alt = `Coloring page ${i}`;
      root.appendChild(img);

      // Release this page's bitmap before the next one is drawn.
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }

    document.body.classList.add("coloring-printing");
    const finish = () => {
      document.body.classList.remove("coloring-printing");
      root.innerHTML = "";
      window.removeEventListener("afterprint", finish);
    };
    window.addEventListener("afterprint", finish);
    window.print();
  } catch (error) {
    root.innerHTML = "";
    document.body.classList.remove("coloring-printing");
    throw error;
  }
}