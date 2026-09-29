import { useEffect, useRef, useState } from "react";

// Loads the source PDF (pdf.js) for PDF-imported books and renders the current
// page to a canvas. The signed URL is minted server-side only after access is
// confirmed, so nothing protected is requested before entitlement is verified.
export default function useReaderPdf(pdfSignedUrl, pageIndex) {
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const canvasRef = useRef(null);
  const pdfDocRef = useRef(null);
  const pdfRenderTaskRef = useRef(null);

  useEffect(() => {
    if (!pdfSignedUrl) {
      setPdfDoc(null);
      pdfDocRef.current = null;
      return;
    }
    let cancelled = false;
    setPdfLoading(true);
    setPdfError(false);
    (async () => {
      try {
        const lib = await import("pdfjs-dist");
        lib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const doc = await lib.getDocument({ url: pdfSignedUrl }).promise;
        if (cancelled) {
          try { await doc.destroy(); } catch {}
          return;
        }
        pdfDocRef.current = doc;
        setPdfDoc(doc);
      } catch {
        if (!cancelled) setPdfError(true);
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      if (pdfRenderTaskRef.current) { try { pdfRenderTaskRef.current.cancel(); } catch {} }
    };
  }, [pdfSignedUrl]);

  // Render the current PDF page to the left-pane canvas.
  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    (async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const pageNum = pageIndex + 1;
      if (pageNum < 1 || pageNum > pdfDoc.numPages) return;
      try {
        if (pdfRenderTaskRef.current) { try { pdfRenderTaskRef.current.cancel(); } catch {} }
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;
        const containerW = canvas.parentElement?.clientWidth || 400;
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(2.5, Math.max(0.3, containerW / base.width));
        const viewport = page.getViewport({ scale });
        const ctx = canvas.getContext("2d");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = "100%";
        canvas.style.height = "auto";
        const task = page.render({ canvasContext: ctx, viewport });
        pdfRenderTaskRef.current = task;
        await task.promise;
      } catch {
        /* render cancelled or failed — ignore */
      }
    })();
    return () => { cancelled = true; };
  }, [pdfDoc, pageIndex]);

  // Release the document and any in-flight render on unmount.
  useEffect(() => {
    return () => {
      if (pdfRenderTaskRef.current) { try { pdfRenderTaskRef.current.cancel(); } catch {} }
      if (pdfDocRef.current) { try { pdfDocRef.current.destroy(); } catch {} }
    };
  }, []);

  return { canvasRef, pdfLoading, pdfError };
}