// The coloring picture as plain pixels: which pixels are the book's lines, and
// what a tap with the paint bucket colors. No page code in here, so it can be
// tested on its own.

const MATCH = 18;

// The longest side the picture is worked on at. It never depends on the screen,
// so turning a tablet or coming back on a phone keeps the same picture.
export const WORK_SIDE = 2000;

export function workSize(width, height) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const scale = WORK_SIDE / Math.max(w, h);
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

export function hexToRgb(hex) {
  const value = String(hex || "").replace("#", "");
  return [0, 2, 4].map((at) => parseInt(value.slice(at, at + 2), 16) || 0);
}

function spread(source, width, height, radius) {
  const across = new Uint8Array(source.length);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    let reach = -1;
    for (let x = 0; x < width; x += 1) {
      if (source[row + x]) reach = x + radius;
      if (x <= reach) across[row + x] = 1;
    }
    reach = width;
    for (let x = width - 1; x >= 0; x -= 1) {
      if (source[row + x]) reach = x - radius;
      if (x >= reach) across[row + x] = 1;
    }
  }
  const out = new Uint8Array(source.length);
  for (let x = 0; x < width; x += 1) {
    let reach = -1;
    for (let y = 0; y < height; y += 1) {
      if (across[y * width + x]) reach = y + radius;
      if (y <= reach) out[y * width + x] = 1;
    }
    reach = height;
    for (let y = height - 1; y >= 0; y -= 1) {
      if (across[y * width + x]) reach = y - radius;
      if (y >= reach) out[y * width + x] = 1;
    }
  }
  return out;
}

// `dark` is the line itself. `walls` is the line made a little thicker, which
// closes the hairline gaps that let a fill run out of its shape.
export function buildWalls(data, width, height) {
  const dark = new Uint8Array(width * height);
  for (let i = 0, o = 0; i < dark.length; i += 1, o += 4) {
    if (data[o + 3] > 20 && data[o] + data[o + 1] + data[o + 2] < 690) dark[i] = 1;
  }
  const radius = Math.max(1, Math.round(Math.max(width, height) / 700));
  return { dark, walls: spread(dark, width, height, radius), radius, width, height };
}

// Where a tap really meant. A finger often lands on a line, or in a sliver too
// thin to hold an open pixel, so look around it for the nearest paper.
function findStart({ dark, walls, radius, width, height }, x, y, reach) {
  const px = Math.min(width - 1, Math.max(0, Math.floor(x)));
  const py = Math.min(height - 1, Math.max(0, Math.floor(y)));
  const at = py * width + px;
  if (!walls[at]) return { start: at, blocked: walls };
  let paper = dark[at] ? -1 : at;
  if (paper < 0) {
    let best = Infinity;
    for (let dy = -reach; dy <= reach; dy += 1) {
      const ny = py + dy;
      if (ny < 0 || ny >= height) continue;
      for (let dx = -reach; dx <= reach; dx += 1) {
        const nx = px + dx;
        const away = dx * dx + dy * dy;
        if (nx < 0 || nx >= width || away >= best || away > reach * reach) continue;
        if (!dark[ny * width + nx]) {
          best = away;
          paper = ny * width + nx;
        }
      }
    }
    if (paper < 0) return null;
  }
  if (!walls[paper]) return { start: paper, blocked: walls };
  // Walk over paper only, never across a line, to this shape's open middle.
  const seen = new Set([paper]);
  let edge = [paper];
  for (let step = 0; step < radius * 4 && edge.length; step += 1) {
    const next = [];
    for (const index of edge) {
      const cx = index % width;
      const around = [
        cx > 0 ? index - 1 : -1,
        cx < width - 1 ? index + 1 : -1,
        index - width,
        index + width < dark.length ? index + width : -1,
      ];
      for (const n of around) {
        if (n < 0 || dark[n] || seen.has(n)) continue;
        if (!walls[n]) return { start: n, blocked: walls };
        seen.add(n);
        next.push(n);
      }
    }
    edge = next;
  }
  // A tiny shape with no open middle: the line itself is the wall.
  return { start: paper, blocked: dark, tiny: true };
}

// Paints one shape into `data` (the color layer's RGBA) and returns the box that
// changed, or null when there is nothing to paint.
export function fillShape(data, map, x, y, hex, reach = 24) {
  const { dark, walls, width, height } = map;
  const found = findStart(map, x, y, Math.round(reach));
  if (!found) return null;
  const { start, blocked, tiny } = found;
  const fill = hexToRgb(hex);
  const total = width * height;
  const o = start * 4;
  const r0 = data[o];
  const g0 = data[o + 1];
  const b0 = data[o + 2];
  const a0 = data[o + 3];
  if (a0 > 200 && Math.abs(r0 - fill[0]) < 12 && Math.abs(g0 - fill[1]) < 12 && Math.abs(b0 - fill[2]) < 12) return null;
  const same = (index) => {
    const i = index * 4;
    if (Math.abs(data[i + 3] - a0) >= MATCH) return false;
    return a0 < 8 || (
      Math.abs(data[i] - r0) < MATCH && Math.abs(data[i + 1] - g0) < MATCH && Math.abs(data[i + 2] - b0) < MATCH
    );
  };

  const taken = new Uint8Array(total);
  const stack = new Int32Array(total);
  const limit = tiny ? Math.round(total * 0.02) : total;
  let size = 1;
  let count = 0;
  stack[0] = start;
  taken[start] = 1;
  while (size) {
    size -= 1;
    const index = stack[size];
    count += 1;
    if (count > limit) return null;
    const cx = index % width;
    const visit = (n) => {
      if (taken[n] || blocked[n] || !same(n)) return;
      taken[n] = 1;
      stack[size] = n;
      size += 1;
    };
    if (cx > 0) visit(index - 1);
    if (cx < width - 1) visit(index + 1);
    if (index >= width) visit(index - width);
    if (index < total - width) visit(index + width);
  }

  // Grow the color out to the line and a little way under it, so no white rim
  // is left. It never goes from a line to the paper on the other side.
  let edge = [];
  for (let i = 0; i < total; i += 1) {
    if (taken[i] !== 1) continue;
    const cx = i % width;
    if (
      (cx > 0 && !taken[i - 1]) || (cx < width - 1 && !taken[i + 1])
      || (i >= width && !taken[i - width]) || (i < total - width && !taken[i + width])
    ) edge.push(i);
  }
  const under = [];
  const depth = new Map();
  for (let step = 0; step < map.radius * 2 + 2 && edge.length; step += 1) {
    const next = [];
    for (const index of edge) {
      const cx = index % width;
      const inLine = dark[index];
      const level = depth.get(index) || 0;
      const grow = (n) => {
        if (taken[n]) return;
        if (dark[n]) {
          if (level >= 3) return;
          depth.set(n, level + 1);
        } else {
          if (inLine) return;
          const alpha = data[n * 4 + 3];
          const soft = alpha > 0 && alpha < 250 && !same(n);
          if (!soft && !(walls[n] && same(n))) return;
          if (soft) {
            if (level >= 2) return;
            depth.set(n, level + 1);
            taken[n] = 2;
            under.push(n);
            next.push(n);
            return;
          }
        }
        taken[n] = 1;
        next.push(n);
      };
      if (cx > 0) grow(index - 1);
      if (cx < width - 1) grow(index + 1);
      if (index >= width) grow(index - width);
      if (index < total - width) grow(index + width);
    }
    edge = next;
  }

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let i = 0; i < total; i += 1) {
    if (!taken[i]) continue;
    const px = i % width;
    const py = (i - px) / width;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
    if (taken[i] !== 1) continue;
    const at = i * 4;
    data[at] = fill[0];
    data[at + 1] = fill[1];
    data[at + 2] = fill[2];
    data[at + 3] = 255;
  }
  // The soft edge of a brush stroke keeps its color, with the fill behind it.
  for (const i of under) {
    const at = i * 4;
    const a = data[at + 3] / 255;
    for (let c = 0; c < 3; c += 1) data[at + c] = Math.round(data[at + c] * a + fill[c] * (1 - a));
    data[at + 3] = 255;
  }
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1, count };
}

// The lines on clear paper, so the colors show through from the layer below.
export function clearPaper(data) {
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    const r = data[i] * a + 255 * (1 - a);
    const g = data[i + 1] * a + 255 * (1 - a);
    const b = data[i + 2] * a + 255 * (1 - a);
    const ink = 255 - Math.min(r, g, b);
    if (ink < 3) {
      data[i + 3] = 0;
      continue;
    }
    const back = 255 - ink;
    data[i] = ((r - back) * 255) / ink;
    data[i + 1] = ((g - back) * 255) / ink;
    data[i + 2] = ((b - back) * 255) / ink;
    data[i + 3] = ink;
  }
  return data;
}
