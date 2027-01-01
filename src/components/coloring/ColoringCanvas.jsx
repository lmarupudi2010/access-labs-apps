import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft, ChevronRight, Download, Eraser, Loader2, PaintBucket, Pencil, Printer, RotateCcw, Undo2, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { BRUSH_SIZES, COLORING_COLORS } from "@/components/coloring/palette";
import ColoringSheet from "@/components/coloring/ColoringSheet";
import { BLOCKED_MESSAGE, composeColoringPage, printColoringPage, saveColoringPage } from "@/lib/coloringExport";
import { coloringKey } from "@/lib/coloringStore";

const TOOLS = [
  { id: "fill", label: "Fill", Icon: PaintBucket },
  { id: "brush", label: "Brush", Icon: Pencil },
  { id: "eraser", label: "Eraser", Icon: Eraser },
];

const BUTTON =
  "inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-sm font-semibold disabled:opacity-40";
const PLAIN = `${BUTTON} border-border bg-card text-foreground`;
const PICKED = `${BUTTON} border-primary bg-primary text-primary-foreground`;

let openDesks = 0;

// The page behind stays exactly where it was while a picture is open.
function usePageHeldStill(held) {
  useEffect(() => {
    if (!held) return undefined;
    const root = document.documentElement;
    const before = [root.style.overflow, document.body.style.overflow, root.style.overscrollBehavior];
    if (!openDesks) {
      root.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
      root.style.overscrollBehavior = "none";
    }
    openDesks += 1;
    return () => {
      openDesks -= 1;
      if (openDesks) return;
      [root.style.overflow, document.body.style.overflow, root.style.overscrollBehavior] = before;
    };
  }, [held]);
}

// The coloring desk every coloring page shares. It fills the screen: the picture
// takes the middle, the tools keep their own space beside or below it, and
// nothing scrolls, so a tap can never move the picture. Closing it shows the
// page behind, with the other pictures.
//   lineArtUrl   the lines; empty while the next page is being fetched
//   storeName    names the saved colors when the slug alone is not enough
//   onPrevious, onNext   move to another picture; left out when there is none
//   onClose      for a page that puts the desk away itself
//   openKey      a new value opens the desk again
//   children     the other pictures, drawn only while the desk is closed
export default function ColoringCanvas({
  lineArtUrl,
  title = "Coloring page",
  slug = "",
  storeName,
  pageNumber,
  pdfUrl = "",
  onPrevious,
  onNext,
  onClose,
  openKey,
  children,
}) {
  const sheetRef = useRef(null);
  const deskRef = useRef(null);
  const [open, setOpen] = useState(true);
  const [tool, setTool] = useState("fill");
  const [color, setColor] = useState(COLORING_COLORS[0].hex);
  const [size, setSize] = useState(BRUSH_SIZES[1].px);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [steps, setSteps] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  usePageHeldStill(open);

  useEffect(() => {
    setOpen(true);
  }, [openKey, pageNumber, slug]);

  useEffect(() => {
    setFailed(false);
    setNotice("");
  }, [lineArtUrl]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const close = () => {
    if (onClose) onClose();
    else setOpen(false);
  };

  useEffect(() => {
    if (!open) return undefined;
    deskRef.current?.focus({ preventScroll: true });
    const onKey = (event) => {
      if (event.key === "Escape") close();
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        sheetRef.current?.undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const layers = () => ({ colorCanvas: sheetRef.current?.colorCanvas(), lineArtUrl, pdfUrl, pageNumber });

  const printPage = async () => {
    if (!ready || busy) return;
    setBusy("print");
    setNotice("");
    try {
      await printColoringPage(await composeColoringPage(layers()), title);
    } catch {
      setNotice("This page could not be printed. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const savePage = async () => {
    if (!ready || busy) return;
    setBusy("save");
    setNotice("");
    try {
      const { status } = await saveColoringPage(layers(), `${slug || "coloring-page"}-page-${pageNumber || 1}.png`);
      if (status === "saved") setNotice("Saved. Look in your Downloads.");
      if (status === "shared") setNotice("Your picture was sent.");
      if (status === "blocked") setNotice(BLOCKED_MESSAGE);
    } catch {
      setNotice(BLOCKED_MESSAGE);
    } finally {
      setBusy("");
    }
  };

  const startOver = () => {
    sheetRef.current?.clear();
    setNotice("All clear. Tap Undo to bring your colors back.");
  };

  const turner = (act, label, Icon) =>
    (onPrevious || onNext) && (
      <button type="button" onClick={act} disabled={!act} aria-label={label} className={PLAIN}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </button>
    );

  const desk = (
    <div
      ref={deskRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      hidden={!open}
      className={`fixed inset-0 z-[70] flex-col bg-background text-foreground outline-none ${open ? "flex" : "hidden"}`}
      style={{
        touchAction: "manipulation",
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
        paddingLeft: "env(safe-area-inset-left)",
        paddingRight: "env(safe-area-inset-right)",
      }}
    >
      <div className="flex shrink-0 items-center gap-1.5 border-b border-border px-2 py-1.5" style={{ touchAction: "none" }}>
        <button type="button" onClick={close} className={PLAIN}>
          <X className="h-5 w-5" aria-hidden="true" />
          Close
        </button>
        <p className="min-w-0 flex-1 truncate px-1 text-sm font-semibold text-muted-foreground max-[520px]:invisible">{title}</p>
        {turner(onPrevious, "Previous picture", ChevronLeft)}
        {turner(onNext, "Next picture", ChevronRight)}
        <button type="button" onClick={printPage} disabled={!ready || Boolean(busy)} aria-label="Print my page" className={PLAIN}>
          {busy === "print" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Printer className="h-5 w-5" aria-hidden="true" />}
          <span className="max-md:sr-only">Print</span>
        </button>
        <button
          type="button"
          onClick={savePage}
          disabled={!ready || Boolean(busy)}
          aria-busy={busy === "save"}
          aria-label="Save my picture"
          className={PICKED}
        >
          {busy === "save" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Download className="h-5 w-5" aria-hidden="true" />}
          <span className="max-md:sr-only">Save</span>
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col landscape:flex-row">
        <ColoringSheet
          key={`${coloringKey(storeName || slug, pageNumber)}:${attempt}`}
          ref={sheetRef}
          lineArtUrl={lineArtUrl}
          title={title}
          storeKey={coloringKey(storeName || slug, pageNumber)}
          tool={tool}
          color={color}
          size={size}
          onReady={setReady}
          onError={() => setFailed(true)}
          onHistory={setSteps}
          onZoom={setZoom}
        />
        {failed && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-muted p-6 text-center">
            <p className="font-semibold">This picture could not be opened.</p>
            <button
              type="button"
              className={PICKED}
              onClick={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </button>
          </div>
        )}
        <p role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 top-2 z-20 flex justify-center px-3">
          {notice && <span className="rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background shadow">{notice}</span>}
        </p>

        <div
          className="flex shrink-0 flex-col gap-2 overflow-y-auto overscroll-contain border-border bg-background p-2 portrait:border-t landscape:w-[13.5rem] landscape:border-l"
          style={{ touchAction: "pan-y" }}
        >
          <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label="Tools">
            {TOOLS.map(({ id, label, Icon }) => (
              <button key={id} type="button" aria-pressed={tool === id} onClick={() => setTool(id)} className={tool === id ? PICKED : PLAIN}>
                <Icon className="h-5 w-5" aria-hidden="true" />
                {label}
              </button>
            ))}
            <button type="button" onClick={() => sheetRef.current?.undo()} disabled={!ready || !steps} className={PLAIN}>
              <Undo2 className="h-5 w-5" aria-hidden="true" />
              Undo
            </button>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label="Brush size, zoom and start over">
            {BRUSH_SIZES.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={size === option.px && tool !== "fill"}
                aria-label={`${option.label} brush`}
                onClick={() => {
                  setSize(option.px);
                  setTool((current) => (current === "fill" ? "brush" : current));
                }}
                className={`${BUTTON} ${
                  size === option.px && tool !== "fill" ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground"
                }`}
              >
                <span
                  className="rounded-full bg-current"
                  style={{ width: 6 + option.px / 2, height: 6 + option.px / 2 }}
                  aria-hidden="true"
                />
              </button>
            ))}
            <button type="button" onClick={() => sheetRef.current?.zoomBy(1 / 1.6)} disabled={!ready || zoom <= 1} aria-label="Zoom out" className={PLAIN}>
              <ZoomOut className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => sheetRef.current?.zoomBy(1.6)} disabled={!ready || zoom >= 5} aria-label="Zoom in" className={PLAIN}>
              <ZoomIn className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={startOver} disabled={!ready} aria-label="Start over" className={PLAIN}>
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              <span className="max-md:sr-only landscape:not-sr-only">Start over</span>
            </button>
          </div>
          <div className="flex flex-wrap justify-center gap-2" role="listbox" aria-label="Colors">
            {COLORING_COLORS.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                role="option"
                aria-selected={color === swatch.hex}
                aria-label={swatch.name}
                onClick={() => {
                  setColor(swatch.hex);
                  setTool((current) => (current === "eraser" ? "brush" : current));
                }}
                className={`h-11 w-11 shrink-0 rounded-full border-2 ${
                  color === swatch.hex ? "border-background ring-[3px] ring-foreground" : "border-border"
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {createPortal(desk, document.body)}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 py-2 font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <PaintBucket className="h-5 w-5" aria-hidden="true" />
          Keep coloring this picture
        </button>
      )}
      {!open && children}
    </>
  );
}
