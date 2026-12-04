// =====================================================================
//  map-ops.js: the map editor's "sums", with no screen involved
// ---------------------------------------------------------------------
//  Small pure functions that work on map data: resizing, cutting out a
//  block of cells, flood fill, turning a stamp around, and reading or
//  writing a layer as a CSV table. Keeping them apart from map.js means
//  they are easy to read (and to test) on their own.
//
//  A layer is a Uint16Array of w*h cells, row by row. A cell is 16 bits:
//  tile number (0 = empty), flip X, flip Y, palette. See specs.js.
// =====================================================================

import { CELL_TILE, CELL_FLIPX, CELL_FLIPY, LAYER_COUNT, MAP_MAX, TILE_COUNT, cellOf } from '../console/specs.js';

/** New layers for a map resized to w x h. Existing cells stay where they are, anchored top-left. */
export function resizedLayers(map, w, h) {
  const cw = Math.min(w, map.w), ch = Math.min(h, map.h);
  return map.layers.map((old) => {
    const out = new Uint16Array(w * h);
    for (let y = 0; y < ch; y++) out.set(old.subarray(y * map.w, y * map.w + cw), y * w);
    return out;
  });
}

/** How many filled cells would be lost if the map became w x h? */
export function cellsCutOff(map, w, h) {
  let n = 0;
  if (w >= map.w && h >= map.h) return 0;
  for (const layer of map.layers) {
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      if ((x >= w || y >= h) && (layer[y * map.w + x] & CELL_TILE)) n++;
    }
  }
  return n;
}

/** Copy a w x h block of cells out of a layer. Anything outside the map comes back empty. */
export function copyRegion(layer, mapW, mapH, x, y, w, h) {
  const out = new Uint16Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const mx = x + i, my = y + j;
    if (mx >= 0 && my >= 0 && mx < mapW && my < mapH) out[j * w + i] = layer[my * mapW + mx];
  }
  return out;
}

/**
 * Flood fill: every cell joined to (x, y) that holds the same tile number.
 * Returns the cell indexes. Flips and palettes are ignored on purpose:
 * mirrored grass is still grass.
 */
export function floodCells(layer, w, h, x, y) {
  const want = layer[y * w + x] & CELL_TILE;
  const seen = new Uint8Array(w * h);
  const stack = [y * w + x], out = [];
  seen[y * w + x] = 1;
  while (stack.length) {
    const i = stack.pop();
    out.push(i);
    const cx = i % w;
    const tryCell = (j) => { if (!seen[j] && (layer[j] & CELL_TILE) === want) { seen[j] = 1; stack.push(j); } };
    if (cx > 0) tryCell(i - 1);
    if (cx < w - 1) tryCell(i + 1);
    if (i >= w) tryCell(i - w);
    if (i < w * (h - 1)) tryCell(i + w);
  }
  return out;
}

/**
 * The cells a stamp really paints, once the painting options are applied.
 *   stamp   { w, h, cells, raw }. raw = picked from a map, so its cells already
 *           carry flips and palettes; otherwise the cells are plain tile numbers.
 *   opts    { flipX, flipY, pal }: pal -1 means "the tile's own palette"
 *           (or, for a raw stamp, "as it was picked").
 * Flipping mirrors the whole block AND each tile in it, so a 2x2 tree stays a tree.
 */
export function stampCells(stamp, opts, tilePal) {
  const { w, h } = stamp;
  const out = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = stamp.cells[(opts.flipY ? h - 1 - y : y) * w + (opts.flipX ? w - 1 - x : x)];
    const t = c & CELL_TILE;
    if (!t) continue;
    const fx = (stamp.raw && !!(c & CELL_FLIPX)) !== !!opts.flipX;
    const fy = (stamp.raw && !!(c & CELL_FLIPY)) !== !!opts.flipY;
    const pal = opts.pal >= 0 ? opts.pal : stamp.raw ? c >> 12 : tilePal[t];
    out[y * w + x] = cellOf(t, pal, fx, fy);
  }
  return out;
}

/** One layer as CSV text: a row of tile numbers per line. */
export function layerToCsv(map, l) {
  const rows = [];
  for (let y = 0; y < map.h; y++) {
    rows.push(Array.from(map.layers[l].subarray(y * map.w, (y + 1) * map.w), (c) => c & CELL_TILE).join(','));
  }
  return rows.join('\n') + '\n';
}

/** Read CSV text into { w, h, tiles }. Anything that is not a tile number becomes 0 (empty). */
export function csvToTiles(text) {
  const rows = String(text).split(/\r?\n/).map((r) => r.trim()).filter((r) => r.length)
    .slice(0, MAP_MAX).map((r) => r.split(/[,;\t]/).slice(0, MAP_MAX));
  const h = rows.length, w = Math.max(0, ...rows.map((r) => r.length));
  const tiles = new Uint16Array(w * h);
  rows.forEach((r, y) => r.forEach((v, x) => {
    const n = parseInt(v, 10);
    tiles[y * w + x] = n > 0 && n < TILE_COUNT ? n : 0;
  }));
  return { w, h, tiles };
}

export { LAYER_COUNT };
