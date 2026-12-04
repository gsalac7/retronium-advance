// =====================================================================
//  orbit-art.js: the colours, pixel art and star maps of "Orbit Garden"
// ---------------------------------------------------------------------
//  Everything here ends up in the ART and MAPS tabs of the project.
//
//  TILE NUMBERS (the sheet is 32 tiles wide; tile 0 stays empty)
//  ------------------------------------------------------------
//    1-3     far stars: dim, medium, bright (8x8 each, palette 1)
//    4-9     aurora curtain: top A/B, middle A/B, bottom A/B (palette 2)
//    10      near star, a little sparkle (palette 6)
//    11, 12  HUD petal: in bloom, wilted
//    13      arrow that points at dust bunnies off the screen
//    14      firefly (8x8)
//    32      gardener ship, facing right        (16x16 = 2x2 tiles)
//    34      water drop, flying to the right    (16x16)
//    36      dust bunny                         (16x16)
//    38      seed with a sprout                 (16x16)
//    40      petal, tip up, base at the bottom  (16x16)
//    42      moon                               (16x16)
//    96      the planet                         (64x64 = 8x8 tiles)
//    104     planet face: happy                 (32x16 = 4x2 tiles)
//    108     planet face: eyes shut (blink, asleep)
//    112     planet face: ouch
//
//  PALETTES (16 colours each; slot 0 is see-through in sprites)
//  ------------------------------------------------------------
//    0  text, shapes and sparks      5  dust bunnies
//    1  far stars (slots 1-3 cycle)  6  small things: drops, seeds, petals, moon
//    2  aurora (slots 1-8 cycle)     7  the same as 6 but with grey, wilted petals
//    3  the planet                   8  all cream: the "just got splashed" flash
//    4  the ship                     9  the planet blushing red when it is bumped
// =====================================================================

import { palette, art, firstMap, setCell } from './util.js';

export const TILES = {
  STAR: 1, AURORA: 4, SPARKLE: 10, PETAL_ON: 11, PETAL_OFF: 12, ARROW: 13, FLY: 14,
  SHIP: 32, DROP: 34, BUNNY: 36, SEED: 38, PETAL: 40, MOON: 42,
  PLANET: 96, FACE: 104, FACE_SHUT: 108, FACE_OUCH: 112,
};
export const PALS = { UI: 0, FAR: 1, AURORA: 2, PLANET: 3, SHIP: 4, BUNNY: 5, BITS: 6, WILT: 7, CREAM: 8, HURT: 9 };

// A tiny random-number maker that always gives the same numbers, so the
// star map is the same every time the project is built.
function dice(seed) {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
}

function palettes(cart) {
  palette(cart, PALS.UI, ['#0b0a1f', '#1b1838', '#fff4e0', '#a9a3c9', '#ef6f6c', '#f6a04d', '#ffd866', '#8fd67a',
    '#3f9b6e', '#a9e4fa', '#4f9fe6', '#8a6fd1', '#f6a6c8', '#c9b8f0', '#ffe9c9', '#5d5785']);
  palette(cart, PALS.FAR, [null, '#34335c', '#7676ad', '#e8e6ff']);
  // a ring of colours: teal swells to green, sinks, then swells to violet. Cycling it makes the aurora flow.
  palette(cart, PALS.AURORA, [null, '#121a3a', '#17304a', '#1f5560', '#297a6b', '#1f5560', '#1c2a58', '#342f7a', '#1b1c48']);
  palette(cart, PALS.PLANET, [null, '#173a4a', '#2b7fa8', '#45a9cf', '#7fd4f2', '#2f8a5a', '#57b96a', '#a5e07a', '#f6a6c8', '#ffd866', '#fff4e0']);
  palette(cart, PALS.HURT, [null, '#4a1730', '#a83a5a', '#cf5a6f', '#f29a9a', '#a8503a', '#cf7a55', '#f2b08a', '#fff4e0', '#fff4e0', '#ffffff']);
  palette(cart, PALS.SHIP, [null, '#2a2350', '#b84a5a', '#ef6f6c', '#fff4e0', '#e6d2bb', '#3f8fd9', '#a9e4fa', '#ffd866']);
  palette(cart, PALS.BUNNY, [null, '#3a2f5e', '#b9a8e6', '#e6dcff', '#2a2350', '#f6a6c8', '#8f7fc4']);
  const bits = [null, '#2a2350', '#ffffff', '#a9e4fa', '#5fb4ee', '#2f78c9', '#f2cf9a', '#b9834f', '#7fd67a',
    '#ffd0e2', '#f68fb8', '#d95a8f', '#fff0c9', '#d9c08f', '#ffe866', '#f6a04d'];
  palette(cart, PALS.BITS, bits);
  const wilt = bits.slice();
  wilt[9] = '#a9a3c9'; wilt[10] = '#7f7a9f'; wilt[11] = '#5d5785';
  palette(cart, PALS.WILT, wilt);
  palette(cart, PALS.CREAM, [null, '#ffd0e2', ...new Array(14).fill('#fff4e0')]);
}

// ---- small hand-drawn pieces ----

function smallArt(cart) {
  // far stars: one pixel each, in three different slots so they twinkle out of step
  art(cart, 1, PALS.FAR, ['........', '........', '........', '...1....', '........', '........', '........', '........']);
  art(cart, 2, PALS.FAR, ['........', '.....2..', '........', '........', '........', '........', '.2......', '........']);
  art(cart, 3, PALS.FAR, ['........', '........', '...1....', '..131...', '...1....', '........', '........', '........']);
  art(cart, TILES.SPARKLE, PALS.BITS, ['........', '...3....', '...3....', '.33233..', '...3....', '...3....', '........', '........']);
  art(cart, TILES.PETAL_ON, PALS.BITS, ['........', '..1111..', '.19aa91.', '.1aaaa1.', '.1abba1.', '..1bb1..', '...11...', '........']);
  art(cart, TILES.PETAL_OFF, PALS.WILT, ['........', '..1111..', '.1....1.', '.1....1.', '.1....1.', '..1..1..', '...11...', '........']);
  art(cart, TILES.ARROW, PALS.BUNNY, ['........', '..11....', '..1311..', '..133311', '..133311', '..1311..', '..11....', '........']);
  art(cart, TILES.FLY, PALS.BITS, ['........', '...ff...', '..feef..', '.fe22ef.', '.fe22ef.', '..feef..', '...ff...', '........']);

  // The ship faces RIGHT: rot 0 points along +x, so rot can simply be the angle it flies at.
  // It is drawn chunky, with an empty border, so it still reads when turned.
  art(cart, TILES.SHIP, PALS.SHIP, [
    '................',
    '................',
    '..1111..........',
    '..18881.........',
    '...188811111....',
    '..11344444441...',
    '.1233444667741..',
    '.12334446677441.',
    '.12334446677441.',
    '.1233444667741..',
    '..11355555551...',
    '...188811111....',
    '..18881.........',
    '..1111..........',
    '................',
    '................',
  ]);
  // The drop also faces right: round head in front, pointed tail behind.
  art(cart, TILES.DROP, PALS.BITS, [
    '................',
    '................',
    '................',
    '................',
    '................',
    '.........1111...',
    '......11143331..',
    '...111544443321.',
    '...111554444431.',
    '......11155441..',
    '.........1111...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);
  art(cart, TILES.BUNNY, PALS.BUNNY, [
    '................',
    '....11....11....',
    '...1331..1331...',
    '...1351..1531...',
    '...1321111231...',
    '..112222222211..',
    '.12222222222221.',
    '.12244222244221.',
    '.12244222244221.',
    '.12552222225521.',
    '.12222266222221.',
    '..162222222261..',
    '...1166666611...',
    '.....111111.....',
    '................',
    '................',
  ]);
  art(cart, TILES.SEED, PALS.BITS, [
    '................',
    '................',
    '.........888....',
    '........8888....',
    '.......188......',
    '......1881......',
    '.....166671.....',
    '....16666771....',
    '....16667771....',
    '....16677771....',
    '.....167771.....',
    '......1111......',
    '................',
    '................',
    '................',
    '................',
  ]);
  // The petal's base is at the bottom: the game spins it around a point BELOW itself
  // (the planet's middle) with ox / oy, so five of them ring the planet.
  art(cart, TILES.PETAL, PALS.BITS, [
    '................',
    '.......11.......',
    '......1991......',
    '.....19aa91.....',
    '.....19aa91.....',
    '....19aaaa91....',
    '....19aaaa91....',
    '....1aaaaaa1....',
    '....1aabbaa1....',
    '....1aabbaa1....',
    '.....1abba1.....',
    '.....1abba1.....',
    '......1bb1......',
    '......1bb1......',
    '.......11.......',
    '................',
  ]);
}

// ---- pieces drawn by a loop instead of by hand ----

// Run fn(x, y) for every pixel of a size x size square and collect the characters it returns.
function grid(size, fn) {
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => fn(x, y)).join(''));
}

function roundArt(cart) {
  // The moon: a ball with a darker edge on one side and two craters.
  art(cart, TILES.MOON, PALS.BITS, grid(16, (x, y) => {
    const d = Math.hypot(x - 7.5, y - 7.5);
    if (d > 6.6) return '.';
    if (d > 5.4) return '1';
    const crater = Math.hypot(x - 5.5, y - 6) < 1.6 || Math.hypot(x - 9.5, y - 9.5) < 1.3;
    return crater || Math.hypot(x - 6, y - 6) > 5.2 ? 'd' : 'c';
  }));

  // The planet: 64x64. A few overlapping waves decide what is land and what is sea.
  // It is lighter in the middle and darker at the rim: that shading looks the same
  // whichever way the planet is turned, so it can spin without the "light" spinning too.
  const land = (x, y) => Math.sin(x * 0.21 + 1) + Math.sin(y * 0.17 + 2) + Math.sin((x + y) * 0.13) + Math.sin((x - y) * 0.19 + 4);
  const rows = grid(64, (x, y) => {
    const d = Math.hypot(x - 31.5, y - 31.5);
    if (d > 30.6) return '.';
    if (d > 28.9) return '1';
    // the two bands are stirred a little so the edges between shades are not perfect circles
    const band = d + Math.sin(x * 0.9) * 0.8 + Math.cos(y * 0.9) * 0.8;
    const shade = band < 16 ? 2 : band < 24 ? 1 : 0;
    return land(x, y) > 0.5 ? '567'[shade] : '234'[shade];
  }).map((r) => r.split(''));
  // flowers: 2x2 dots (single pixels would flicker as the planet turns), only where there is land
  const roll = dice(7);
  for (let i = 0; i < 90; i++) {
    const x = 6 + Math.floor(roll() * 52), y = 6 + Math.floor(roll() * 52), c = roll() < 0.5 ? '8' : '9';
    if (land(x, y) < 1.1 || Math.hypot(x - 31, y - 31) > 26) continue;
    rows[y][x] = rows[y][x + 1] = rows[y + 1][x] = rows[y + 1][x + 1] = c;
  }
  art(cart, TILES.PLANET, PALS.PLANET, rows.map((r) => r.join('')));

  // Faces: 32x16, drawn on top of the planet and never rotated.
  const face = (eyes, mouth) => grid(32, (x, y) => (y < 16 ? (eyes(x, y) || mouth(x, y) || (y >= 9 && y <= 10 && (x >= 4 && x <= 7 || x >= 24 && x <= 27) ? 'a' : '.')) : '')).slice(0, 16);
  const mirror = (x) => (x < 16 ? x : 31 - x);   // both halves of a face are the same
  const smile = (x, y) => ((y === 11 && mirror(x) >= 14) || (y === 10 && mirror(x) === 13) ? '1' : '');
  art(cart, TILES.FACE, PALS.BITS, face(
    (x, y) => (mirror(x) >= 9 && mirror(x) <= 11 && y >= 3 && y <= 8 ? (y === 4 && x % 16 === 9 || y === 4 && x === 20 ? '2' : '1') : ''), smile));
  art(cart, TILES.FACE_SHUT, PALS.BITS, face(
    (x, y) => ((y === 7 && mirror(x) >= 9 && mirror(x) <= 11) || (y === 6 && (mirror(x) === 8 || mirror(x) === 12)) ? '1' : ''), smile));
  art(cart, TILES.FACE_OUCH, PALS.BITS, face(
    (x, y) => { const k = mirror(x) - 8, v = y - 3; return k >= 0 && k <= 4 && v >= 0 && v <= 4 && (k === 4 - Math.abs(v - 2) * 2 || k === 3 - Math.abs(v - 2) * 2) ? '1' : ''; },
    (x, y) => (Math.abs(Math.hypot(x - 15.5, y - 11.5) - 1.8) < 0.8 ? '1' : '')));
}

// ---- the sky ----

function auroraArt(cart) {
  // Six tiles: a thin top, a see-through middle and a thicker bottom edge, each in an
  // A and a B version. A uses colour slots 1-4 and B slots 5-8, two pixels per slot, so
  // A B A B across the map makes a ramp 16 pixels long. When the game cycles those
  // eight colours, the ramp appears to slide sideways.
  for (let v = 0; v < 2; v++) {
    const slot = (x) => (v * 4 + (x >> 1) + 1).toString(16);
    const tile = (on) => Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => (on(x, y) ? slot(x) : '.')).join(''));
    art(cart, TILES.AURORA + v, PALS.AURORA, tile((x, y) => y >= 3 && (x + y) % 2 === 0 && (y > 5 || x % 4 === (y & 1))));
    art(cart, TILES.AURORA + 2 + v, PALS.AURORA, tile((x, y) => (x + y) % 2 === 0));
    art(cart, TILES.AURORA + 4 + v, PALS.AURORA, tile((x, y) => (y < 3 ? (x + y) % 2 === 0 : y < 6 ? true : (x + y) % 2 === 0 && y === 6)));
  }
}

function skyMap(cart) {
  // 64x40 tiles = 512x320 pixels. The game draws it with wrap: true so it repeats forever.
  const sky = firstMap(cart, 'sky', 64, 40);
  const roll = dice(42);
  // layer 0: lots of small far stars
  for (let i = 0; i < 230; i++) setCell(cart, sky, 0, Math.floor(roll() * 64), Math.floor(roll() * 40), TILES.STAR + Math.floor(roll() * 3));
  // layer 1: two aurora ribbons. Each column hangs a curtain of a slightly different length
  // from a wavy line (whole waves fit in 64 tiles, so the ends meet when the map repeats).
  for (const [base, waves, phase] of [[9, 2, 0], [29, 3, 2]]) {
    for (let x = 0; x < 64; x++) {
      const bottom = base + Math.round(2.5 * Math.sin(x / 64 * Math.PI * 2 * waves + phase) + 1.5 * Math.sin(x / 64 * Math.PI * 10 + phase));
      const tall = 2 + Math.floor(roll() * 3);
      for (let k = 0; k <= tall; k++) {
        const kind = k === 0 ? 4 : k === tall ? 0 : 2;       // bottom edge, top wisp, or middle
        setCell(cart, sky, 1, x, (bottom - k + 40) % 40, TILES.AURORA + kind + (x & 1));
      }
    }
  }
  // layer 2: a few bigger, nearer sparkles
  for (let i = 0; i < 34; i++) setCell(cart, sky, 2, Math.floor(roll() * 64), Math.floor(roll() * 40), TILES.SPARKLE);
}

/** Put all the colours, art and maps of the game into the project. */
export function addArt(cart) {
  palettes(cart);
  smallArt(cart);
  roundArt(cart);
  auroraArt(cart);
  skyMap(cart);
}
