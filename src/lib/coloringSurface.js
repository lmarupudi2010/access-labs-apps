import { buildWalls, clearPaper, fillShape, workSize } from "@/lib/coloringEngine";
import { readColoring, writeColoring } from "@/lib/coloringStore";

const UNDO_STEPS = 40;
const UNDO_BYTES = 90 * 1024 * 1024;

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image"));
    image.src = src;
  });

// One picture being colored: the color layer, the lines over it, undo and the
// saved copy. The screen size is not its business.
export default class ColoringSurface {
  constructor({ colorCanvas, artCanvas, storeKey, onHistory }) {
    this.color = colorCanvas;
    this.art = artCanvas;
    this.key = storeKey;
    this.onHistory = onHistory || (() => {});
    this.ctx = colorCanvas.getContext("2d", { willReadFrequently: true });
    this.backup = document.createElement("canvas");
    this.backupCtx = this.backup.getContext("2d", { willReadFrequently: true });
    this.history = [];
    this.stroke = null;
    this.timer = 0;
    this.closed = false;
  }

  async load(url) {
    const image = await loadImage(url);
    if (this.closed) return false;
    const { width, height } = workSize(image.width, image.height);
    [this.color, this.art, this.backup].forEach((canvas) => {
      canvas.width = width;
      canvas.height = height;
    });
    const artCtx = this.art.getContext("2d", { willReadFrequently: true });
    artCtx.imageSmoothingQuality = "high";
    artCtx.drawImage(image, 0, 0, width, height);
    const pixels = artCtx.getImageData(0, 0, width, height);
    this.map = buildWalls(pixels.data, width, height);
    clearPaper(pixels.data);
    artCtx.putImageData(pixels, 0, 0);

    const saved = await readColoring(this.key).catch(() => null);
    if (this.closed) return false;
    if (saved) {
      const src = URL.createObjectURL(saved);
      try {
        const kept = await loadImage(src);
        // Colors saved for a page of another shape belong to an older edition.
        if (!this.closed && Math.abs(kept.width / kept.height - width / height) < 0.02) {
          this.ctx.drawImage(kept, 0, 0, width, height);
          this.backupCtx.drawImage(this.color, 0, 0);
        }
      } catch { /* an unreadable copy starts the page fresh */ } finally {
        URL.revokeObjectURL(src);
      }
    }
    return !this.closed;
  }

  // The box, with room for a soft edge, kept inside the picture.
  box(x0, y0, x1, y1) {
    const x = Math.max(0, Math.floor(x0));
    const y = Math.max(0, Math.floor(y0));
    const right = Math.min(this.color.width, Math.ceil(x1));
    const bottom = Math.min(this.color.height, Math.ceil(y1));
    return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
  }

  // Keep what was there before in `box`, then take the new pixels as settled.
  commit(box) {
    if (!box) return;
    this.history.push({ ...box, pixels: this.backupCtx.getImageData(box.x, box.y, box.width, box.height) });
    let bytes = this.history.reduce((sum, step) => sum + step.width * step.height * 4, 0);
    while (this.history.length > 1 && (this.history.length > UNDO_STEPS || bytes > UNDO_BYTES)) {
      const old = this.history.shift();
      bytes -= old.width * old.height * 4;
    }
    this.copyToBackup(box);
    this.onHistory(this.history.length);
    this.saveSoon();
  }

  copyToBackup({ x, y, width, height }) {
    this.backupCtx.clearRect(x, y, width, height);
    this.backupCtx.drawImage(this.color, x, y, width, height, x, y, width, height);
  }

  fill(x, y, hex, reach) {
    const { width, height } = this.color;
    const image = this.ctx.getImageData(0, 0, width, height);
    const box = fillShape(image.data, this.map, x, y, hex, reach);
    if (!box) return false;
    this.ctx.putImageData(image, 0, 0, box.x, box.y, box.width, box.height);
    this.commit(box);
    return true;
  }

  beginStroke({ x, y }, { hex, size, erase }) {
    this.endStroke();
    this.stroke = { hex, size, erase, last: { x, y }, mid: { x, y }, x0: x, y0: y, x1: x, y1: y };
    this.draw((ctx) => {
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.01, y);
    });
  }

  // A curve through the middle points, so a quick finger draws a smooth line.
  moveStroke({ x, y }) {
    const s = this.stroke;
    if (!s) return;
    const mid = { x: (s.last.x + x) / 2, y: (s.last.y + y) / 2 };
    this.draw((ctx) => {
      ctx.moveTo(s.mid.x, s.mid.y);
      ctx.quadraticCurveTo(s.last.x, s.last.y, mid.x, mid.y);
    });
    s.last = { x, y };
    s.mid = mid;
    s.x0 = Math.min(s.x0, x);
    s.y0 = Math.min(s.y0, y);
    s.x1 = Math.max(s.x1, x);
    s.y1 = Math.max(s.y1, y);
  }

  draw(path) {
    const { hex, size, erase } = this.stroke;
    const { ctx } = this;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = size;
    ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    ctx.strokeStyle = erase ? "#000000" : hex;
    ctx.beginPath();
    path(ctx);
    ctx.stroke();
    ctx.restore();
  }

  strokeBox() {
    const s = this.stroke;
    const pad = s.size / 2 + 3;
    return this.box(s.x0 - pad, s.y0 - pad, s.x1 + pad, s.y1 + pad);
  }

  endStroke() {
    const s = this.stroke;
    if (!s) return;
    this.draw((ctx) => {
      ctx.moveTo(s.mid.x, s.mid.y);
      ctx.lineTo(s.last.x, s.last.y);
    });
    const box = this.strokeBox();
    this.stroke = null;
    this.commit(box);
  }

  cancelStroke() {
    if (!this.stroke) return;
    const box = this.strokeBox();
    this.stroke = null;
    if (!box) return;
    this.ctx.clearRect(box.x, box.y, box.width, box.height);
    this.ctx.drawImage(this.backup, box.x, box.y, box.width, box.height, box.x, box.y, box.width, box.height);
  }

  undo() {
    this.cancelStroke();
    const step = this.history.pop();
    if (!step) return;
    this.ctx.putImageData(step.pixels, step.x, step.y);
    this.copyToBackup(step);
    this.onHistory(this.history.length);
    this.saveSoon();
  }

  clear() {
    this.cancelStroke();
    this.ctx.clearRect(0, 0, this.color.width, this.color.height);
    this.commit(this.box(0, 0, this.color.width, this.color.height));
  }

  saveSoon() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.saveNow(), 300);
  }

  // Saves only when something changed since the last save.
  saveNow() {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = 0;
    writeColoring(this.key, new Promise((resolve, reject) => {
      this.color.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("save"))), "image/png");
    }));
  }

  close() {
    this.endStroke();
    this.saveNow();
    this.closed = true;
    this.history = [];
  }
}
