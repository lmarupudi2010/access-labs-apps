import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import ColoringSurface from "@/lib/coloringSurface";

const MAX_ZOOM = 5;
const TAP_SLOP = 18;
const PALM_MS = 1500;

// The picture itself. One finger, a pencil or a mouse colors. Two fingers move
// and zoom. Nothing here ever scrolls the page behind it.
const ColoringSheet = forwardRef(function ColoringSheet(
  { lineArtUrl, title, storeKey, tool, color, size, onReady, onError, onHistory, onZoom },
  ref
) {
  const stageRef = useRef(null);
  const sheetRef = useRef(null);
  const colorRef = useRef(null);
  const artRef = useRef(null);
  const surfaceRef = useRef(null);
  const readyRef = useRef(false);
  const shape = useRef({ width: 0, height: 0 });
  const view = useRef({ scale: 1, x: 0, y: 0, fit: 0 });
  const live = useRef({});
  live.current = { tool, color, size, onReady, onError, onHistory, onZoom };
  const [ready, setReady] = useState(false);

  // Fit the whole picture in the space there is, then apply the child's zoom.
  const place = () => {
    const stage = stageRef.current;
    const sheet = sheetRef.current;
    const { width, height } = shape.current;
    if (!stage || !sheet || !width || !stage.clientWidth || !stage.clientHeight) return;
    const pad = 8;
    const fit = Math.min((stage.clientWidth - pad * 2) / width, (stage.clientHeight - pad * 2) / height);
    const v = view.current;
    // Turning the tablet keeps the same part of the picture in the middle.
    if (v.fit && v.fit !== fit) {
      v.x *= fit / v.fit;
      v.y *= fit / v.fit;
    }
    v.fit = fit;
    const spareX = Math.max(0, (width * fit * v.scale - (stage.clientWidth - pad * 2)) / 2);
    const spareY = Math.max(0, (height * fit * v.scale - (stage.clientHeight - pad * 2)) / 2);
    v.x = Math.min(spareX, Math.max(-spareX, v.x));
    v.y = Math.min(spareY, Math.max(-spareY, v.y));
    sheet.style.width = `${width * fit}px`;
    sheet.style.height = `${height * fit}px`;
    sheet.style.transform = `translate(-50%, -50%) translate(${v.x}px, ${v.y}px) scale(${v.scale})`;
  };

  const zoomTo = (scale, at) => {
    const stage = stageRef.current;
    const v = view.current;
    const next = Math.min(MAX_ZOOM, Math.max(1, scale));
    if (stage) {
      const rect = stage.getBoundingClientRect();
      const cx = (at ? at.x : rect.left + rect.width / 2) - (rect.left + rect.width / 2);
      const cy = (at ? at.y : rect.top + rect.height / 2) - (rect.top + rect.height / 2);
      v.x = cx - ((cx - v.x) * next) / v.scale;
      v.y = cy - ((cy - v.y) * next) / v.scale;
    }
    v.scale = next;
    place();
    live.current.onZoom?.(next);
  };

  useImperativeHandle(ref, () => ({
    undo: () => surfaceRef.current?.undo(),
    clear: () => surfaceRef.current?.clear(),
    zoomBy: (factor) => zoomTo(view.current.scale * factor),
    colorCanvas: () => colorRef.current,
  }));

  useEffect(() => {
    readyRef.current = false;
    setReady(false);
    if (!lineArtUrl) return undefined;
    const surface = new ColoringSurface({
      colorCanvas: colorRef.current,
      artCanvas: artRef.current,
      storeKey,
      onHistory: (steps) => live.current.onHistory?.(steps),
    });
    surfaceRef.current = surface;
    live.current.onHistory?.(0);
    surface.load(lineArtUrl).then((done) => {
      if (!done) return;
      shape.current = { width: surface.color.width, height: surface.color.height };
      view.current = { scale: 1, x: 0, y: 0, fit: 0 };
      place();
      readyRef.current = true;
      setReady(true);
      live.current.onZoom?.(1);
      live.current.onReady?.(true);
    }).catch(() => {
      if (!surface.closed) live.current.onError?.();
    });
    // Leaving the page, locking the tablet or switching apps keeps the colors.
    const keep = () => surface.saveNow();
    const hidden = () => {
      if (document.visibilityState === "hidden") keep();
    };
    window.addEventListener("pagehide", keep);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", keep);
      document.removeEventListener("visibilitychange", hidden);
      live.current.onReady?.(false);
      surface.close();
      if (surfaceRef.current === surface) surfaceRef.current = null;
    };
  }, [lineArtUrl, storeKey]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", place);
      return () => window.removeEventListener("resize", place);
    }
    const observer = new ResizeObserver(place);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const fingers = new Map();
    let mode = ""; // "draw", "tap", "pan" or "pinch"
    let owner = null;
    let down = null;
    let pinch = null;
    let penAt = -Infinity;

    const spot = (event) => {
      const rect = colorRef.current.getBoundingClientRect();
      const perPixel = rect.width ? colorRef.current.width / rect.width : 1;
      return { x: (event.clientX - rect.left) * perPixel, y: (event.clientY - rect.top) * perPixel, perPixel };
    };
    const pair = () => {
      const [a, b] = [...fingers.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
    };
    const hold = (id) => {
      try {
        stage.setPointerCapture(id);
      } catch { /* the finger already left */ }
    };
    const drop = () => {
      mode = "";
      owner = null;
      down = null;
      pinch = null;
    };

    const onDown = (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      const surface = surfaceRef.current;
      if (!surface || !readyRef.current) return;
      const pen = event.pointerType === "pen";
      if (pen) {
        penAt = event.timeStamp;
        // A hand resting on the glass got there first. The pencil wins.
        if (mode === "draw") surface.cancelStroke();
        fingers.clear();
        drop();
      } else if (event.pointerType === "touch" && event.timeStamp - penAt < PALM_MS) {
        return;
      }
      hold(event.pointerId);
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (fingers.size >= 2) {
        // A second finger means move and zoom, so the first one never colored.
        if (mode === "draw") {
          if (event.timeStamp - down.time < 400) surface.cancelStroke();
          else surface.endStroke();
        }
        if (fingers.size === 2) {
          mode = "pinch";
          owner = null;
          pinch = { ...pair(), scale: view.current.scale };
        }
        return;
      }
      owner = event.pointerId;
      const at = spot(event);
      down = { time: event.timeStamp, clientX: event.clientX, clientY: event.clientY, x: view.current.x, y: view.current.y, at };
      const { tool: picked, color: hex, size: px } = live.current;
      if (picked === "fill") {
        mode = "tap";
        return;
      }
      mode = "draw";
      surface.beginStroke(at, { hex, size: px * at.perPixel, erase: picked === "eraser" });
    };

    const onMove = (event) => {
      if (event.pointerType === "pen") penAt = event.timeStamp;
      if (!fingers.has(event.pointerId)) return;
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (mode === "pinch" && fingers.size >= 2) {
        const now = pair();
        view.current.x += now.x - pinch.x;
        view.current.y += now.y - pinch.y;
        pinch.x = now.x;
        pinch.y = now.y;
        zoomTo((pinch.scale * now.gap) / pinch.gap, now);
        return;
      }
      if (event.pointerId !== owner) return;
      if (mode === "draw") {
        const steps = event.getCoalescedEvents?.() || [];
        (steps.length ? steps : [event]).forEach((step) => surfaceRef.current?.moveStroke(spot(step)));
        return;
      }
      if (mode === "tap" && view.current.scale > 1
        && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > TAP_SLOP) mode = "pan";
      if (mode === "pan") {
        view.current.x = down.x + event.clientX - down.clientX;
        view.current.y = down.y + event.clientY - down.clientY;
        place();
      }
    };

    const onEnd = (event) => {
      if (!fingers.delete(event.pointerId)) return;
      const surface = surfaceRef.current;
      if (event.pointerId === owner) {
        if (mode === "draw") surface?.endStroke();
        if (mode === "tap" && event.type === "pointerup" && readyRef.current) {
          const { at } = down;
          const box = colorRef.current;
          if (at.x >= 0 && at.y >= 0 && at.x < box.width && at.y < box.height) {
            surface?.fill(at.x, at.y, live.current.color, 12 * at.perPixel);
          }
        }
        drop();
      }
      // The finger left behind after a pinch does not start to draw.
      if (mode === "pinch" && fingers.size < 2) drop();
      if (!fingers.size) drop();
    };

    const onWheel = (event) => {
      event.preventDefault();
      zoomTo(view.current.scale * Math.exp(-event.deltaY * 0.002), { x: event.clientX, y: event.clientY });
    };
    const still = (event) => event.preventDefault();

    // React's own touch handlers are passive and cannot stop a page from moving,
    // and some tablets ignore the touch-action style, so these are added by hand.
    const strong = { passive: false };
    const list = [
      ["pointerdown", onDown], ["pointermove", onMove], ["pointerup", onEnd], ["pointercancel", onEnd],
      ["lostpointercapture", onEnd], ["wheel", onWheel], ["touchstart", still], ["touchmove", still],
      ["gesturestart", still], ["contextmenu", still], ["dragstart", still],
    ];
    list.forEach(([name, act]) => stage.addEventListener(name, act, strong));
    return () => list.forEach(([name, act]) => stage.removeEventListener(name, act, strong));
  }, []);

  return (
    <div
      ref={stageRef}
      data-coloring-stage
      className="relative min-h-0 min-w-0 flex-1 cursor-crosshair select-none overflow-hidden bg-muted"
      style={{ touchAction: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
    >
      <div
        ref={sheetRef}
        className="absolute left-1/2 top-1/2 bg-white shadow-md"
        style={{ visibility: ready ? "visible" : "hidden" }}
      >
        <canvas ref={colorRef} className="absolute inset-0 h-full w-full" role="img" aria-label={title} />
        <canvas ref={artRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      </div>
      {!ready && (
        <p className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-muted-foreground">
          Opening the page…
        </p>
      )}
    </div>
  );
});

export default ColoringSheet;
