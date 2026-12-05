// =====================================================================
//  ricochet-art.js: the colours and pictures of "Winterspark"
// ---------------------------------------------------------------------
//  Which tile is what (the ART tab shows the same sheet, 32 tiles wide):
//
//    tile      what                                         palette
//    1-3       night garden: plain, and two with a snowflake   1
//    4, 5      hedge wall: body, and the edge facing the bed   1
//    6         a bare shrub (far away, darker)                 1
//    9, 10     the ember (the ball), two flickers              3
//    11        an icicle (what bosses drop)                    2
//    12        a spark bolt (the "sparks" power-up)            3
//    32-34     the warming pan (paddle): cap, middle, cap      3
//    64-94     the bricks, 16x8 each (two tiles): see BRICK    2, 3, 4, 5
//    96-108    the seven power-up capsules, 16x8 each          0
//    128, 132  the Rime Owl, 32x24: calm, about to strike      6
//    136, 140  Old Hoarfrost, 32x24: calm, about to strike     6
//
//  Palettes: 0 words and capsules, 1 the garden (repainted per zone
//  from 8-11), 2 ice, 3 warm things, 4 stone and gold, 5 plants,
//  6 bosses, 7 all white (a thing drawn with it "flashes").
//
//  Small pictures are typed as rows of characters. The bricks share one
//  frame (see brick()) with a different overlay each, and the two
//  bosses are built from ovals by a few lines of code, which is easier
//  to get right than typing 24 rows of 32 characters.
// =====================================================================

import { palette, art, anim, firstMap, setCell } from './util.js';

// art() with a safety net: a row that is too short or long is a typo, so say so.
function draw(cart, n, pal, width, rows) {
  rows.forEach((r, i) => { if (r.length !== width) throw new Error(`ricochet: art for tile ${n}, row ${i} is ${r.length} wide, not ${width}`); });
  art(cart, n, pal, rows);
}

function colours(cart) {
  // 1: the garden. Slots: 1 night, 2 far shapes, 3 snowflake, 4-6 hedge dark to light, 7 frost.
  const zones = [
    ['#000000', '#141a33', '#1c2547', '#3a4a7a', '#23304f', '#34507a', '#5c86b0', '#cfe6f5'],   // 8  the gate: deep night
    ['#000000', '#24162e', '#321f40', '#5c3d6e', '#3a2545', '#5b3b63', '#9a6a92', '#f1d6e6'],   // 9  the orchard: plum dusk
    ['#000000', '#0f2428', '#16343a', '#2c5c63', '#1d3d40', '#2f6660', '#5fa391', '#d6f5ea'],   // 10 the pond: teal
    ['#000000', '#2a1c1c', '#3a2726', '#6e4a3c', '#4a302a', '#7a5236', '#c08a4c', '#fbe9c4'],   // 11 the glasshouse: first light
  ];
  palette(cart, 1, zones[0]);
  zones.forEach((z, i) => palette(cart, 8 + i, z));
  // 2: ice.     1 outline  2 white    3 pale     4 light    5 mid      6 deep     7 deeper   8 darkest  9-b floe teal
  palette(cart, 2, ['#000000', '#1b2a4a', '#ffffff', '#d9f1fb', '#a9dcf2', '#74b8e0', '#4a8cc7', '#3566a3', '#24457a', '#9fe3d6', '#5fb9ab', '#34807e']);
  // 3: warm.    1 dark     2 cream    3 yellow   4 orange   5 red      6 dark red 7-9 copper light to dark   a goo
  palette(cart, 3, ['#000000', '#2a1612', '#fff3d6', '#ffd45c', '#f79a3a', '#e0532c', '#8f2a1e', '#f0b07a', '#c9763f', '#8a4a2a', '#9be06a']);
  // 4: stone.   1 dark     2 light    3 grey     4 dark grey 5-7 gold light to dark     8 moss     9 lock blue
  palette(cart, 4, ['#000000', '#1c1d2a', '#c9ced8', '#8e96a6', '#5b6274', '#ffe58a', '#f2b632', '#a86a1c', '#6fa35c', '#7fa6c9', '#557aa3']);
  // 5: plants.  1 dark     2 pale     3 light    4 green    5 deep     6 pink     7 frost    8 deep pink 9 yellow
  palette(cart, 5, ['#000000', '#173a2a', '#f4fbe8', '#a8e08a', '#5fba6a', '#2f8a55', '#f29bc0', '#dff3ff', '#c85a8a', '#ffe27a']);
  // 6: bosses.  1 ink      2 white    3 pale     4 feather  5 slate    6 eye      7 beak     8 shade    9 dark     a angry    b ice glow
  palette(cart, 6, ['#000000', '#101426', '#ffffff', '#dbe9f7', '#a9bfdc', '#7a8fb8', '#ffd84a', '#f08a3c', '#4a5a86', '#2e3a5e', '#ff5a4a', '#8fe0ff']);
  // 7: every slot white. Draw anything with { pal: 7 } and it flashes.
  palette(cart, 7, ['#000000', ...Array(15).fill('#ffffff')]);
}

// ---- small things ----

// A cheap, repeatable "random": the same x and y always give the same answer.
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663) ^ 0x5bd1e995) >>> 0;

function garden(cart) {
  draw(cart, 1, 1, 8, Array(8).fill('11111111'));
  draw(cart, 2, 1, 8, ['11111111', '11111111', '11111111', '11111111', '11111111', '11311111', '11111111', '11111111']);
  draw(cart, 3, 1, 8, ['11111111', '11111131', '11111333', '11111131', '11111111', '11111111', '11111111', '11111111']);
  // the hedge is leaves sprinkled by the hash, with frost on some of them
  const leaf = (edge) => Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
    const h = hash(x + (edge ? 8 : 0), y) % 16;
    if (edge && x === 7) return h < 6 ? '7' : '6';
    return h < 1 ? '7' : h < 7 ? '5' : '4';
  }).join(''));
  draw(cart, 4, 1, 8, leaf(false));
  draw(cart, 5, 1, 8, leaf(true));
  draw(cart, 6, 1, 8, ['11111111', '11121111', '12122121', '11222211', '12122121', '11222211', '11122111', '11122111']);

  draw(cart, 9, 3, 8, ['........', '..3443..', '.342243.', '.422224.', '.422224.', '.342243.', '..3443..', '........']);
  draw(cart, 10, 3, 8, ['........', '..4334..', '.432234.', '.322223.', '.322223.', '.432234.', '..4554..', '........']);
  draw(cart, 11, 2, 8, ['..3443..', '..3243..', '..3243..', '...34...', '...34...', '...34...', '...4....', '........']);
  draw(cart, 12, 3, 8, ['...32...', '...32...', '...43...', '...43...', '...54...', '........', '........', '........']);

  // The pan is 6 pixels tall. The middle tile repeats, so the pan can be any width.
  draw(cart, 32, 3, 8, ['..111111', '.1777777', '17788888', '18888888', '.1999999', '..111111', '........', '........']);
  draw(cart, 33, 3, 8, ['11111111', '77777777', '88433488', '88844888', '99999999', '11111111', '........', '........']);
  draw(cart, 34, 3, 8, ['111111..', '7777771.', '88888771', '88888881', '9999991.', '111111..', '........', '........']);
  anim(cart, 'ember', 1, 1, [9, 10], 5);
}

// ---- bricks ----

// Where each brick's picture starts. A brick is 2 tiles wide, so they step by 2.
export const BRICK = {
  ICE: 64, THICK: 66, THICK_CRACKED: 68, DEEP: 70, DEEP_CRACKED: 72, DEEP_BROKEN: 74, STONE: 76,
  POT: 78, POT_B: 80, FLOE: 82, VINE: 84, SPROUT: 86, SPROUT_B: 88, KEY: 90, LOCK: 92, POD: 94,
};

// Every brick is the same frame in different colours, with a pattern laid over it.
// In the overlay a dot means "leave the frame showing".
function brick(cart, n, pal, { top, face, bot, dark }, overlay = []) {
  const rows = [
    '.' + top.repeat(14) + '.',
    ...Array(5).fill(top + face.repeat(14) + bot),
    top + bot.repeat(15),
    '.' + dark.repeat(14) + '.',
  ].map((row, y) => [...row].map((ch, x) => {
    const o = overlay[y]?.[x];
    return o && o !== '.' ? o : ch;
  }).join(''));
  draw(cart, n, pal, 16, rows);
}

const GLEAM = ['................', '.22.............', '.2..............'];
const CRACK = ['................', '.22....1........', '.2....1.........', '......11........', '.......1..1.....', '........11......'];
const BROKEN = ['................', '.22....1....1...', '.2.1..1....1....', '..1...11..11....', '..11...1..1.1...', '....1...11...1..'];

function bricks(cart) {
  const thin = { top: '3', face: '4', bot: '5', dark: '7' };
  const thick = { top: '4', face: '5', bot: '6', dark: '8' };
  const deep = { top: '5', face: '6', bot: '7', dark: '1' };
  brick(cart, BRICK.ICE, 2, thin, GLEAM);
  brick(cart, BRICK.THICK, 2, thick, [...GLEAM, '................', '...........33...', '..........3333..']);
  brick(cart, BRICK.THICK_CRACKED, 2, thick, CRACK);
  brick(cart, BRICK.DEEP, 2, deep, ['................', '.33..........4..', '.3....4444...4..', '.....4....4.....', '......4444......', '................']);
  brick(cart, BRICK.DEEP_CRACKED, 2, deep, CRACK);
  brick(cart, BRICK.DEEP_BROKEN, 2, deep, BROKEN);
  brick(cart, BRICK.STONE, 4, { top: '2', face: '3', bot: '4', dark: '1' },
    ['................', '..2.......4.....', '......4.....2...', '.88.........4...', '.888....4.......', '..8..2......88..']);
  const pot = { top: '4', face: '5', bot: '6', dark: '1' };
  brick(cart, BRICK.POT, 3, pot, ['................', '.......33.......', '......3223......', '......3223......', '.....332233.....', '......3333......']);
  brick(cart, BRICK.POT_B, 3, pot, ['................', '........3.......', '.......323......', '......32223.....', '.....3322233....', '......3333......']);
  brick(cart, BRICK.FLOE, 2, { top: '3', face: '9', bot: 'a', dark: 'b' },
    ['................', '................', '...2........2...', '..22........22..', '...2........2...', '................']);
  brick(cart, BRICK.VINE, 5, { top: '3', face: '4', bot: '5', dark: '1' },
    ['................', '..7....5....6...', '.535..545..686..', '..5..5.5.5..6...', '....5..7..5.....', '..7.........7...']);
  // a vine growing back: first a few shoots, then half a brick
  draw(cart, BRICK.SPROUT, 5, 16, ['................', '................', '................', '................', '................', '....3......3....', '..3.4..3..34.3..', '..4.5.34..45.4..']);
  draw(cart, BRICK.SPROUT_B, 5, 16, ['................', '................', '................', '..3......3......', '..43..3..4..3...', '.3443.43.44.43..', '.4554454455.544.', '.5555555555555..']);
  brick(cart, BRICK.KEY, 4, { top: '5', face: '6', bot: '7', dark: '1' },
    ['................', '....111.........', '...1...1111111..', '...1...1...1.1..', '....111.........', '................']);
  brick(cart, BRICK.LOCK, 4, { top: '2', face: '9', bot: 'a', dark: '1' },
    ['................', '......5555......', '.....5....5.....', '....66666666....', '....66611666....', '....66666666....']);
  brick(cart, BRICK.POD, 5, { top: '6', face: '8', bot: '8', dark: '1' },
    ['................', '.......9........', '......929.......', '.....92229......', '......929.......', '.......9........']);
  anim(cart, 'firepot', 2, 1, [BRICK.POT, BRICK.POT_B], 10);
}

// ---- power-up capsules: one pill shape, seven colours, seven little signs ----

export const CAPSULE = 96;
const SIGNS = {
  // colour slot of palette 0, then a 6x6 sign (2 = cream, 1 = ink)
  wide: ['9', '......', '.2..2.', '222222', '222222', '.2..2.', '......'],
  multi: ['5', '..22..', '..22..', '......', '22..22', '22..22', '......'],
  sticky: ['7', '..2...', '..22..', '.2222.', '.2222.', '..22..', '......'],
  laser: ['4', '.2..2.', '.2..2.', '.2..2.', '......', '.2..2.', '......'],
  slow: ['b', '222222', '.2222.', '..22..', '..22..', '.2..2.', '222222'],
  pierce: ['6', '..11..', '.1111.', '111111', '..11..', '..11..', '..11..'],
  life: ['c', '.2..2.', '222222', '222222', '.2222.', '..22..', '......'],
};

function capsules(cart) {
  Object.values(SIGNS).forEach(([c, ...sign], i) => {
    const rows = ['..111111111111..', '.1' + c.repeat(12) + '1.', ...Array(4).fill('1' + c.repeat(14) + '1'), '.1' + 'f'.repeat(12) + '1.', '..111111111111..']
      .map((row, y) => [...row].map((ch, x) => {
        const s = sign[y - 1]?.[x - 5];
        if (x === 2 && y === 2) return '2';                 // a gleam, so it reads as glass
        return s && s !== '.' ? s : ch;
      }).join(''));
    draw(cart, CAPSULE + i * 2, 0, 16, rows);
  });
}

// ---- the two bosses, built from ovals ----

function canvas(w, h) {
  const g = Array.from({ length: h }, () => Array(w).fill('.'));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c; };
  return {
    set,
    oval(cx, cy, rx, ry, c) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) set(x, y, c);
    },
    both(fn) { fn((x) => x); fn((x) => w - 1 - x); },        // draw something, then its mirror image
    outline(c) {                                            // ink every empty pixel that touches a filled one
      const edge = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (g[y][x] !== '.') continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx] && g[y + dy][x + dx] !== '.')) edge.push([x, y]);
      }
      for (const [x, y] of edge) set(x, y, c);
    },
    rows: () => g.map((r) => r.join('')),
  };
}

function owl(angry) {
  const c = canvas(32, 24);
  c.both((m) => { for (let i = 0; i < 5; i++) for (let x = 0; x <= i; x++) c.set(m(5 + x), 1 + i, '5'); });   // ear tufts
  c.both((m) => c.oval(m(3.5), angry ? 10 : 14, 3, 6, '5'));                                                   // wings: up when angry
  c.oval(15.5, 12.5, 12, 10.2, '4');
  c.oval(15.5, 17, 7.5, 5.5, '3');
  for (const [x, y] of [[12, 16], [15, 18], [18, 16], [13, 20], [17, 20]]) { c.set(x, y, '4'); c.set(x + 1, y + 1, '4'); c.set(x + 2, y, '4'); }
  c.both((m) => {
    c.oval(m(10), 9, 4.3, 4.3, '2');
    c.oval(m(10), 9, 2.4, 2.4, angry ? 'a' : '6');
    c.oval(m(10), 9, 1, 1, '1');
    for (let i = 0; i < 6; i++) c.set(m(6 + i), 3 + (angry ? i >> 1 : 1), '8');                                // brows: a frown when angry
  });
  for (let i = 0; i < 3; i++) for (let x = -1 + i; x <= 2 - i; x++) c.set(15 + x, 12 + i, '7');               // beak
  c.both((m) => { c.set(m(12), 22, '7'); c.set(m(13), 22, '7'); c.set(m(11), 22, '7'); });                     // feet
  c.outline('1');
  return c.rows();
}

function hoarfrost(angry) {
  const c = canvas(32, 24);
  c.both((m) => { for (let i = 0; i < 4; i++) { c.set(m(7 + i), 3 - i, 'b'); c.set(m(8 + i), 3 - i, '2'); c.set(m(13), 3 - i, 'b'); c.set(m(14), 3 - i, '2'); } });   // a crown of ice
  c.oval(15.5, 11, 13, 6.5, '3');
  c.both((m) => { c.oval(m(6), 12, 5.5, 5, '3'); c.oval(m(11), 7.5, 5, 4, '2'); });
  c.oval(15.5, 13.5, 11, 4, '4');
  c.both((m) => {
    for (let i = 0; i < 4; i++) { c.set(m(9 + i), 9 + (angry ? i >> 1 : 0), '9'); c.set(m(9 + i), 10 + (angry ? i >> 1 : 0), angry ? 'a' : '9'); }   // eyes: slits
    for (const [x, len] of [[6, 4], [10, 6], [14, 5]]) for (let i = 0; i < len; i++) c.set(m(x), 17 + i, i < 2 ? '3' : 'b');                         // icicle teeth
  });
  for (let x = 12; x <= 19; x++) c.set(x, angry ? 14 : 13, '9');                                               // the mouth
  if (angry) for (let x = 13; x <= 18; x++) c.set(x, 15, '9');
  c.outline('1');
  return c.rows();
}

export const BOSS = { OWL: 128, HOAR: 136 };

function bosses(cart) {
  draw(cart, BOSS.OWL, 6, 32, owl(false));
  draw(cart, BOSS.OWL + 4, 6, 32, owl(true));
  draw(cart, BOSS.HOAR, 6, 32, hoarfrost(false));
  draw(cart, BOSS.HOAR + 4, 6, 32, hoarfrost(true));
}

// ---- the backdrop: one screen, 30 x 20 tiles ----

function backdrop(cart) {
  const m = firstMap(cart, 'garden', 30, 20);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) {
    const h = hash(x, y) % 29;
    let tile = h === 0 ? 3 : h < 4 ? 2 : 1;
    if (y >= 17 && h % 5 === 1) tile = 6;                   // shrubs along the bottom
    if (x < 2 || x > 27) tile = x === 1 || x === 28 ? 5 : 4;
    setCell(cart, m, 0, x, y, tile, { flipX: x === 28 });
  }
}

export function addArt(cart) {
  colours(cart);
  garden(cart);
  bricks(cart);
  capsules(cart);
  bosses(cart);
  backdrop(cart);
}
