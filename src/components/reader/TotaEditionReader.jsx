import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, FileWarning, Loader2, Play, Square } from "lucide-react";
import { getProgress, saveProgress } from "@/lib/readerProgress";
import { totaEditions } from "@/lib/totaEditions";

// The Ask Tota editions are self-contained HTML files. They are served as
// application/octet-stream, so opening one downloads it instead of showing it.
// This reader fetches the file as text, takes the author's own styles and its
// PAGES/IMGS data, and renders one spread at a time in an iframe (srcdoc) — the
// pages turn with this reader's own controls, and progress is saved as they do.

// The edition link comes from the Book record. Only a web address is ever
// fetched, so a stored `javascript:` or `data:` value is never loaded here.
function safeEditionUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw, window.location.href);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
  } catch {
    return "";
  }
}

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

// Take the edition's styles and its page data out of the file's own script. Three
// shapes exist in the catalogue, and each becomes the same list of pages so the
// reader opens any of them:
//  • the Ask Tota books: `const PAGES = […]` plus `const IMGS = […]`;
//  • the newer builds: `const SP = […spreads…]` plus `const IMG = {…}`, where a
//    spread is [left page html, right page html, …, label] and its artwork is
//    named by a `#role:KEY` placeholder resolved against IMG;
//  • the scroll-format novels: no page blocks at all, only prose in the body.

// The literal that starts at `from` — its own brackets only, ignoring any
// bracket that sits inside a string.
function sliceLiteral(text, from) {
  const open = text[from];
  if (open !== "[" && open !== "{") return "";
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = from; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "[" || ch === "{") depth += 1;
    else if (ch === "]" || ch === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(from, i + 1);
    }
  }
  return "";
}

function readLiteral(text, name) {
  const match = new RegExp(`const\\s+${name}\\s*=`).exec(String(text || ""));
  if (!match) return null;
  let i = match.index + match[0].length;
  while (i < text.length && /\s/.test(text[i])) i += 1;
  const raw = sliceLiteral(text, i);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// A line that is page furniture, never book: a scene marker, a page label
// ("1 of 84"), a folio, the publisher line, or the printed watermark.
const FURNITURE_TEXT = [
  /^scene\s+\d+(\s*(?:of|\/)\s*\d+)?$/i,
  /^\d+\s*(?:of|\/)\s*\d+$/i,
  /^(?:page\s*)?\d{1,4}$/i,
  /^access labs apps\.?$/i,
  /accesslabsapps\.com/i,
];

function isFurnitureText(text) {
  const value = String(text || "").replace(/\s+/g, " ").trim();
  return !!value && FURNITURE_TEXT.some((re) => re.test(value));
}

// The words of a page, with the folio, the page label, the scene marker and the
// watermark taken out — so they are neither shown nor narrated.
function cleanHtml(html) {
  const holder = document.createElement("div");
  holder.innerHTML = String(html || "");
  holder.querySelectorAll(".num").forEach((el) => el.remove());
  [...holder.querySelectorAll("*")].reverse().forEach((el) => {
    if (el.querySelector("img")) return;
    if (isFurnitureText(el.textContent)) el.remove();
  });
  [...holder.childNodes].forEach((node) => {
    if (node.nodeType === 3 && isFurnitureText(node.textContent)) node.remove();
  });
  const walker = document.createTreeWalker(holder, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    node.nodeValue = node.nodeValue
      .replace(/\bSCENE\s+\d+(\s+OF\s+\d+)?\b/gi, "")
      .replace(/[ \t]{2,}/g, " ");
  });
  return holder.innerHTML;
}

// `#role:KEY` is how a build names its artwork; the file resolves it against
// IMG, and so does the reader. A key may carry a hyphen (e.g. img_479_Colour-Page),
// so the whole key is taken, not just its first word.
function resolveRoles(html, imgs) {
  return String(html || "").replace(/#role:([\w-]+)/g, (match, key) => imgs[key] || "");
}

function firstRole(html) {
  const match = /#role:([\w-]+)/.exec(String(html || ""));
  return match ? match[1] : "";
}

// One reader page per spread: the picture named by the left half (the right half
// when the left carries none), the right half's words, the spread's own label.
function pagesFromSpreads(spreads, imgs) {
  const pages = [];
  spreads.forEach((spread) => {
    if (!Array.isArray(spread)) return;
    const left = resolveRoles(spread[0], imgs);
    const right = cleanHtml(resolveRoles(spread[1], imgs));
    if (!plainText(right) && !left) return;
    pages.push({
      left,
      html: right,
      label: String(spread[4] || "").trim(),
      img: firstRole(spread[0]) || firstRole(spread[1]),
    });
  });
  return pages;
}

// A file with no page blocks at all (the scroll-format novels): one page per
// paragraph of its own prose, so Read for Me still opens and narrates.
function pagesFromProse(text) {
  const doc = new DOMParser().parseFromString(String(text || ""), "text/html");
  doc
    .querySelectorAll("script,style,noscript,header,footer,nav,select,figure,svg")
    .forEach((el) => el.remove());
  const blocks = [...(doc.body ? doc.body.querySelectorAll("p, h1, h2, h3, h4, li, blockquote") : [])]
    .map((el) => el.outerHTML);
  const pieces = blocks.length
    ? blocks
    : String(doc.body ? doc.body.textContent : "")
        .split(/\n\s*\n/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => `<p>${part}</p>`);
  return pieces
    .map((html) => cleanHtml(html))
    .filter((html) => plainText(html))
    .map((html) => ({ img: "", html, label: "", left: "" }));
}

function parseEdition(text) {
  const source = String(text || "");
  const styles = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)]
    .map((match) => match[1])
    .join("\n");

  const pages = readLiteral(source, "PAGES");
  const imgs = readLiteral(source, "IMGS");
  if (Array.isArray(pages) && pages.length) {
    return { styles, shape: "pages", pages, imgs: imgs || {} };
  }

  const spreads = readLiteral(source, "SP");
  const imgMap = readLiteral(source, "IMG");
  if (Array.isArray(spreads) && spreads.length) {
    const built = pagesFromSpreads(spreads, imgMap || {});
    if (built.length) return { styles, shape: "spreads", pages: built, imgs: imgMap || {} };
  }

  const prose = pagesFromProse(source);
  if (!prose.length) throw new Error("This edition has no pages to read.");
  return { styles, shape: "prose", pages: prose, imgs: {} };
}

// The newer builds lay out both halves of a spread themselves, so the spread is
// shown exactly as the file draws it: two container-query pages side by side.
const SPREAD_LAYOUT = `
html,body{margin:0;height:100%}
main{display:flex;align-items:center;justify-content:center;height:100vh;padding:8px;box-sizing:border-box}
.book{width:min(100%,calc((100vh - 16px) * 2),1600px)}
@media (max-width:820px){
  main{height:auto;min-height:100vh;align-items:stretch;padding:0}
  .book{grid-template-columns:1fr;grid-template-rows:auto auto;width:100%;height:auto;aspect-ratio:auto;border-radius:0}
  .book::after{display:none}
  .side{aspect-ratio:1/1;height:auto}
}
`;

// A scroll-format file has no spreads: its prose reads as one column.
const PROSE_LAYOUT = `
html,body{margin:0}
main{max-width:44rem;margin:0 auto;padding:28px 20px 48px}
#words{font:400 19px/1.7 Georgia,"Times New Roman",serif;color:#1c2b2b}
#words p{margin:0 0 1em}
`;

const KEY_TURNS = `document.addEventListener("keydown",function(e){if(e.key==="ArrowRight")parent.postMessage({tota:"next"},"*");if(e.key==="ArrowLeft")parent.postMessage({tota:"prev"},"*");});`;

// A build shrinks a page's type until its words fit the printed frame. The reader
// shows that same frame, so it runs the same fit.
const FIT = `function fit(){document.querySelectorAll(".inner").forEach(function(inn){var c=inn.querySelector(".cont");if(!c)return;var z=1;c.style.removeProperty("--tz");var g=0;while(inn.scrollHeight>inn.clientHeight+1&&z>0.5&&g<60){z-=0.02;c.style.setProperty("--tz",z.toFixed(3));g++;}});}`;

// One spread as its own little document, in the author's own styling: the newer
// builds carry both halves complete, the Ask Tota books carry a picture and its
// words, and a scroll-format file carries prose alone.
function pageDocument({ styles, shape, img, html, left, alt, cover }) {
  // A page's own HTML can hold "</" (a closing tag); escaping it keeps the
  // injected script from being closed early.
  const json = (value) => JSON.stringify(value || "").replace(/<\//g, "<\\/");
  const head = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="${FONTS}"><style>${styles}</style>`;

  if (shape === "spreads") {
    const script = [
      `document.getElementById("L").innerHTML=${json(left)};`,
      `document.getElementById("R").innerHTML=${json(html)};`,
      FIT,
      "fit();",
      KEY_TURNS,
    ].join("");
    return `${head}<style>${SPREAD_LAYOUT}</style></head><body><main><div class="book" id="book"><div class="side" id="L"></div><div class="side" id="R"></div></div></main><script>${script}</script></body></html>`;
  }

  if (shape === "prose") {
    const script = [`document.getElementById("words").innerHTML=${json(html)};`, KEY_TURNS].join("");
    return `${head}<style>${PROSE_LAYOUT}</style></head><body><main><article id="words"></article></main><script>${script}</script></body></html>`;
  }

  const script = [
    `document.getElementById("pic").src=${json(img)};`,
    `document.getElementById("pic").alt=${json(alt)};`,
    `document.getElementById("words").innerHTML=${json(html)};`,
    FIT,
    "fit();",
    KEY_TURNS,
  ].join("");
  return `${head}<style>${LAYOUT}</style></head>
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

export default function TotaEditionReader({ book, userId, onExit, loadEdition }) {
  // totaEditions names the two editions readForMe / readToMyself, so they are
  // mapped onto the two keys this reader switches between ("read" / "myself").
  // Without the map, editions[edition] is undefined and the reader fails before
  // it ever asks for the file.
  const editions = useMemo(() => {
    const { readForMe, readToMyself } = totaEditions(book);
    return {
      read: readForMe,
      // A book that carries its second edition on the record itself, with no
      // link in its specs, still offers the switch.
      myself: readToMyself || String(book?.readToMyselfUrl || "").trim(),
    };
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
  const frameRef = useRef(null);

  const url = safeEditionUrl(editions[edition]);

  // 1. Fetch the edition and read its pages out of it. A caller that can serve
  // the file itself (the app's own server, for an edition the browser may not
  // read directly) hands it in through loadEdition instead of a plain fetch.
  useEffect(() => {
    let cancelled = false;
    if (!loadEdition && !url) {
      setStatus("error");
      return undefined;
    }
    setStatus("loading");
    setSource(null);
    setResumed(false);
    (async () => {
      try {
        let text;
        if (loadEdition) {
          text = await loadEdition(edition);
        } else {
          const response = await fetch(url);
          if (!response.ok) throw new Error("This edition could not be opened.");
          text = await response.text();
        }
        const parsed = parseEdition(text);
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
  }, [url, edition, loadEdition]);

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
      // Only the spread's own frame may turn the page.
      if (!frameRef.current || event.source !== frameRef.current.contentWindow) return;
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
      shape: source.shape,
      img: source.imgs[current.img] || "",
      html: current.html || "",
      left: current.left || "",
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
          Back to stories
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
          Back to stories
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
          <ArrowLeft className="h-4 w-4" /> Stories
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-bold">{book.title}</p>
          <p className="text-[11px] text-white/70">
            {edition === "read" ? "Read for Me" : "Read to Myself"} · page {page + 1} of {total}
          </p>
        </div>
        {/* The switch only appears when the book really has both editions. */}
        {editions.read && editions.myself && (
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
        )}
      </div>

      {/* The spread runs in a sandbox with its own opaque origin, so a script in
          the fetched edition can never read this page's storage or session. */}
      <iframe
        key={`${edition}-${page}`}
        ref={frameRef}
        title={`${book.title}, ${label || `page ${page + 1}`}`}
        srcDoc={document_}
        sandbox="allow-scripts"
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