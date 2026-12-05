// =====================================================================
//  deepwell-art.js: colours, tiles and backdrops of "Deepwell"
// ---------------------------------------------------------------------
//  Everything in the world is built from 16x16 "blocks" (2x2 tiles), so
//  a room is only 15 blocks wide and 10 tall and can be typed as text.
//  Block n sits at tile  floor(n / 16) * 64 + (n % 16) * 2.
//
//    tiles      what                                      palette
//    2-31       terrain blocks: ground, slick wall,       1 (the room)
//               one-way plank, spikes, water, vine,
//               soft block, cracked floor, door, gate
//    64-95      things: wellstone, lever, heart, temper,  6
//               key, charm, raft, the spring, HUD hearts
//    128-143    decorations (tufts, stalactites...)       1
//    192-319    Wren, the hero (see deepwell-art-hero.js) 2
//    320-447    creatures (deepwell-art-beasts.js)        3, 4, 5
//    448-575    the three bosses, 32x32 each              3, 4, 5
//    640-1023   two far backdrops and one near one        1
//
//  Tile flags (state.js gives them names): 0 solid, 1 one-way, 2 vine,
//  3 water, 4 spikes, 5 slick (cannot be gripped), 6 soft, 7 cracked.
//
//  Palettes: 0 words and HUD, 1 THE ROOM (copied from 8-11 when the area
//  changes, so one set of tiles has four moods), 2 Wren, 3-5 creatures,
//  6 things, 7 all white (the hit flash), 8-11 the four areas.
// =====================================================================

import { palette, art, flagBlock, anim } from './util.js';

export const B = (n) => Math.floor(n / 16) * 64 + (n % 16) * 2;     // block number -> its top-left tile

export const T = {
  TOP: B(1), GROUND: B(2), SLICK: B(3), ONEWAY: B(4), SPIKE: B(5), SPIKE_DN: B(6), WATER_TOP: B(7), WATER: B(8),
  VINE: B(9), SOFT: B(10), CRACK: B(11), DOOR: B(12), GATE: B(13), WATER_TOP2: B(14), GROUND2: B(15),
  SAVE: B(16), SAVE_LIT: B(17), LEVER: B(18), LEVER_ON: B(19), HEART: B(20), TEMPER: B(21), KEY: B(22), CHARM: B(23),
  RAFT: B(24), SPRING: B(26), SPRING2: B(27), HUD_HEART: 88, HUD_EMPTY: 89, SHOT: 90, SHOT2: 91, HUD_KEY: 120, SLASH: B(30), SLASH2: B(31),
  TUFT: B(32), STALAC: B(33), SHROOM: B(34), CHAIN: B(35), CRYSTAL: B(36),
  HERO: 192, BEAST: 320, BOSS: 448, FAR_A: 640, FAR_B: 656, NEAR: 896,
};

// ---- a tiny drawing board: shapes in, rows of characters out ----
// Most pictures here are a few ovals with an outline put round them by
// the computer, which keeps every creature in the same friendly style.
export function board(w, h) {
  const g = Array.from({ length: h }, () => new Array(w).fill(0));
  const ok = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const b = {
    g, w, h,
    px(x, y, c) { if (ok(x, y)) g[y][x] = c; return b; },
    rect(x, y, rw, rh, c) { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) b.px(x + i, y + j, c); return b; },
    // an oval centred on (cx, cy); the centre may sit between pixels (7.5)
    ell(cx, cy, rx, ry, c) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) g[y][x] = c;
      }
      return b;
    },
    // every empty pixel that touches a filled one becomes the outline colour
    outline(c = 1) {
      const add = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (g[y][x]) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => ok(x + dx, y + dy) && g[y + dy][x + dx] && g[y + dy][x + dx] !== c)) add.push([x, y]);
      }
      add.forEach(([x, y]) => { g[y][x] = c; });
      return b;
    },
    // copy the left half onto the right, flipped: symmetry for free
    mirror() { for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) g[y][w - 1 - x] = g[y][x]; return b; },
    fn(f) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y, g[y][x]); if (c !== undefined) g[y][x] = c; } return b; },
    rows() { return g.map((r) => r.map((c) => (c ? c.toString(16) : '.')).join('')); },
    put(cart, tile, pal) { art(cart, tile, pal, b.rows()); return b; },
  };
  return b;
}

// the same "random" speckles on every build: a hash of the position
export const hash = (x, y, s = 0) => { let n = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

// ---- the four moods. Slots: 0 the dark behind everything, 1 outline,
// 2-4 stone, 5-6 the growth on top, 7 pale accent, 8-9 water,
// a-c far backdrop, d-e near backdrop, f glow. ----
export const AREA_PALS = [
  ['#10201c', '#0b1412', '#2a3b36', '#3f5a4f', '#5d7d69', '#3c8a4a', '#7fcf5a', '#c9d6b8', '#1d4e6b', '#4fa3c4', '#152a26', '#1b352e', '#234338', '#1a3a30', '#2a5240', '#e8f6a0'],
  ['#0d1626', '#080d18', '#26344f', '#3a4f73', '#5876a0', '#3a7d8c', '#7fd0d6', '#cfe3ee', '#173f7a', '#4b8fe0', '#111d33', '#172743', '#1e3254', '#1b3355', '#284a73', '#a0f0ff'],
  ['#1e0f0c', '#140807', '#4a2a22', '#70402e', '#9a5e3c', '#b5622a', '#f0a040', '#f5dcb0', '#2a5a6a', '#60b0b0', '#2a1410', '#381b14', '#48231a', '#5a2a1c', '#7a3a22', '#ffd060'],
  ['#120e1e', '#0a0812', '#2e2748', '#463b6b', '#6a5a9a', '#7a4a9a', '#c58ae0', '#e6dcf5', '#2a2a6a', '#6a6ae0', '#181330', '#201a40', '#2a2252', '#2c2450', '#3d3270', '#f0b0ff'],
];

function colours(cart) {
  palette(cart, 0, ['#000000', '#16131f', '#fff6e0', '#8a8fa3', '#e8505a', '#f08a3a', '#f2c84b', '#7fcf5a', '#3aa0a0', '#7fd0f0', '#4b6fe0', '#9a5ad0', '#ff9ac0', '#8a5a3a', '#d8b890', '#2c2740']);
  palette(cart, 1, AREA_PALS[0]);
  palette(cart, 2, ['#000000', '#1a1626', '#f6c9a0', '#c98f6a', '#f2c84b', '#c9953a', '#e2573a', '#a83a2e', '#fff6e0', '#d98a4a', '#f7c58a', '#5a3a2a', '#4aa3d9']);
  palette(cart, 3, ['#000000', '#14201a', '#2f6a3a', '#57a84a', '#9fe06a', '#f4ffe0', '#14201a', '#ff5a4a', '#d8c060', '#3aa0a0', '#7fe0d0']);
  palette(cart, 4, ['#000000', '#1e0e0a', '#8a2a1a', '#d8502a', '#ffa040', '#fff6e0', '#1e0e0a', '#fff080', '#6a4a3a', '#a08a7a', '#ffd8a0']);
  palette(cart, 5, ['#000000', '#0e0e24', '#3a3a8a', '#6a6ad8', '#b0b0ff', '#ffffff', '#0e0e24', '#ff70c0', '#50e0e0', '#9a4ad0', '#e0a0ff']);
  palette(cart, 6, ['#000000', '#1a1626', '#b8742a', '#f2c84b', '#fff2a8', '#a8323a', '#e8505a', '#ffb0a8', '#ffffff', '#4a4a6a', '#7a7a9a', '#b0b0c8', '#7ff0e8', '#2aa0b0', '#7fcf5a', '#8a5a3a']);
  palette(cart, 7, new Array(16).fill('#ffffff'));
  AREA_PALS.forEach((p, i) => palette(cart, 8 + i, p));
}

// ---- terrain: each block is a little formula over its 16x16 pixels ----
const stone = (x, y, s) => {
  const row = y >> 3, bx = (x + (row % 2) * 4 + s * 3) % 8;
  if (y % 8 === 7 || bx === 7) return 2;                    // the mortar between bricks
  return hash(x, y, s) < 0.12 ? 4 : hash(x, y, s + 9) < 0.1 ? 2 : 3;
};

function terrain(cart) {
  const gen = (tile, f) => board(16, 16).fn(f).put(cart, tile, 1);
  gen(T.GROUND, (x, y) => stone(x, y, 0));
  gen(T.GROUND2, (x, y) => stone(x, y, 1));
  gen(T.TOP, (x, y) => {
    const drip = 2 + Math.floor(hash(x, 0, 3) * 3);          // the moss hangs down a different amount at every x
    if (y === 0) return hash(x, 1, 4) < 0.25 ? 7 : 6;
    if (y < drip) return 6;
    if (y === drip) return 5;
    return stone(x, y, 0);
  });
  gen(T.SLICK, (x, y) => (x === 0 || y === 0 || x === 15 || y === 15 ? 2 : (x + y) % 9 === 0 || (x + y) % 9 === 1 ? 7 : 4));
  gen(T.ONEWAY, (x, y) => (y > 5 ? (y < 9 && (x === 3 || x === 12) ? 2 : 0) : y === 0 ? 7 : y === 5 ? 1 : x % 8 === 7 ? 2 : y === 1 ? 4 : 3));
  const spike = (x, y) => { const i = x % 4, top = 8 + (i === 0 || i === 3 ? 3 : 0); return y < top ? 0 : y === top || i === 0 ? 7 : i === 3 ? 2 : 4; };
  gen(T.SPIKE, spike);
  gen(T.SPIKE_DN, (x, y) => spike(x, 15 - y));
  // water is a see-through weave, drawn IN FRONT of Wren so she looks under it
  const water = (x, y) => ((x + y) % 2 ? 8 : hash(x, y, 5) < 0.06 ? 9 : 0);
  gen(T.WATER, water);
  gen(T.WATER_TOP, (x, y) => (y < 3 ? 0 : y === 3 ? ((x >> 2) % 2 ? 9 : 0) : y === 4 ? ((x >> 2) % 2 ? 8 : 9) : water(x, y)));
  gen(T.WATER_TOP2, (x, y) => (y < 3 ? 0 : y === 3 ? ((x >> 2) % 2 ? 0 : 9) : y === 4 ? ((x >> 2) % 2 ? 9 : 8) : water(x, y)));
  gen(T.VINE, (x, y) => (x === 4 || x === 11 ? (y % 6 === 2 ? 6 : 5) : (y % 4 === 1 && x > 4 && x < 11) ? 6 : (y % 4 === 2 && x > 4 && x < 11) ? 2 : (x === 3 && y % 8 === 5) || (x === 12 && y % 8 === 1) ? 6 : 0));
  gen(T.SOFT, (x, y) => (x === 0 || y === 0 || x === 15 || y === 15 ? 1 : (x + y * 3) % 5 === 0 ? 2 : hash(x, y, 7) < 0.3 ? 7 : 4));
  gen(T.CRACK, (x, y) => (y === 0 ? 7 : Math.abs(x - 8) === Math.floor(y / 2) || (y > 8 && x === 8) || (x - 3 === 15 - y && y > 9) ? 1 : stone(x, y, 2)));
  gen(T.DOOR, (x, y) => (x < 2 || x > 13 ? 1 : (x === 7 || x === 8) && y > 5 && y < 11 ? 1 : (Math.abs(x - 7.5) < 2 && Math.abs(y - 6) < 2) ? 1 : y % 8 === 0 ? 2 : 15));
  gen(T.GATE, (x, y) => (y === 0 || y === 15 || y === 7 ? 2 : x % 4 === 1 ? 7 : x % 4 === 2 ? 2 : 0));

  flagBlock(cart, T.TOP, 2, 2, [0]); flagBlock(cart, T.GROUND, 2, 2, [0]); flagBlock(cart, T.GROUND2, 2, 2, [0]);
  flagBlock(cart, T.SLICK, 2, 2, [0, 5]);
  flagBlock(cart, T.ONEWAY, 2, 1, [1]);                       // only the top half of the block is a plank
  flagBlock(cart, T.SPIKE + 32, 2, 1, [4]); flagBlock(cart, T.SPIKE_DN, 2, 1, [4]);   // only the pointed half hurts
  flagBlock(cart, T.WATER_TOP, 2, 2, [3]); flagBlock(cart, T.WATER_TOP2, 2, 2, [3]); flagBlock(cart, T.WATER, 2, 2, [3]);
  flagBlock(cart, T.VINE, 2, 2, [2]);
  flagBlock(cart, T.SOFT, 2, 2, [0, 6]); flagBlock(cart, T.CRACK, 2, 2, [0, 7]);
  flagBlock(cart, T.DOOR, 2, 2, [0, 5]); flagBlock(cart, T.GATE, 2, 2, [0, 5]);

  // decorations, drawn on the back layer
  gen(T.TUFT, (x, y) => (y > 9 && hash(x, 0, 11) * 7 > 15 - y ? (hash(x, y, 12) < 0.4 ? 6 : 5) : 0));
  gen(T.STALAC, (x, y) => { const len = 4 + Math.floor(hash(x >> 2, 0, 13) * 10); const i = x % 4; return y < len - (i === 0 || i === 3 ? 3 : 0) ? (i === 1 ? 3 : 2) : 0; });
  board(16, 16).ell(7.5, 8, 6, 3.5, 6).rect(2, 9, 12, 4, 0).rect(6, 9, 4, 7, 7).px(5, 6, 7).px(10, 7, 7).outline(1).put(cart, T.SHROOM, 1);
  gen(T.CHAIN, (x, y) => (x > 5 && x < 10 ? ((y % 6 < 4) === (x === 6 || x === 9) ? 0 : (y % 6 < 4 ? 7 : 2)) : 0));
  board(16, 16).fn((x, y) => (y > 3 && Math.abs(x - 5) + (15 - y) * 0.4 < 3 ? (x < 5 ? 15 : 7) : y > 8 && Math.abs(x - 11) + (15 - y) * 0.5 < 2.5 ? 15 : 0)).outline(1).put(cart, T.CRYSTAL, 1);
}

// ---- things you touch (palette 6) ----
function things(cart) {
  const stoneBase = (lit) => board(16, 16).rect(3, 11, 10, 5, 10).rect(4, 12, 8, 1, 11).rect(5, 8, 6, 3, 9)
    .ell(7.5, 5, 3, 4.2, lit ? 12 : 9).px(7, 3, lit ? 8 : 10).px(6, 4, lit ? 8 : 10).outline(1);
  stoneBase(false).put(cart, T.SAVE, 6);
  stoneBase(true).put(cart, T.SAVE_LIT, 6);
  const lever = (on) => { const b = board(16, 16).rect(3, 12, 10, 4, 10).rect(4, 13, 8, 1, 11); for (let i = 0; i < 8; i++) b.px(on ? 8 + (i >> 1) : 7 - (i >> 1), 11 - i, 15); return b.ell(on ? 12 : 3, 3, 1.6, 1.6, on ? 14 : 6).outline(1); };
  lever(false).put(cart, T.LEVER, 6);
  lever(true).put(cart, T.LEVER_ON, 6);
  const heart = (c, hi) => board(16, 16).ell(5, 6, 3.4, 3.4, c).ell(10, 6, 3.4, 3.4, c).fn((x, y, v) => (y > 6 && y < 14 && Math.abs(x - 7.5) < 13.5 - y ? c : v)).px(4, 5, hi).px(5, 4, hi).outline(1);
  heart(6, 7).put(cart, T.HEART, 6);
  board(16, 16).ell(7.5, 9, 4, 5, 3).ell(7.5, 10, 2.2, 3.2, 4).fn((x, y, v) => (y < 7 && Math.abs(x - 7.5) < (y - 1) * 0.5 ? 3 : v)).rect(7, 11, 2, 2, 8).outline(1).put(cart, T.TEMPER, 6);
  board(16, 16).ell(5, 5, 3.5, 3.5, 3).ell(5, 5, 1.2, 1.2, 0).rect(7, 4, 7, 2, 3).rect(11, 6, 1, 3, 3).rect(13, 6, 1, 2, 3).px(4, 2, 4).px(8, 4, 4).outline(1).put(cart, T.KEY, 6);
  board(16, 16).ell(7.5, 7.5, 5.5, 5.5, 13).ell(7.5, 7.5, 4, 4, 12).ell(6, 6, 1.6, 1.6, 8).outline(1).put(cart, T.CHARM, 6);
  board(32, 8).fn((x, y) => (y === 0 ? 4 : y < 4 ? (x % 8 === 7 ? 2 : 15) : y === 4 ? 2 : (y < 7 && (x % 16 === 4 || x % 16 === 11)) ? 2 : 0)).outline(1).put(cart, T.RAFT, 6);
  const spring = (k) => board(16, 16).rect(2, 13, 12, 3, 10).rect(3, 14, 10, 1, 11).fn((x, y, v) => { const d = Math.abs(x - 7.5); return y < 13 && y > 2 && d < 1.5 + ((y + k) % 4 < 2 ? 0.6 : 0) ? (d < 0.8 ? 8 : 12) : y < 13 && y > 8 && d < 5 && (x + y + k) % 3 === 0 ? 12 : v; }).outline(1);
  spring(0).put(cart, T.SPRING, 6);
  spring(2).put(cart, T.SPRING2, 6);
  // HUD pieces are single 8x8 tiles
  const small = (c, hi) => board(8, 8).fn((x, y) => (y < 2 ? (x === 1 || x === 2 || x === 4 || x === 5) && y === 1 ? c : 0 : y < 4 ? (x < 7 ? c : 0) : Math.abs(x - 3) <= 6 - y ? c : 0)).px(1, 2, hi).outline(1);
  small(6, 7).put(cart, T.HUD_HEART, 6);
  small(9, 10).put(cart, T.HUD_EMPTY, 6);
  board(8, 8).ell(2.5, 3.5, 2, 2, 3).px(2, 3, 0).px(3, 3, 0).rect(4, 3, 4, 1, 3).px(6, 4, 3).px(7, 4, 3).outline(1).put(cart, T.HUD_KEY, 6);
  board(8, 8).ell(3.5, 3.5, 2.6, 2.6, 6).ell(3, 3, 1, 1, 8).outline(1).put(cart, T.SHOT, 6);
  board(8, 8).ell(3.5, 3.5, 2, 2, 7).ell(3.5, 3.5, 1, 1, 8).outline(1).put(cart, T.SHOT2, 6);
  // the ladle's swing: two crescents, drawn in Wren's palette (slot 8 white, a copper light)
  const arc = (r0, r1) => board(16, 16).fn((x, y) => { const d = Math.hypot(x - 2, y - 7.5); return d > r0 && d < r1 && x > 5 ? (d > r1 - 1.5 ? 10 : 8) : 0; });
  arc(8, 13).put(cart, T.SLASH, 2);
  arc(10.5, 13).put(cart, T.SLASH2, 2);
}

// ---- backdrops: two far pictures and a near one, each 128 pixels wide and seamless ----
function noise(x, y, period, s) {                              // smooth lumps that repeat every `period` cells
  const fx = Math.floor(x), fy = Math.floor(y), u = x - fx, v = y - fy;
  const at = (i, j) => hash(((i % period) + period) % period, ((j % period) + period) % period, s);
  const sm = (k) => k * k * (3 - 2 * k);
  const a = at(fx, fy), b = at(fx + 1, fy), c = at(fx, fy + 1), d = at(fx + 1, fy + 1);
  return a + (b - a) * sm(u) + (c - a) * sm(v) + (a - b - c + d) * sm(u) * sm(v);
}

function backdrops(cart) {
  // far A: lumpy cave rock; far B: old pipes and columns
  board(128, 64).fn((x, y) => { const n = noise(x / 16, y / 16, 4, 21) * 0.7 + noise(x / 8, y / 8, 8, 22) * 0.3; return n > 0.62 ? 12 : n > 0.45 ? 11 : n > 0.3 ? 10 : 0; }).put(cart, T.FAR_A, 1);
  board(128, 64).fn((x, y) => { const col = x % 32, ring = y % 32; return col < 10 ? (ring < 3 ? 12 : col === 0 || col === 9 ? 10 : col < 3 ? 12 : 11) : (y % 64 > 40 && y % 64 < 45) ? (y % 64 === 41 ? 12 : 10) : 0; }).put(cart, T.FAR_B, 1);
  // near: teeth of rock hanging from the top (first 32 rows) and standing on the bottom (last 32)
  const tooth = (x, s) => 6 + noise(x / 12, s, 10, 31 + s) * 22 + ((x % 16) < 8 ? (x % 16) : 15 - (x % 16));
  const near = board(128, 64).fn((x, y) => (y < 32 ? (y < tooth(x, 0) ? (y > tooth(x, 0) - 2 ? 14 : 13) : 0) : (63 - y < tooth(x, 1) ? (63 - y > tooth(x, 1) - 2 ? 14 : 13) : 0)));
  art(cart, T.NEAR, 1, near.rows().slice(0, 32));
  art(cart, T.NEAR + 16, 1, near.rows().slice(32));
}

export function addArt(cart) {
  colours(cart);
  terrain(cart);
  things(cart);
  backdrops(cart);
  anim(cart, 'water', 2, 2, [T.WATER_TOP, T.WATER_TOP2], 24);
  anim(cart, 'spring', 2, 2, [T.SPRING, T.SPRING2], 10);
}
