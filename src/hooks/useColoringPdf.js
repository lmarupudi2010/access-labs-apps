import { useEffect, useRef, useState } from "react";
import ColoringPdf from "@/lib/coloringPdf";

// A book's PDF for the coloring desk: the pages that can be colored, and the
// lines of the page being colored.
//
// fileKey names the file (a book, a part, a sample). The address of the same
// file changes every few minutes, and that must never reload a picture a child
// is in the middle of, so only a new fileKey starts again.
export default function useColoringPdf({ fileKey, pdfUrl, refresh, pageNumber }) {
  const key = pdfUrl ? fileKey : "";
  const urlRef = useRef(pdfUrl);
  const refreshRef = useRef(refresh);
  urlRef.current = pdfUrl;
  refreshRef.current = refresh;
  const [book, setBook] = useState({ key: "", file: null, pages: [], failed: false });
  const [art, setArt] = useState({ key: "", page: 0, url: "", failed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    const file = new ColoringPdf(urlRef.current, () => refreshRef.current?.());
    file.pages()
      .then((pages) => !cancelled && setBook({ key, file, pages, failed: false }))
      .catch(() => !cancelled && setBook({ key, file, pages: [], failed: true }));
    return () => {
      cancelled = true;
      file.close();
    };
  }, [key, attempt]);

  const open = book.key === key && key ? book : null;
  const wanted = open && open.pages.includes(pageNumber) ? pageNumber : 0;

  useEffect(() => {
    if (!open?.file || !wanted) return undefined;
    let cancelled = false;
    open.file.draw(wanted)
      .then((drawn) => !cancelled && setArt({ key, page: wanted, url: drawn.url, failed: false }))
      .catch(() => !cancelled && setArt({ key, page: wanted, url: "", failed: true }));
    return () => {
      cancelled = true;
    };
  }, [open?.file, key, wanted]);

  const current = art.key === key && art.page === wanted && wanted ? art : null;
  const pages = open?.pages || [];
  return {
    listed: Boolean(open),
    pages,
    lineArt: current?.url || "",
    failed: Boolean(open?.failed || current?.failed),
    retry: () => {
      setArt({ key: "", page: 0, url: "", failed: false });
      setBook({ key: "", file: null, pages: [], failed: false });
      setAttempt((n) => n + 1);
    },
    // The next page with a picture on it, or null at either end.
    turn: (step) => (open?.file ? open.file.turn(pages, pageNumber, step).catch(() => null) : Promise.resolve(null)),
  };
}
