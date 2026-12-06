import React, { useEffect, useRef, useState } from "react";
import { Eraser, PaintBucket, Pencil } from "lucide-react";
import { BRUSH_SIZES, COLORING_COLORS } from "@/components/coloring/palette";

const TOOLS = [
  { id: "brush", label: "Brush", Icon: Pencil },
  { id: "fill", label: "Fill", Icon: PaintBucket },
  { id: "eraser", label: "Eraser", Icon: Eraser },
];

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function isWall(data, index) {
  const i = index * 4;
  const r = data[i];
  const g = data[i + 1];
  const b = data[i + 2];
  const a = data[i + 3];
  if (a < 20) return false;
  return r + g + b < 520;
}

function sameColor(data, index, rgb) {
  const i = index * 4;
  return Math.abs(data[i] - rgb[0]) < 12
    && Math.abs(data[i + 1] - rgb[1]) < 12
    && Math.abs(data[i + 2] - rgb[2]) < 12
    && data[i + 3] > 200;
}

function floodFill(colorCtx, walls, x, y, hex) {
  const canvas = colorCtx.canvas;
  const w = canvas.width;
  const h = canvas.height;
  const sx = Math.floor(x);
  const sy = Math.floor(y);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
  const start = sy * w + sx;
  if (isWall(walls, start)) return;
  const img = colorCtx.getImageData(0, 0, w, h);
  const data = img.data;
  const fill = hexToRgb(hex);
  if (sameColor(data, start, fill)) return;
  const origin = [data[start * 4], data[start * 4 + 1], data[start * 4 + 2], data[start * 4 + 3]];
  const matches = (index) => {
    const i = index * 4;
    return Math.abs(data[i] - origin[0]) < 18
      && Math.abs(data[i + 1] - origin[1]) < 18
      && Math.abs(data[i + 2] - origin[2]) < 18
      && Math.abs(data[i + 3] - origin[3]) < 18;
  };
  const stack = [start];
  const seen = new Uint8Array(w * h);
  let steps = 0;
  while (stack.length && steps < w * h) {
    const index = stack.pop();
    steps += 1;
    if (seen[index] || isWall(walls, index) || !matches(index)) continue;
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

// A coloring page: line art stays on top, and color goes on the layer under it.
// Touch and mouse both use pointer events. Fill stops at the dark lines.
export default function ColoringCanvas({ lineArtUrl, title = "Coloring page" }) {
  const frameRef = useRef(null);
  const colorRef = useRef(null);
  const artRef = useRef(null);
  const wallsRef = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const [tool, setTool] = useState("brush");
  const [color, setColor] = useState(COLORING_COLORS[0]);
  const [size, setSize] = useState(BRUSH_SIZES[1].px);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      const frame = frameRef.current;
      const colorCanvas = colorRef.current;
      const artCanvas = artRef.current;
      if (!frame || !colorCanvas || !artCanvas) return;
      const maxWidth = Math.min(frame.clientWidth || 720, 900);
      const scale = maxWidth / image.width;
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      colorCanvas.width = width;
      colorCanvas.height = height;
      artCanvas.width = width;
      artCanvas.height = height;
      const colorCtx = colorCanvas.getContext("2d");
      colorCtx.clearRect(0, 0, width, height);
      const artCtx = artCanvas.getContext("2d");
      artCtx.clearRect(0, 0, width, height);
      artCtx.drawImage(image, 0, 0, width, height);
      wallsRef.current = artCtx.getImageData(0, 0, width, height).data;
      setReady(true);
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
    const ctx = colorRef.current.getContext("2d");
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = size;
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

  const onPointerDown = (event) => {
    if (!ready) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = point(event);
    if (tool === "fill") {
      floodFill(colorRef.current.getContext("2d"), wallsRef.current, at.x, at.y, color);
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
  };

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <div
        ref={frameRef}
        className="relative mx-auto w-full max-w-[900px] overflow-hidden rounded-2xl border border-border bg-white shadow-sm"
        style={{ touchAction: "none" }}
      >
        <canvas ref={colorRef} className="block h-auto w-full" aria-label={title} />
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
        />
      </div>

      <div className="flex flex-col gap-4 lg:w-56">
        <div className="flex gap-2" role="group" aria-label="Tools">
          {TOOLS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tool === id}
              onClick={() => setTool(id)}
              className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 text-sm font-semibold ${
                tool === id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Brush size</p>
          <div className="mt-2 flex gap-2" role="group" aria-label="Brush size">
            {BRUSH_SIZES.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={size === option.px}
                onClick={() => setSize(option.px)}
                className={`min-h-11 flex-1 rounded-xl border text-sm font-semibold ${
                  size === option.px
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Colors</p>
          <div className="mt-2 flex flex-wrap gap-2" role="listbox" aria-label="Colors">
            {COLORING_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                role="option"
                aria-selected={color === swatch}
                aria-label={swatch}
                onClick={() => setColor(swatch)}
                className={`h-11 w-11 rounded-full border-2 ${
                  color === swatch ? "border-foreground" : "border-white"
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
