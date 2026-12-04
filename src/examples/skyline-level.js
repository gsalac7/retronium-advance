// =====================================================================
//  skyline-level.js: builds the "Skyline Courier" level map
// ---------------------------------------------------------------------
//  One map, 200 x 20 tiles (1600 x 160 pixels), using all four layers:
//
//    layer 0  clouds. The game draws it at 0.2 of the camera's speed,
//             repeating forever, so it looks very far away.
//    layer 1  a distant row of buildings with the sea below them, drawn
//             at half speed. The sea rows are drawn with a wobble.
//    layer 2  the level itself: roofs, walls and girders (solid), plus
//             water tanks, the parcels, pigeon markers and the mailbox.
//    layer 3  things in FRONT of the courier: railings, plants, lamps.
//
//  The roofs are a short list of numbers rather than thousands of typed
//  characters; the same could be painted by hand in the MAPS tab.
//  Jumps were measured against the courier's jump (about 5 tiles up,
//  7 across): no gap is wider than 4 tiles or climbs more than 3.
// =====================================================================

import { firstMap, setCell } from './util.js';
import { T } from './skyline-art.js';

export const LEVEL_W = 200, LEVEL_H = 20;
const SEA_ROW = 17;                    // the sea fills rows 17-19 of layer 1

// Every roof: [left edge, width, top row], all in tiles.
const ROOFS = [
  [0, 14, 14], [17, 10, 13], [30, 8, 11], [42, 12, 14], [58, 9, 12], [70, 6, 10], [80, 14, 14],
  [98, 8, 13], [110, 10, 10], [124, 12, 14], [140, 8, 12], [152, 8, 10], [164, 10, 13], [178, 22, 14],
];
// Floating girders: [left edge, row, length]. Each is 4 rows above what you jump from.
const GIRDERS = [[21, 9, 4], [46, 10, 4], [52, 6, 3], [84, 10, 3], [89, 6, 4], [127, 10, 4], [168, 9, 3], [184, 10, 4]];
// Which roofs (by position in the list) get which decoration.
const TANKS = [1, 4, 8, 11], LAMPS = [0, 6, 10, 13], ANTENNAS = [2, 5, 9, 12], RAILINGS = [0, 3, 6, 9, 13], VENTS = [2, 7, 12];
const PIGEONS = [3, 6, 9, 12, 13];
const MAILBOX_X = 192;

// A tiny random-number maker that gives the same numbers every time,
// so the clouds and the far city are the same on every build.
function dice(seed) {
  return (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return Math.floor(seed / 0x7fffffff * n); };
}

export function buildLevel(cart) {
  const m = firstMap(cart, 'skyline', LEVEL_W, LEVEL_H);
  const put = (layer, x, y, tile) => setCell(cart, m, layer, x, y, tile);
  const block = (layer, x, y, tile, w, h) => { for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) put(layer, x + dx, y + dy, tile + dx + dy * 32); };
  const empty = (x, y) => cart.maps[m].layers[2][y * LEVEL_W + x] === 0;
  const roll = dice(7);

  // ---- layer 0: clouds scattered over the top half ----
  for (let x = 1; x < LEVEL_W - 4; x += 7 + roll(6)) {
    if (roll(3) === 0) block(0, x, 1 + roll(8), T.CLOUD_SMALL, 3, 1);
    else block(0, x, 1 + roll(6), T.CLOUD_BIG, 4, 2);
  }

  // ---- layer 1: the far city, then the sea ----
  for (let x = 0; x < LEVEL_W;) {
    const w = 3 + roll(4), top = SEA_ROW - 3 - roll(7), set = roll(2) ? T.FAR_DARK : 0;
    for (let dx = 0; dx < w && x + dx < LEVEL_W; dx++) {
      put(1, x + dx, top, T.FAR_TOP + set);
      for (let y = top + 1; y < SEA_ROW; y++) {
        const windows = dx > 0 && dx < w - 1 && (y - top) % 2 === 1;
        put(1, x + dx, y, (windows ? T.FAR_WINDOWS : T.FAR_WALL) + set);
      }
    }
    if (roll(3) === 0) put(1, x + 1, top - 1, T.FAR_ANTENNA);
    x += w + roll(2);
  }
  for (let x = 0; x < LEVEL_W; x++) {
    put(1, x, SEA_ROW, T.WATER_TOP);
    for (let y = SEA_ROW + 1; y < LEVEL_H; y++) put(1, x, y, (x * 3 + y * 5) % 4 === 0 ? T.WATER_GLINT : T.WATER);
  }

  // ---- layer 2: roofs with brick walls down into the sea ----
  ROOFS.forEach(([left, w, top]) => {
    const right = left + w - 1;
    for (let x = left; x <= right; x++) {
      put(2, x, top, x === left ? T.ROOF_L : x === right ? T.ROOF_R : T.ROOF);
      for (let y = top + 1; y < LEVEL_H; y++) {
        const window = (y - top) % 3 === 2 && (x - left) % 3 === 1 && x < right;
        put(2, x, y, x === left ? T.WALL_L : x === right ? T.WALL_R : window ? T.WINDOW : T.WALL);
      }
    }
  });
  for (const [left, row, len] of GIRDERS) {
    for (let i = 0; i < len; i++) put(2, left + i, row, i === 0 ? T.GIRDER_L : i === len - 1 ? T.GIRDER_R : T.GIRDER);
  }

  // ---- decorations: behind the courier on layer 2, in front on layer 3 ----
  ROOFS.forEach(([left, w, top], i) => {
    if (TANKS.includes(i)) block(2, left + w - 3, top - 2, T.TANK, 2, 2);
    if (VENTS.includes(i)) put(2, left + 2, top - 1, T.VENT);
    if (LAMPS.includes(i)) { put(3, left + 2, top - 1, T.LAMP_FOOT); put(3, left + 2, top - 2, T.LAMP_HEAD); }
    if (ANTENNAS.includes(i)) { put(3, left + w - 2, top - 1, T.ANTENNA_FOOT); put(3, left + w - 2, top - 2, T.ANTENNA_TOP); }
    if (RAILINGS.includes(i)) for (let x = left + 5; x < left + 9; x++) put(3, x, top - 1, T.RAILING);
    if (i % 2 === 1) put(3, left + 1, top - 1, T.PLANT);
  });

  // ---- the mailbox, the pigeons and the parcels ----
  // The game finds these tiles when the level starts and turns them into moving things.
  const last = ROOFS[ROOFS.length - 1];
  block(2, MAILBOX_X, last[2] - 3, T.MAILBOX, 2, 3);
  for (const i of PIGEONS) { const [left, w, top] = ROOFS[i]; put(2, Math.min(left + w - 4, MAILBOX_X - 6), top - 1, T.PIGEON_START); }

  const parcel = (x, y) => { if (empty(x, y)) put(2, x, y, T.PARCEL); };
  ROOFS.forEach(([left, w, top], i) => {
    if (i === ROOFS.length - 1) return;                            // the last roof is the home stretch
    const mid = left + (w >> 1);
    parcel(mid - 2, top - 2); parcel(mid, top - 2);
    if (i === 0) parcel(mid + 2, top - 2);
    // one more in the air over the gap to the next roof, as a reward for a full jump
    const gap = (left + w + ROOFS[i + 1][0]) >> 1;
    parcel(gap, Math.min(top, ROOFS[i + 1][2]) - 4);
  });
  for (const [left, row, len] of GIRDERS) for (let i = 0; i < len; i += 2) parcel(left + i, row - 2);
}
