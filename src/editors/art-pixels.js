// =====================================================================
//  art-pixels.js: the pixel maths behind the art editor
// ---------------------------------------------------------------------
//  Nothing in here touches the page or the project. These are small,
//  pure functions: "which pixels make a line from here to there",
//  "flip this block", "which 15 colours best sum up this picture".
//  Keeping them apart from art.js makes both files easier to read.
//
//  A "block" is a Uint8Array of w*h slot numbers (0-15), row by row.
// =====================================================================

import { rgb15 } from '../console/specs.js';

/** Call plot(x, y) for every pixel on a straight line (Bresenham). */
export function linePoints(x0, y0, x1, y1, plot) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    plot(x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** A rectangle between two corners (in any order), outline or filled. */
export function rectPoints(x0, y0, x1, y1, filled, plot) {
  const ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1);
  for (let y = ay; y <= by; y++) {
    for (let x = ax; x <= bx; x++) {
      if (filled || y === ay || y === by || x === ax || x === bx) plot(x, y);
    }
  }
}

/**
 * An ellipse that exactly fits the box between two corners, outline or filled.
 * (Alois Zingl's integer ellipse: it handles even sizes, which the usual
 * centre-and-radius method cannot, and even sizes are what 8x8 tiles need.)
 */
export function ellipsePoints(x0, y0, x1, y1, filled, plot) {
  // Collect the outline as a left and right edge per row, so filling is just spans.
  const rows = new Map();
  const mark = (x, y) => {
    const r = rows.get(y);
    if (!r) rows.set(y, [x, x]); else { if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x; }
    if (!filled) plot(x, y);
  };
  let a = Math.abs(x1 - x0), b = Math.abs(y1 - y0), b1 = b & 1;
  let dx = 4 * (1 - a) * b * b, dy = 4 * (b1 + 1) * a * a;
  let err = dx + dy + b1 * a * a, e2;
  if (x0 > x1) { x0 = x1; x1 += a; }
  if (y0 > y1) y0 = y1;
  y0 += (b + 1) >> 1; y1 = y0 - b1;
  a *= 8 * a; b1 = 8 * b * b;
  do {
    mark(x1, y0); mark(x0, y0); mark(x0, y1); mark(x1, y1);
    e2 = 2 * err;
    if (e2 <= dy) { y0++; y1--; err += dy += a; }
    if (e2 >= dx || 2 * err > dy) { x0++; x1--; err += dx += b1; }
  } while (x0 <= x1);
  while (y0 - y1 < b) { mark(x0 - 1, y0); mark(x1 + 1, y0++); mark(x0 - 1, y1); mark(x1 + 1, y1--); }
  if (filled) for (const [y, [l, r]] of rows) for (let x = l; x <= r; x++) plot(x, y);
}

/**
 * Flood fill: replace the connected area of one value (touching sides, not
 * corners) with another. get/set read and write one pixel of a w x h area.
 */
export function floodFill(get, set, w, h, x, y, v) {
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const from = get(x, y);
  if (from === v) return;
  const stack = [x, y];
  while (stack.length) {
    const py = stack.pop(), px = stack.pop();
    if (px < 0 || py < 0 || px >= w || py >= h || get(px, py) !== from) continue;
    set(px, py, v);
    stack.push(px + 1, py, px - 1, py, px, py + 1, px, py - 1);
  }
}

// ---------- whole-block changes (each returns a new block) ----------

export function flipH(d, w, h) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = d[y * w + (w - 1 - x)];
  return out;
}

export function flipV(d, w, h) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = d[(h - 1 - y) * w + x];
  return out;
}

/** A quarter turn clockwise. The result is h wide and w tall. */
export function rotateCW(d, w, h) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < w; y++) for (let x = 0; x < h; x++) out[y * h + x] = d[(h - 1 - x) * w + y];
  return out;
}

/** Slide everything by (dx, dy); what falls off one edge comes back on the other. */
export function shiftWrap(d, w, h, dx, dy) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) out[((y + dy + h) % h) * w + ((x + dx + w) % w)] = d[y * w + x];
  }
  return out;
}

// ---------- colour matching, for importing pictures ----------

// How different two 15-bit colours look. Green counts most, as the eye is keenest there.
function distance(a, b) {
  const dr = (a & 31) - (b & 31), dg = ((a >> 5) & 31) - ((b >> 5) & 31), db = ((a >> 10) & 31) - ((b >> 10) & 31);
  return 2 * dr * dr + 4 * dg * dg + 3 * db * db;
}
const brightness = (c) => 2 * (c & 31) + 4 * ((c >> 5) & 31) + 3 * ((c >> 10) & 31);

/**
 * Turn a picture (RGBA bytes) into slot numbers 1-15 of one palette, choosing
 * the nearest colour for every pixel. Mostly see-through pixels become slot 0.
 * `palette` is 16 colours of 15 bits; slot 0 is never chosen (it is see-through).
 */
export function matchToPalette(rgba, palette) {
  const out = new Uint8Array(rgba.length / 4);
  const memo = new Map();   // pictures repeat colours a lot: work each one out once
  for (let i = 0; i < out.length; i++) {
    if (rgba[i * 4 + 3] < 128) continue;
    const c = rgb15(rgba[i * 4] >> 3, rgba[i * 4 + 1] >> 3, rgba[i * 4 + 2] >> 3);
    let slot = memo.get(c);
    if (slot === undefined) {
      let best = Infinity;
      slot = 1;
      for (let s = 1; s < 16; s++) {
        const d = distance(c, palette[s]);
        if (d < best) { best = d; slot = s; }
      }
      memo.set(c, slot);
    }
    out[i] = slot;
  }
  return out;
}

/**
 * Choose up to `max` colours that sum up a picture ("median cut": keep
 * splitting the group of colours that varies most until there are enough
 * groups, then average each group). Returns { colors, total } where colors
 * is a list of 15-bit colours from dark to light and total is how many
 * different colours the picture had.
 */
export function buildPalette(rgba, max = 15) {
  const counts = new Map();
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const c = rgb15(rgba[i] >> 3, rgba[i + 1] >> 3, rgba[i + 2] >> 3);
    counts.set(c, (counts.get(c) || 0) + 1);
  }
  const all = [...counts].map(([c, n]) => ({ c, n, v: [c & 31, (c >> 5) & 31, (c >> 10) & 31] }));
  const byLight = (a, b) => brightness(a) - brightness(b);
  if (all.length <= max) return { colors: all.map((e) => e.c).sort(byLight), total: all.length };

  const measure = (list) => {
    let axis = 0, range = -1, n = 0;
    for (let k = 0; k < 3; k++) {
      let lo = 31, hi = 0;
      for (const e of list) { if (e.v[k] < lo) lo = e.v[k]; if (e.v[k] > hi) hi = e.v[k]; }
      if (hi - lo > range) { range = hi - lo; axis = k; }
    }
    for (const e of list) n += e.n;
    return { list, axis, range, n };
  };
  const boxes = [measure(all)];
  while (boxes.length < max) {
    // split the box that is both varied and well used
    let pick = -1, score = 0;
    boxes.forEach((b, i) => {
      const s = b.list.length > 1 ? (b.range + 1) * Math.sqrt(b.n) : 0;
      if (s > score) { score = s; pick = i; }
    });
    if (pick < 0) break;
    const b = boxes[pick];
    b.list.sort((p, q) => p.v[b.axis] - q.v[b.axis]);
    let half = b.n / 2, cut = 0;
    while (cut < b.list.length - 1 && half > 0) half -= b.list[cut++].n;
    cut = Math.max(1, Math.min(b.list.length - 1, cut));
    boxes.splice(pick, 1, measure(b.list.slice(0, cut)), measure(b.list.slice(cut)));
  }
  const colors = boxes.map((b) => {
    const sum = [0, 0, 0];
    for (const e of b.list) for (let k = 0; k < 3; k++) sum[k] += e.v[k] * e.n;
    return rgb15(Math.round(sum[0] / b.n), Math.round(sum[1] / b.n), Math.round(sum[2] / b.n));
  });
  return { colors: [...new Set(colors)].sort(byLight), total: all.length };
}
