import { useEffect, useRef, useState } from "react";
import { pageRenderPixels } from "@/lib/pdfPageBatch";
import { openPdf, renderPageJpeg } from "@/lib/pdfPageRender";

function layoutWidth(frame, layout) {
  const fallback = typeof window === "undefined" ? 800 : Math.min(window.innerWidth - 32, 960);
  const frameWidth = frame?.clientWidth || fallback;
  const columns = layout === "grid" && frameWidth >= 640 ? 2 : 1;
  const dpr = typeof window === "undefined" ? 2 : window.devicePixelRatio;
  return pageRenderPixels(frameWidth / columns, dpr);
}

// Draws only the page numbers it is given. The caller passes one batch of ten.
export default function usePdfPageImages(url, pageNumbers, layout = "stack") {
  const frameRef = useRef(null);
  const [images, setImages] = useState([]);
  const [pageCount, setPageCount] = useState(0);
  const [status, setStatus] = useState("idle");
  const key = (pageNumbers || []).join(",");

  useEffect(() => {
    if (!url || !key) {
      setImages([]);
      setPageCount(0);
      setStatus(url ? "idle" : "idle");
      return undefined;
    }
    let cancelled = false;
    const created = [];
    setStatus("loading");
    setImages([]);
    (async () => {
      try {
        const pdf = await openPdf(url);
        try {
          if (cancelled) return;
          setPageCount(pdf.numPages);
          const width = layoutWidth(frameRef.current, layout);
          const numbers = key.split(",").map(Number);
          const drawn = [];
          for (const pageNumber of numbers) {
            if (cancelled) return;
            if (pageNumber < 1 || pageNumber > pdf.numPages) continue;
            const imageUrl = await renderPageJpeg(pdf, pageNumber, width);
            if (cancelled) {
              URL.revokeObjectURL(imageUrl);
              return;
            }
            created.push(imageUrl);
            drawn.push({ pageNumber, imageUrl });
            setImages(drawn.slice());
          }
          if (!cancelled) setStatus("ready");
        } finally {
          await pdf.destroy();
        }
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
      created.forEach((imageUrl) => URL.revokeObjectURL(imageUrl));
    };
  }, [url, key, layout]);

  return { frameRef, images, pageCount, status };
}
