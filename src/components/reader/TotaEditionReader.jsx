import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, FileWarning, Loader2, Play, Square } from "lucide-react";
import { getProgress, saveProgress } from "@/lib/readerProgress";
import { totaEditions } from "@/lib/totaEditions";

// The Ask Tota editions are self-contained HTML files. They are served as
// application/octet-stream, so opening one downloads it instead of showing it.
// This reader fetches the file as text, takes the author's own styles and its
// PAGES/IMGS data, and renders one spread at a time in an iframe (srcdoc) — the
// pages turn with this reader's own controls, and progress is saved as they do.

const FONTS =
  "https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Andika:ital,wght@0,400;0,700;1,400&display=swap";

// The edition sizes its book for its own header and control bar. Here the spread
// is the whole screen, and a phone stacks the picture above the words instead of
// shrinking both halves into an unreadable sliver.
const LAYOUT = `
main{padding:8px}
.book{width:min(100%,calc((100vh - 16px) * 2),1600px)}
@media (max-width:820px){
  .book{grid-template-columns:1fr;grid-template-rows:38% 62%;aspect-ratio:auto;height:100%;width:100%}
  .book::after{display:none}
  .rp{padding:6px}
  .words{font-size:max(12px,calc(4cqw * var(--scale,1)))}
}
`;

// Take the edition's styles and its two data arrays out of the file's own script.
function parseEdition(text) {
  const styles = [...String(text).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)]
    .map((match) => match[1])
    .join("\n");
  const pagesAt = text.indexOf("const PAGES = ");
  const imgsAt = text.indexOf("const IMGS = ");
  if (pagesAt < 0 || imgsAt < 0) throw new Error("This edition has no pages to read.");
  const pages = JSON.parse(
    text.slice(pagesAt + "const PAGES = ".length, imgsAt).trim().replace(/;+$/, "")
  );
  const imgsEnd = text.indexOf("];", imgsAt);
  const imgs = JSON.parse(text.slice(imgsAt + "const IMGS = ".length, imgsEnd + 1));
  return { styles, pages, imgs };
}

// One spread as its own little document: the picture on the left page, the words
// on the right, both in the author's own styling.
function pageDocument({ styles, img, html, alt, cover }) {
  // A page's own HTML can hold "</" (a closing tag); escaping it keeps the
  // injected script from being closed early.
  const json = (value) => JSON.stringify(value || "").replace(/<\//g, "<\\/");
  const script = [
    `document.getElementById("pic").src=${json(img)};`,
    `document.getElementById("pic").alt=${json(alt)};`,
    `document.getElementById("words").innerHTML=${json(html)};`,
    `document.addEventListener("keydown",function(e){`,
    `if(e.key==="ArrowRight")parent.postMessage({tota:"next"},"*");`,
    `if(e.key==="ArrowLeft")parent.postMessage({tota:"prev"},"*");});`,
  ].join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="${FONTS}">
<style>${styles}</style><style>${LAYOUT}</style></head>
<body><main><div class="book" id="book"><div class="lp"><img id="pic" alt=""></div><div class="rp"><div class="frame"><section class="words${
    cover ? " c" : ""
  }" id="words"></section></div></div></div></main>
<script>${script}</script></body></html>`;
}

function plainText(html) {
  const holder = document.createElement("div");
  holder.innerHTML = String(html || "");
  return holder.textContent || "";
}

export default function TotaEditionReader({ book, userId, onExit }) {
  // totaEditions names the two editions readForMe / readToMyself, so they are
  // mapped onto the two keys this reader switches between ("read" / "myself").
  // Without the map, editions[edition] is undefined and the reader fails before
  // it ever asks for the file.
  const editions = useMemo(() => {
    const { readForMe, readToMyself } = totaEditions(book);
    return { read: readForMe, myself: readToMyself };
  }, [book]);
  const [edition, setEdition] = useState(() =>
    new URLSearchParams(window.location.search).get("edition") === "myself" ? "myself" : "read"
  );
  const [status, setStatus] = useState("loading");
  const [source, setSource] = useState(null);
  const [page, setPage] = useState(0);
  const [resumed, setResumed] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const savedPage = useRef(0);

  const url = editions[edition];

  // 1. Fetch the edition and read its pages out of it.
  useEffect(() => {
    let cancelled = false;
    if (!url) {
      setStatus("error");
      return undefined;
    }
    setStatus("loading");
    setSource(null);
    setResumed(false);
    (async () => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("This edition could not be opened.");
        const parsed = parseEdition(await response.text());
        if (cancelled) return;
        setSource(parsed);
        setStatus(parsed.pages.length ? "ready" : "error");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url]);

  // 2. Open where this reader left off.
  useEffect(() => {
    if (!source) return undefined;
    let cancelled = false;
    (async () => {
      const saved = await getProgress(book.id).catch(() => null);
      if (cancelled) return;
      const last = Number(saved?.currentPage || saved?.last_page || 0);
      const start = last > 0 ? Math.min(source.pages.length, last) : 1;
      savedPage.current = start;
      setPage(start - 1);
      setResumed(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [source, book.id]);

  // 3. Save the page as it turns, so the book appears on the reader's shelf.
  useEffect(() => {
    if (!source || !resumed) return;
    const pageNumber = page + 1;
    if (pageNumber === savedPage.current) return;
    savedPage.current = pageNumber;
    saveProgress({
      bookId: book.id,
      bookSlug: book.slug,
      userId,
      page: pageNumber,
      highestPage: pageNumber,
      total: source.pages.length,
    });
  }, [page, source, resumed, book.id, book.slug, userId]);

  const total = source?.pages.length || 0;

  const go = (step) => {
    setPage((current) => Math.min(total - 1, Math.max(0, current + step)));
  };

  // Arrow keys work whether the reader or the spread itself has the focus.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "ArrowRight") go(1);
      else if (event.key === "ArrowLeft") go(-1);
    };
    const onMessage = (event) => {
      if (event.data?.tota === "next") go(1);
      if (event.data?.tota === "prev") go(-1);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("message", onMessage);
    };
  }, [total]);

  // The Read for Me edition can be read aloud by the browser's own voice.
  const stopSpeaking = () => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  const readAloud = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(plainText(source?.pages[page]?.html));
    utterance.rate = 0.92;
    utterance.pitch = 1.05;
    utterance.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  };

  useEffect(() => {
    stopSpeaking();
    return stopSpeaking;
  }, [page, edition]);

  const document_ = useMemo(() => {
    if (!source) return "";
    const current = source.pages[page] || {};
    return pageDocument({
      styles: source.styles,
      img: source.imgs[current.img] || "",
      html: current.html || "",
      alt: current.label || "",
      cover: page === 0,
    });
  }, [source, page]);

  const label = source?.pages[page]?.label || "";

  if (status === "loading") {
    return (
      <div className="tota-shell fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 text-white/85">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="text-sm font-semibold">Opening {book.title}…</p>
        <button
          type="button"
          onClick={onExit}
          className="mt-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20"
        >
          Back to the book
        </button>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="tota-shell fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 px-6 text-center text-white/85">
        <FileWarning className="h-8 w-8" />
        <p className="max-w-sm text-sm font-semibold">
          This edition could not be opened just now. Please try again in a moment.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20"
        >
          Back to the book
        </button>
      </div>
    );
  }

  return (
    <div className="tota-shell fixed inset-0 z-50 flex flex-col">
      <div className="flex items-center gap-3 px-3 py-2 text-white sm:px-5">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20"
        >
          <ArrowLeft className="h-4 w-4" /> Book
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-bold">{book.title}</p>
          <p className="text-[11px] text-white/70">
            {edition === "read" ? "Read for Me" : "Read to Myself"} · page {page + 1} of {total}
          </p>
        </div>
        <div className="flex shrink-0 rounded-full bg-white/10 p-0.5 text-[11px] font-bold sm:text-xs">
          <button
            type="button"
            onClick={() => setEdition("read")}
            aria-pressed={edition === "read"}
            className={`rounded-full px-2.5 py-1.5 ${edition === "read" ? "bg-white text-[#12402a]" : "text-white/80"}`}
          >
            Read for Me
          </button>
          <button
            type="button"
            onClick={() => setEdition("myself")}
            aria-pressed={edition === "myself"}
            className={`rounded-full px-2.5 py-1.5 ${
              edition === "myself" ? "bg-white text-[#12402a]" : "text-white/80"
            }`}
          >
            Read to Myself
          </button>
        </div>
      </div>

      <iframe
        key={`${edition}-${page}`}
        title={`${book.title}, ${label || `page ${page + 1}`}`}
        srcDoc={document_}
        className="min-h-0 w-full flex-1 border-0"
      />

      <div className="flex items-center justify-between gap-3 px-3 py-2.5 text-white sm:px-5">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={page === 0}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/20 disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <p className="min-w-0 flex-1 truncate text-center text-xs text-white/75">{label}</p>
        {edition === "read" && (
          <button
            type="button"
            onClick={speaking ? stopSpeaking : readAloud}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-white/10 px-3 text-sm font-semibold hover:bg-white/20"
          >
            {speaking ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {speaking ? "Stop" : "Read aloud"}
          </button>
        )}
        <button
          type="button"
          onClick={() => go(1)}
          disabled={page >= total - 1}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/20 disabled:opacity-40"
        >
          Next <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}