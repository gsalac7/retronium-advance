// =====================================================================
//  skirmish-art.js: the colours and pictures of "Reedmarch"
// ---------------------------------------------------------------------
//  Everything here is DRAWN BY CODE on a little scratch canvas, then
//  copied onto the tile sheet. Twelve unit classes with two frames each
//  would be a lot of typing as rows of characters, and drawing them from
//  the same body with different hats and weapons keeps them in one
//  style. The small icons at the end are typed out the usual way.
//
//  Which tile is what (T in state.js has the same numbers):
//
//    64-91    ground, 16x16 each: tile 64 + 2 x the terrain's "tile"
//             (grass, road, forest, hill, reeds, water, -, bridge, wall,
//             mill, gate, jetty, and two grass-with-flowers)   palette 1
//    128-143  16x16 overlays: walk (blue), strike (red), mend (green),
//             fog, cursor (2 frames), flag, ring                palette 0
//    192-204  8x8 icons: blade axe pike bow lamp staff oar, star, crown,
//             up, down, heart, pointer                          palette 0
//    256-...  units, 16x16, two frames each: class n is at
//             256 + (n % 8) x 4 + (n / 8 rounded down) x 64     palette 2
//
//  Palettes: 0 words, icons and overlays; 1 the ground; 2 your militia
//  (blue cloth); 3 the Tollmen (red cloth); 4 a unit that has acted
//  (grey); 5 all white (the hit flash). Units use the slots the same way
//  in palettes 2-5, so one set of pictures serves both armies:
//    1 outline  2 skin  3 cloth dark  4 cloth  5 cloth light  6 metal dark
//    7 metal light  8 wood and leather  9 hair  a white  b mount dark
//    c mount  d gold  e feather grey
// =====================================================================

import { palette, art } from './util.js';

export const PALETTES = {
  //   0 clear    1 ink      2 cream    3 grey     4 red      5 orange   6 yellow   7 green
  0: ['#000000', '#1a1420', '#fff1d8', '#9a94a4', '#d9534a', '#ee8f4a', '#ffd35c', '#74c26a',
    // 8 teal     9 sky      a blue     b purple   c pink     d brown    e tan      f dark grey
    '#2e8f8a', '#7cc4ee', '#33558f', '#6a4a8a', '#f0a0a8', '#7a5234', '#d8b488', '#4c4658'],
  // the ground: 1 outline, 2-4 grass, 5-7 leaves, 8-9 earth, a-c water, d-e stone, f roof
  1: ['#000000', '#1c2a1c', '#6aa84c', '#8cc45c', '#4e8a3e', '#245a30', '#34783a', '#56a044',
    '#a8804c', '#cfa66c', '#2c5c98', '#4a8cc8', '#6aaadc', '#5c5a66', '#8e8c98', '#b8503c'],
  2: ['#000000', '#16121e', '#f4c8a0', '#22407e', '#3868b8', '#6c9ce4', '#6e7480', '#c4cad4',
    '#7a5030', '#5a3820', '#ffffff', '#5a3c28', '#8c6440', '#f2c84c', '#a8b0bc'],
  3: ['#000000', '#16121e', '#f4c8a0', '#7a1e24', '#b8343a', '#e4686a', '#6e7480', '#c4cad4',
    '#7a5030', '#2a2026', '#ffffff', '#3a3034', '#5e5056', '#f2c84c', '#a8b0bc'],
  4: ['#000000', '#16121e', '#b8b0a8', '#44444e', '#62626e', '#84848e', '#5a5a64', '#9a9aa4',
    '#5a5450', '#3a3636', '#d8d8d8', '#44403e', '#66625e', '#a8a290', '#8c8c94'],
  5: ['#000000', ...new Array(15).fill('#ffffff')],
};

// ---- a scratch canvas ------------------------------------------------

function canvas(w, h) {
  const p = new Uint8Array(w * h);
  const cv = {
    w, h, p,
    px(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < w && y < h) p[y * w + x] = c; return cv; },
    box(x, y, bw, bh, c) { for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) cv.px(x + i, y + j, c); return cv; },
    ell(cx, cy, rx, ry, c) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) p[y * w + x] = c;
      }
      return cv;
    },
    line(x0, y0, x1, y1, c) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) cv.px(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c);
      return cv;
    },
    // scatter n pixels of colour c, always in the same places (a tiny seeded generator)
    speckle(n, c, seed, only) {
      let s = seed;
      for (let i = 0; i < n; i++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        const x = s % w, y = (s >> 8) % h;
        if (only === undefined || p[y * w + x] === only) p[y * w + x] = c;
      }
      return cv;
    },
    // every empty pixel that touches a filled one becomes the outline colour
    outline(c = 1) {
      const src = p.slice();
      const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? src[y * w + x] : 0);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!src[y * w + x] && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) p[y * w + x] = c;
      }
      return cv;
    },
  };
  return cv;
}

function put(cart, n, pal, cv) {
  const rows = [];
  for (let y = 0; y < cv.h; y++) rows.push([...cv.p.subarray(y * cv.w, (y + 1) * cv.w)].map((v) => (v ? v.toString(16) : '.')).join(''));
  art(cart, n, pal, rows);
}

// ---- the ground --------------------------------------------------------

const grass = (seed) => canvas(16, 16).box(0, 0, 16, 16, 2).speckle(14, 3, seed).speckle(8, 4, seed + 5);

function tree(cv, x, y) {
  cv.box(x - 1, y + 3, 2, 3, 8).ell(x, y, 4, 4, 5).ell(x - 0.5, y - 0.7, 3, 3, 6).ell(x - 1.2, y - 1.5, 1.4, 1.2, 7);
}

function ground(cart) {
  const land = (n, cv) => put(cart, 64 + n * 2, 1, cv);
  land(0, grass(7));
  // road: packed earth with a ragged grass edge top and bottom
  land(1, canvas(16, 16).box(0, 0, 16, 16, 8).speckle(26, 9, 3).speckle(6, 4, 9));
  { const cv = grass(21); tree(cv, 5, 5); tree(cv, 11, 9); tree(cv, 4, 11); land(2, cv); }
  // hill: two rounded humps with a lit side
  land(3, grass(33).ell(8, 13, 8, 7, 4).ell(7.5, 12.5, 6.5, 5.5, 2).ell(6, 10.5, 3, 2, 3).ell(12, 14, 4.5, 4, 4).ell(11.5, 13.6, 3.2, 2.8, 3));
  { // reeds: wet ground and tall stalks with dark heads
    const cv = canvas(16, 16).box(0, 0, 16, 16, 4).speckle(20, 2, 4).speckle(10, 11, 8);
    for (const [x, top] of [[2, 4], [5, 2], [8, 5], [11, 3], [14, 6], [3, 10], [9, 9], [13, 11]]) cv.line(x, top + 6, x, top + 1, 7).box(x, top - 1, 1, 2, 8);
    land(4, cv);
  }
  { // water: three short wave marks (two colours that the game swaps to make it shimmer)
    const cv = canvas(16, 16).box(0, 0, 16, 16, 10);
    for (const [x, y] of [[2, 3], [10, 6], [5, 11]]) cv.box(x, y, 4, 1, 11).box(x + 1, y - 1, 2, 1, 12);
    cv.box(12, 13, 3, 1, 12);
    land(5, cv);
  }
  { // bridge: planks across, a rail top and bottom
    const cv = canvas(16, 16).box(0, 0, 16, 16, 9);
    for (let x = 3; x < 16; x += 4) cv.box(x, 2, 1, 12, 8);
    land(7, cv.box(0, 0, 16, 2, 8).box(0, 14, 16, 2, 8).box(0, 2, 16, 1, 1).box(0, 13, 16, 1, 1));
  }
  { // wall: three courses of stone blocks
    const cv = canvas(16, 16).box(0, 0, 16, 16, 14);
    for (let y = 0; y < 16; y += 5) { cv.box(0, y + 4, 16, 1, 13); for (let x = (y % 2) * 4 + 3; x < 16; x += 8) cv.box(x, y, 1, 4, 13); }
    land(8, cv.box(0, 0, 16, 1, 3 + 12).speckle(8, 13, 2, 14));
  }
  // mill: a little house with a red roof and a wheel
  land(9, grass(44).box(3, 7, 9, 7, 9).box(2, 4, 11, 3, 15).box(4, 2, 7, 2, 15).box(6, 10, 3, 4, 8).box(4, 8, 2, 2, 12)
    .ell(13, 11, 2.6, 2.6, 8).ell(13, 11, 1.2, 1.2, 9).outline(1));
  // gate: a stone arch with a dark doorway
  land(10, canvas(16, 16).box(0, 0, 16, 16, 14).box(0, 0, 16, 2, 13).box(0, 2, 16, 1, 1).box(4, 6, 8, 10, 1).ell(8, 7, 4, 3.5, 1)
    .box(5, 7, 6, 9, 8).box(7, 7, 1, 9, 1).box(1, 4, 2, 2, 13).box(13, 4, 2, 2, 13));
  { // jetty: planks over water
    const cv = canvas(16, 16).box(0, 0, 16, 16, 10).box(0, 3, 16, 10, 9);
    for (let x = 2; x < 16; x += 4) cv.box(x, 3, 1, 10, 8);
    land(11, cv.box(0, 2, 16, 1, 1).box(0, 13, 16, 1, 1).box(1, 13, 2, 3, 8).box(12, 13, 2, 3, 8));
  }
  // grass with flowers, twice
  land(12, grass(51).px(4, 5, 15).px(11, 9, 12).px(7, 12, 15).px(4, 4, 3).px(11, 8, 3));
  land(13, grass(63).px(10, 4, 12).px(5, 10, 9).px(12, 12, 15).px(10, 3, 3));
}

// ---- the units ---------------------------------------------------------

// The body every class starts from. dy is 0 or 1: the second frame sinks a
// pixel, which is the whole of the "breathing" animation.
function body(dy, o = {}) {
  const cv = canvas(16, 16), wide = o.wide ? 1 : 0, top = 6 + dy;
  cv.box(6, 12, 2, 3, 8).box(9, 12, 2, 3, 8);                                    // legs (they do not sink)
  cv.box(6 - wide, top, 5 + wide * 2, 6 - dy, o.cloth || 4).box(6 - wide, top, 1, 6 - dy, 5).box(10 + wide, top, 1, 6 - dy, 3);
  cv.box(4 - wide, top + 1, 2, 4, o.cloth || 4).box(11 + wide, top + 1, 2, 4, 3);                  // arms
  cv.ell(8.5, 3.6 + dy, 2.6, 2.6, 2).box(6, 1 + dy, 5, 2, o.hair || 9).px(10, 4 + dy, 1).px(7, 4 + dy, 1);    // head, hair, eyes
  return cv;
}

const UNITS = [
  // warden: a cape, a gold circlet and a raised sword
  (d) => body(d).box(4, 7 + d, 1, 7 - d, 3).box(12, 7 + d, 1, 7 - d, 3).box(6, 1 + d, 5, 1, 13).line(14, 1 + d, 14, 8 + d, 7).box(13, 9 + d, 3, 1, 13).px(14, 10 + d, 8),
  // pikeman: a helmet and a tall pike
  (d) => body(d).box(6, d, 5, 2, 6).box(6, d, 3, 1, 7).line(14, d, 14, 14, 8).box(14, d, 1, 3, 7),
  // woodcutter: a headband and an axe
  (d) => body(d).box(6, 2 + d, 5, 1, 4).line(13, 3 + d, 13, 12, 8).box(14, 2 + d, 2, 4, 7).px(14, 6 + d, 6).px(12, 3 + d, 6),
  // swordhand: a bandana and a slanting sword
  (d) => body(d, { hair: 4 }).line(12, 10 + d, 15, 4 + d, 7).px(12, 11 + d, 13).px(11, 10 + d, 13).box(2, 8 + d, 2, 4, 6).px(2, 9 + d, 7),
  // archer: a hood and a bow with its string
  (d) => body(d, { hair: 3 }).box(5, 2 + d, 1, 3, 3).box(11, 2 + d, 1, 3, 3).line(13, 3 + d, 15, 6 + d, 8).line(15, 6 + d, 15, 9 + d, 8).line(15, 9 + d, 13, 12, 8).line(13, 4 + d, 13, 11, 10),
  // rider: half a body on a horse
  (d) => {
    const cv = canvas(16, 16).box(3, 12, 2, 4, 11).box(11, 12, 2, 4, 11).ell(8, 11, 6, 3, 12).ell(13.5, 8, 2, 2.2, 12).px(14, 7, 1).box(12, 5, 1, 2, 11).box(1, 10, 2, 4, 11);
    return cv.box(6, 5 + d, 4, 5, 4).box(6, 5 + d, 1, 5, 5).ell(8, 3 + d, 2.2, 2.2, 2).box(6, 1 + d, 4, 1, 9).px(9, 3 + d, 1).line(11, 1 + d, 11, 7 + d, 7).px(11, 8 + d, 13);
  },
  // knight: wide, all metal, a slit visor, a shield and a pike
  (d) => body(d, { wide: true, cloth: 6 }).box(6, 7 + d, 4, 4 - d, 7).box(5, d, 7, 6, 6).box(6, d, 3, 2, 7).box(6, 3 + d, 5, 1, 1)
    .ell(3.5, 10 + d, 2.6, 3.2, 4).px(3, 9 + d, 13).line(15, d, 15, 14, 8).box(15, d, 1, 3, 7),
  // herbalist: a pale robe to the ground and a staff with a green top
  (d) => body(d, { cloth: 10 }).box(5, 11, 7, 4, 10).box(5, 14, 7, 1, 14).box(6, 6 + d, 5, 1, 4).line(14, 3 + d, 14, 14, 8).ell(14.5, 2.5 + d, 1.5, 1.5, 5).box(6, 1 + d, 5, 2, 10),
  // lampwright: a pointed hat and a lamp on a pole
  (d) => body(d, { cloth: 3 }).box(5, 2 + d, 7, 1, 4).box(6, 1 + d, 5, 1, 4).box(7, d, 3, 1, 4).px(8, d - 1, 4).line(14, 5 + d, 14, 14, 8).box(13, 2 + d, 3, 3, 13).px(14, 3 + d, 10),
  // heron rider: a big grey bird, wings up on one frame and down on the other
  (d) => {
    const cv = canvas(16, 16).ell(7, 11, 5, 2.6, 14).ell(6.5, 10.6, 3.5, 1.6, 10).line(11, 10, 13, 5, 10).ell(13.5, 4.5, 1.4, 1.3, 10).line(15, 5, 16, 5, 13).px(13, 4, 1);
    cv.line(6, 13, 5, 15, 13).line(8, 13, 9, 15, 13);
    if (d) cv.line(2, 12, 0, 14, 14).line(3, 12, 1, 14, 10).line(11, 12, 13, 14, 14);
    else cv.line(3, 9, 0, 6, 14).line(4, 9, 1, 6, 10).line(4, 10, 2, 8, 10);
    return cv.box(5, 5 + d, 4, 4, 4).box(5, 5 + d, 1, 4, 5).ell(7, 3 + d, 2, 2, 2).box(5, 1 + d, 4, 1, 9).px(8, 3 + d, 1);
  },
  // ferryman: a wide straw hat and an oar
  (d) => body(d, { cloth: 8 }).box(3, 2 + d, 11, 1, 13).box(6, d, 5, 2, 13).box(6, 6 + d, 5, 1, 13).line(14, 2 + d, 14, 14, 8).box(13, 1 + d, 3, 4, 8).box(14, 1 + d, 1, 4, 9),
  // baron: wide, a crown, a fur collar and a great axe
  (d) => body(d, { wide: true }).box(5, 6 + d, 7, 2, 10).box(6, d, 5, 1, 13).px(6, d - 1, 13).px(8, d - 1, 13).px(10, d - 1, 13)
    .box(3, 8 + d, 1, 7 - d, 3).box(13, 8 + d, 1, 7 - d, 3).line(15, 2 + d, 15, 14, 8).box(13, 1 + d, 3, 5, 7).box(14, 2 + d, 1, 3, 6),
];

function units(cart) {
  UNITS.forEach((draw, n) => {
    const at = 256 + (n % 8) * 4 + Math.floor(n / 8) * 64;
    put(cart, at, 2, draw(0).outline(1));
    put(cart, at + 2, 2, draw(1).outline(1));
  });
}

// ---- overlays and icons ------------------------------------------------

function overlays(cart) {
  // a checkerboard of one colour inside a solid edge: the ground shows through
  const dither = (c, step, edge) => {
    const cv = canvas(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + y) % step === 0) cv.px(x, y, c);
    if (edge) cv.box(0, 0, 16, 1, edge).box(0, 15, 16, 1, edge).box(0, 0, 1, 16, edge).box(15, 0, 1, 16, edge);
    return cv;
  };
  put(cart, 128, 0, dither(9, 2, 10));     // walk: sky blue
  put(cart, 130, 0, dither(4, 2, 4));      // strike: red
  put(cart, 132, 0, dither(7, 2, 7));      // mend: green
  put(cart, 134, 0, dither(1, 2, 0));      // fog: half of the pixels go dark
  // the cursor: four corner brackets, closer together on the second frame
  for (const [n, k] of [[136, 0], [138, 1]]) {
    const cv = canvas(16, 16);
    for (const [x, y, sx, sy] of [[k, k, 1, 1], [15 - k, k, -1, 1], [k, 15 - k, 1, -1], [15 - k, 15 - k, -1, -1]]) {
      cv.box(Math.min(x, x + sx * 4), y, 5, 1, 6).box(x, Math.min(y, y + sy * 4), 1, 5, 6);
    }
    put(cart, n, 0, cv.outline(1));
  }
  // the flag that marks the square to hold, reach or seize
  put(cart, 140, 0, canvas(16, 16).box(4, 2, 1, 13, 2).box(5, 2, 7, 5, 6).box(5, 4, 7, 1, 5).px(11, 3, 0).px(11, 5, 0).box(2, 14, 5, 1, 2).outline(1));
  art(cart, 192, 0, ['......12', '.....123', '....123.', '.1.123..', '.1123...', '..11....', '.1.11...', '1.......']);   // blade
  art(cart, 193, 0, ['..1111..', '.133331.', '.13333d1', '.1331d1.', '..11d1..', '...d1...', '..d1....', '.d1.....']);    // axe
  art(cart, 194, 0, ['......11', '.....131', '....131.', '...d11..', '..d1....', '.d1.....', 'd1......', '1.......']);    // pike
  art(cart, 195, 0, ['.1dd1...', '..12d1..', '...12d1.', '....1d1.', '....1d1.', '...12d1.', '..12d1..', '.1dd1...']);    // bow
  art(cart, 196, 0, ['...11...', '..1651..', '.165561.', '.156651.', '..1551..', '...d1...', '...d1...', '...d1...']);    // lamp
  art(cart, 197, 0, ['..1771..', '.17..71.', '.17..71.', '..1771..', '...d1...', '...d1...', '...d1...', '...d1...']);    // staff
  art(cart, 198, 0, ['..1dd1..', '..1dd1..', '..1dd1..', '...d1...', '...d1...', '...d1...', '...d1...', '...d1...']);    // oar
  art(cart, 199, 0, ['...1....', '..161...', '1116111.', '166666 1'.replace(' ', '.'), '.16661..', '.16161..', '161.161.', '11...11.']);   // star
  art(cart, 200, 0, ['........', '1.1.1...', '16161...', '16661...', '16661...', '11111...', '........', '........']);    // crown
  art(cart, 201, 0, ['...1....', '..171...', '.17771..', '1777771.', '.11711..', '..171...', '..111...', '........']);    // up
  art(cart, 202, 0, ['..111...', '..141...', '.11411..', '1444441.', '.14441..', '..141...', '...1....', '........']);    // down
  art(cart, 203, 0, ['.11.11..', '1441441.', '1444441.', '1444441.', '.14441..', '..141...', '...1....', '........']);    // heart
  art(cart, 204, 0, ['11......', '121.....', '1221....', '12221...', '122221..', '12211...', '1.121...', '...11...']);    // pointer
}

/** Put every colour and picture of the game into the project. */
export function addArt(cart) {
  for (const [p, hexes] of Object.entries(PALETTES)) palette(cart, Number(p), hexes);
  ground(cart);
  units(cart);
  overlays(cart);
}
