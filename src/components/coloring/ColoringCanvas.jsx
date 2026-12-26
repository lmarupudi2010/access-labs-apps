import React, { useEffect, useRef, useState } from "react";
import { Eraser, PaintBucket, Pencil, Printer, RotateCcw, Undo2 } from "lucide-react";
import { BRUSH_SIZES, COLORING_COLORS } from "@/components/coloring/palette";
import ColoringSaveButton from "@/components/coloring/ColoringSaveButton";
import {
  BLOCKED_MESSAGE,
  composeColoringPage,
  printColoringPage,
  saveColoringPage,
} from "@/lib/coloringExport";

const TOOLS = [
  { id: "fill", label: "Fill", Icon: PaintBucket },
  { id: "brush", label: "Brush", Icon: Pencil },
  { id: "eraser", label: "Eraser", Icon: Eraser },
];

const MAX_UNDO = 5;

function coloringStoreKey(slug, pageNumber) {
  return `alabs-color:${slug || "page"}:${pageNumber || 1}`;
}

function readSavedColoring(slug, pageNumber) {
  try {
    return window.localStorage.getItem(coloringStoreKey(slug, pageNumber)) || "";
  } catch {
    return "";
  }
}

function writeSavedColoring(slug, pageNumber, canvas) {
  try {
    const key = coloringStoreKey(slug, pageNumber);
    if (!canvas) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, canvas.toDataURL("image/png"));
  } catch {
    /* a full or blocked store still lets the child color this visit */
  }
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

// Paper is nearly white. Lines, the page frame, and the gray edge of a
// stroke count as walls so a tap stays inside the shape.
function buildWalls(imageData) {
  const { width, height, data } = imageData;
  const dark = new Uint8Array(width * height);
  for (let i = 0; i < dark.length; i += 1) {
    const o = i * 4;
    if (data[o + 3] < 20) continue;
    if (data[o] + data[o + 1] + data[o + 2] < 690) dark[i] = 1;
  }
  const walls = new Uint8Array(dark);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      if (!dark[row + x]) continue;
      if (x > 0) walls[row + x - 1] = 1;
      if (x < width - 1) walls[row + x + 1] = 1;
      if (y > 0) walls[row - width + x] = 1;
      if (y < height - 1) walls[row + width + x] = 1;
    }
  }
  return walls;
}

function floodFill(colorCtx, walls, x, y, hex) {
  const canvas = colorCtx.canvas;
  const w = canvas.width;
  const h = canvas.height;
  const sx = Math.floor(x);
  const sy = Math.floor(y);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
  const start = sy * w + sx;
  if (walls[start]) return;
  const img = colorCtx.getImageData(0, 0, w, h);
  const data = img.data;
  const fill = hexToRgb(hex);
  const oi = start * 4;
  const origin = [data[oi], data[oi + 1], data[oi + 2], data[oi + 3]];
  if (
    Math.abs(origin[0] - fill[0]) < 12
    && Math.abs(origin[1] - fill[1]) < 12
    && Math.abs(origin[2] - fill[2]) < 12
    && origin[3] > 200
  ) {
    return;
  }
  const matches = (index) => {
    const i = index * 4;
    return Math.abs(data[i] - origin[0]) < 18
      && Math.abs(data[i + 1] - origin[1]) < 18
      && Math.abs(data[i + 2] - origin[2]) < 18
      && Math.abs(data[i + 3] - origin[3]) < 18;
  };
  const stack = [start];
  const seen = new Uint8Array(w * h);
  while (stack.length) {
    const index = stack.pop();
    if (seen[index] || walls[index] || !matches(index)) continue;
    seen[index] = 1;
    const i = index * 4;
    data[i] = fill[0];
    data[i + 1] = fill[1];
    data[i + 2] = fill[2];
    data[i + 3] = 255;
    const cx = index % w;
    const cy = (index - cx) / w;
    if (cx > 0) stack.push(index - 1);
    if (cx < w - 1) stack.push(index + 1);
    if (cy > 0) stack.push(index - w);
    if (cy < h - 1) stack.push(index + w);
  }
  colorCtx.putImageData(img, 0, 0);
}

// Line art stays on top. Color goes on the layer under it, so a fill
// cannot paint over the lines. Touch and mouse both use pointer events.
export default function ColoringCanvas({
  lineArtUrl,
  title = "Coloring page",
  slug = "",
  pageNumber,
  pdfUrl = "",
}) {
  const frameRef = useRef(null);
  const barRef = useRef(null);
  const colorRef = useRef(null);
  const artRef = useRef(null);
  const wallsRef = useRef(null);
  const historyRef = useRef([]);
  const drawing = useRef(false);
  const last = useRef(null);
  const [tool, setTool] = useState("fill");
  const [color, setColor] = useState(COLORING_COLORS[0].hex);
  const [size, setSize] = useState(BRUSH_SIZES[1].px);
  const [ready, setReady] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [barHeight, setBarHeight] = useState(168);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  // The toolbar wraps onto a second row on a phone, so the page leaves exactly
  // as much room under the picture as the toolbar really takes.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return undefined;
    setBarHeight(bar.offsetHeight);
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => setBarHeight(bar.offsetHeight));
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  const remember = () => {
    const canvas = colorRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current.push(snap);
    if (historyRef.current.length > MAX_UNDO) historyRef.current.shift();
    setCanUndo(true);
  };

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setCanUndo(false);
    historyRef.current = [];
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (cancelled) return;
      const frame = frameRef.current;
      const colorCanvas = colorRef.current;
      const artCanvas = artRef.current;
      if (!frame || !colorCanvas || !artCanvas) return;
      const narrow = window.innerWidth < 768;
      // The page is fitted into the space left between its own top edge and the
      // toolbar, on a phone as well as a desktop: the toolbar and the site's
      // bottom bar sit below it, so neither covers the picture a child colors.
      const maxWidth = Math.min(frame.clientWidth || window.innerWidth - 16, narrow ? window.innerWidth - 16 : 1100);
      const top = Math.max(0, colorCanvas.getBoundingClientRect().top);
      // On a phone the toolbar sits below the page rather than over it, so the
      // only thing under the picture is the site's own five-door bar.
      const bar = barRef.current?.offsetHeight || 168;
      const reserved = narrow ? bar + 80 : bar + 24;
      const maxHeight = Math.max(narrow ? 300 : 520, window.innerHeight - top - reserved);
      const scale = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
      const cssWidth = Math.max(1, Math.round(image.width * scale));
      const cssHeight = Math.max(1, Math.round(image.height * scale));
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      let width = Math.min(image.width, Math.round(cssWidth * dpr));
      let height = Math.min(image.height, Math.round(cssHeight * dpr));
      const longest = Math.max(width, height);
      if (longest > 2200) {
        const fit = 2200 / longest;
        width = Math.max(1, Math.round(width * fit));
        height = Math.max(1, Math.round(height * fit));
      }
      colorCanvas.width = width;
      colorCanvas.height = height;
      artCanvas.width = width;
      artCanvas.height = height;
      colorCanvas.style.width = `${cssWidth}px`;
      colorCanvas.style.height = `${cssHeight}px`;
      const colorCtx = colorCanvas.getContext("2d", { willReadFrequently: true });
      colorCtx.clearRect(0, 0, width, height);
      const artCtx = artCanvas.getContext("2d", { willReadFrequently: true });
      artCtx.clearRect(0, 0, width, height);
      artCtx.drawImage(image, 0, 0, width, height);
      wallsRef.current = buildWalls(artCtx.getImageData(0, 0, width, height));
      const saved = readSavedColoring(slug, pageNumber);
      if (saved) {
        const kept = new Image();
        kept.onload = () => {
          if (cancelled) return;
          colorCtx.drawImage(kept, 0, 0, width, height);
          setReady(true);
        };
        kept.onerror = () => {
          if (!cancelled) setReady(true);
        };
        kept.src = saved;
      } else {
        setReady(true);
      }
    };
    image.onerror = () => {
      if (!cancelled) setReady(false);
    };
    image.src = lineArtUrl;
    return () => {
      cancelled = true;
    };
  }, [lineArtUrl]);

  const point = (event) => {
    const canvas = colorRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const stroke = (from, to) => {
    const canvas = colorRef.current;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = size * (rect.width ? canvas.width / rect.width : 1);
    if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = color;
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  };

  const persist = () => {
    const canvas = colorRef.current;
    if (!canvas || !slug) return;
    writeSavedColoring(slug, pageNumber, canvas);
  };

  const onPointerDown = (event) => {
    if (!ready || !wallsRef.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = point(event);
    remember();
    if (tool === "fill") {
      floodFill(colorRef.current.getContext("2d", { willReadFrequently: true }), wallsRef.current, at.x, at.y, color);
      persist();
      return;
    }
    drawing.current = true;
    last.current = at;
    stroke(at, at);
  };

  const onPointerMove = (event) => {
    if (!drawing.current || tool === "fill") return;
    const at = point(event);
    stroke(last.current, at);
    last.current = at;
  };

  const onPointerUp = () => {
    drawing.current = false;
    last.current = null;
    persist();
  };

  const undo = () => {
    const snap = historyRef.current.pop();
    const canvas = colorRef.current;
    if (!snap || !canvas) return;
    canvas.getContext("2d").putImageData(snap, 0, 0);
    setCanUndo(historyRef.current.length > 0);
  };

  const clearColors = () => {
    const canvas = colorRef.current;
    if (!canvas || !ready) return;
    remember();
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    writeSavedColoring(slug, pageNumber, null);
  };

  // The finished page: what the child coloured, under the book's own lines, on a
  // white US Letter sheet at 300 DPI.
  const buildPage = () =>
    composeColoringPage({
      colorCanvas: colorRef.current,
      lineArtUrl,
      pdfUrl,
      pageNumber,
    });

  const printPage = async () => {
    if (!ready || busy) return;
    setBusy("print");
    setNotice("");
    try {
      await printColoringPage(await buildPage(), title);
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
      const { status, width, height } = await saveColoringPage(
        { colorCanvas: colorRef.current, lineArtUrl, pdfUrl, pageNumber },
        `${slug || "coloring-page"}-page-${pageNumber || 1}.png`
      );
      const size = `${width} × ${height} px`;
      if (status === "saved") setNotice(`Saved at ${size}. Check your Downloads.`);
      if (status === "shared") setNotice(`Picture shared at ${size}.`);
      if (status === "blocked") setNotice(BLOCKED_MESSAGE);
      if (status === "cancelled") setNotice("");
    } catch {
      setNotice(BLOCKED_MESSAGE);
    } finally {
      setBusy("");
    }
  };

  return (
    <div
      className="coloring-canvas-space"
      style={{ "--bar-h": `${barHeight}px` }}
    >
      <div ref={frameRef} className="mx-auto w-full max-w-[1100px]">
        <div className="mb-3 flex flex-wrap items-center justify-end gap-3">
          {notice && <p role="status" aria-live="polite" className="text-sm font-semibold text-foreground">{notice}</p>}
          <ColoringSaveButton onSave={savePage} disabled={!ready || Boolean(busy)} saving={busy === "save"} />
        </div>
        <div
          className="relative mx-auto w-fit overflow-hidden rounded-2xl border border-border bg-white shadow-sm"
          style={{ touchAction: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
        >
          <canvas ref={colorRef} className="block max-w-full" aria-label={title} />
          <canvas
            ref={artRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
            style={{ mixBlendMode: "multiply" }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-0"
            style={{ touchAction: "none" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onContextMenu={(event) => event.preventDefault()}
          />
          {!ready && (
            <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
              Opening the page…
            </p>
          )}
        </div>
      </div>

      <div
        ref={barRef}
        className="mt-4 rounded-2xl border border-border bg-background px-3 pt-2 max-md:fixed max-md:inset-x-0 max-md:bottom-16 max-md:z-30 max-md:mt-0 max-md:rounded-none max-md:border-x-0 max-md:border-b-0 max-md:bg-background/95 md:fixed md:inset-x-0 md:bottom-0 md:z-30 md:mt-0 md:rounded-none md:border-x-0 md:border-b-0 md:bg-background/95 md:backdrop-blur md:pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto flex max-w-[1100px] flex-col gap-2 pb-2">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tools">
            {TOOLS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={tool === id}
                onClick={() => setTool(id)}
                className={`inline-flex h-12 min-w-[4.5rem] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold ${
                  tool === id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                {label}
              </button>
            ))}
            {BRUSH_SIZES.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={size === option.px}
                onClick={() => {
                  setSize(option.px);
                  setTool((current) => (current === "fill" ? "brush" : current));
                }}
                className={`inline-flex h-12 min-w-12 shrink-0 items-center justify-center rounded-xl border px-3 text-sm font-semibold ${
                  size === option.px && tool !== "fill"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground"
                }`}
              >
                {option.label}
              </button>
            ))}
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground disabled:opacity-40"
            >
              <Undo2 className="h-5 w-5" aria-hidden="true" />
              Undo
            </button>
            <button
              type="button"
              onClick={printPage}
              disabled={!ready || busy === "print"}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground disabled:opacity-40"
            >
              <Printer className="h-5 w-5" aria-hidden="true" />
              Print my page
            </button>
            <button
              type="button"
              onClick={clearColors}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground"
            >
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              Clear
            </button>
            <button
              type="button"
              onClick={clearColors}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground"
            >
              Start again
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1" role="listbox" aria-label="Colors">
            {COLORING_COLORS.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                role="option"
                aria-selected={color === swatch.hex}
                aria-label={swatch.name}
                onClick={() => setColor(swatch.hex)}
                className={`h-12 w-12 shrink-0 rounded-full border-2 ${
                  color === swatch.hex ? "border-foreground ring-2 ring-foreground ring-offset-2" : "border-white"
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
          </div>

        </div>
      </div>
    </div>
  );
}