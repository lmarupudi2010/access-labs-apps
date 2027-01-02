import { useEffect, useRef, useState } from "react";
import { hasText } from "@/lib/homeUtils";
import {
  buildPagesFromBookPages,
  buildPagesFromStory,
  buildTranslationPages,
  isUrl,
} from "@/lib/readerPages";
import { saveProgress } from "@/lib/readerProgress";

// Builds the reader's spread list from the entitled content: the book's pages
// when it has them, otherwise its story text (or the selected language's
// translation spread across the source spreads). It rebuilds when the
// narration language changes, records the opening page in reading progress,
// and stops any narration that is running when the page list is replaced.
export default function useReaderPages({ content, book, userId, language, initialPage = 1, onStopAudio, pdfSignedUrl = "" }) {
  const [pages, setPages] = useState([]);
  const [pagesLoading, setPagesLoading] = useState(true);
  const [pageIndex, setPageIndex] = useState(0);
  const pagesRef = useRef([]);
  const pageIndexRef = useRef(0);
  const initialPageRef = useRef(initialPage);
  const firstBuildRef = useRef(true);
  const onStopAudioRef = useRef(onStopAudio);

  useEffect(() => {
    onStopAudioRef.current = onStopAudio;
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setPagesLoading(true);
      let built = [];
      let rawPages = content.pages || [];
      if (pdfSignedUrl && language === "en") {
        const { rawPagesNeedText, storyPagesFromBrowserPdf } = await import("@/lib/readerPdfText");
        if (rawPagesNeedText(rawPages)) {
          const story = await storyPagesFromBrowserPdf(pdfSignedUrl).catch(() => []);
          if (story.length && rawPages.length === 0) {
            rawPages = story.map((page, index) => ({
              pageNumber: index + 1,
              pageText: page.pageText,
              illustrationUrl: "",
            }));
          } else if (story.length) {
            rawPages = rawPages.map((page, index) => ({
              ...page,
              pageText: String(page.pageText || "").trim() ? page.pageText : story[index]?.pageText || page.pageText,
            }));
          }
        }
      }
      const cover = (content.book && content.book.coverImageUrl) || book?.coverImageUrl || null;
      const translations = (content.book && content.book.translations) || {};
      const translationText = translations[language]?.text || "";
      const useTranslation = language !== "en" && !!translationText;
      if (useTranslation) {
        let html = translationText;
        if (isUrl(html)) {
          try {
            const res = await fetch(html);
            html = await res.text();
          } catch {
            html = "";
          }
        }
        // Spread the translation over the source book's spreads so the flip
        // navigation and per-spread art stay in step in any language.
        const sourcePages = rawPages.length > 0 ? buildPagesFromBookPages(rawPages, cover) : [];
        built = sourcePages.length > 0
          ? buildTranslationPages(html, sourcePages)
          : buildPagesFromStory(html, cover);
      } else if (rawPages.length > 0) {
        built = buildPagesFromBookPages(rawPages, cover, language);
      } else {
        const st = (content.book && content.book.storyText) || "";
        if (hasText(st)) {
          let html = st;
          if (isUrl(st)) {
            try {
              const res = await fetch(html);
              html = await res.text();
            } catch {
              html = "";
            }
          }
          built = buildPagesFromStory(html, cover);
        }
      }
      if (cancelled) return;
      pagesRef.current = built;
      setPages(built);
      const start = firstBuildRef.current
        ? Math.max(0, Math.min((initialPageRef.current || 1) - 1, (built.length || 1) - 1))
        : Math.min(pageIndexRef.current, Math.max(0, (built.length || 1) - 1));
      pageIndexRef.current = start;
      setPageIndex(start);
      setPagesLoading(false);
      if (firstBuildRef.current && userId && built.length > 0) {
        saveProgress({
          bookId: book.id,
          bookSlug: book.slug,
          userId,
          page: start + 1,
          highestPage: start + 1,
          total: built.length,
          completed: false,
        }).catch(() => {});
      }
      firstBuildRef.current = false;
    })();
    return () => {
      cancelled = true;
      onStopAudioRef.current();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, pdfSignedUrl]);

  return { pages, setPages, pagesRef, pagesLoading, pageIndex, setPageIndex, pageIndexRef };
}