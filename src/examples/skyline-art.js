// =====================================================================
//  skyline-art.js: colours and tiles for the "Skyline Courier" example
// ---------------------------------------------------------------------
//  Everything here could be drawn by hand in the ART tab; it is written
//  as text so the example can live in the source tree. The courier's
//  own pictures are in skyline-hero.js.
//
//  Which tile is what (T below gives them names):
//
//    tile        what                              palette  layer  solid?
//    1 (4x2)     big cloud, 32x16                  1        0
//    5 (3x1)     small cloud, 24x8                 1        0
//    8, 9, 10    far building: wall, windows, top  1        1
//    11, 12, 13  the same, in a darker shade       1        1
//    14          far antenna                       1        1
//    15, 16, 17  water: surface, deep, deep glint  1        1
//    64, 65, 66  roof slab: left end, middle,      2        2      yes
//                right end
//    67, 68      brick wall, wall with a window    2        2      yes
//    69, 70      wall's left edge, right edge      2        2      yes
//    71, 72, 73  girder: left, middle, right       2        2      yes
//    74 (2x2)    water tank, 16x16                 2        2
//    96          railing                           2        3
//    97          plant pot                         2        3
//    98, 99      street lamp: foot, head           2        3
//    100, 101    antenna: foot, top                2        3
//    102         roof vent                         2        2
//    128         parcel (also marks where one is)  3        2
//    129, 130    heart, empty heart (HUD)          0
//    131         "a pigeon starts here" marker     3        2
//    132, 134    pigeon, step 1 and 2 (16x16)      3
//    136 (2x3)   the mailbox at the end, 16x24     3        2
//    224-238     the courier, 8 pictures of 16x24  4        (see skyline-hero.js)
//
//  Palettes: 0 HUD, 1 the backdrop (changed while you play: see
//  backdrop.js), 2 buildings, 3 things, 4 the courier, 14 "day" and
//  15 "dusk" (the two looks palette 1 is blended between).
// =====================================================================

import { palette, art, flags, anim } from './util.js';

export const T = {
  CLOUD_BIG: 1, CLOUD_SMALL: 5,
  FAR_WALL: 8, FAR_WINDOWS: 9, FAR_TOP: 10, FAR_DARK: 3, FAR_ANTENNA: 14,   // + FAR_DARK gives the darker set
  WATER_TOP: 15, WATER: 16, WATER_GLINT: 17,
  ROOF_L: 64, ROOF: 65, ROOF_R: 66, WALL: 67, WINDOW: 68, WALL_L: 69, WALL_R: 70,
  GIRDER_L: 71, GIRDER: 72, GIRDER_R: 73, TANK: 74,
  RAILING: 96, PLANT: 97, LAMP_FOOT: 98, LAMP_HEAD: 99, ANTENNA_FOOT: 100, ANTENNA_TOP: 101, VENT: 102,
  PARCEL: 128, HEART: 129, HEART_EMPTY: 130, PIGEON_START: 131, PIGEON: 132, MAILBOX: 136,
};

// art() with a safety net: a row that is too short or long is a typo, so say so.
export function draw(cart, n, pal, width, rows) {
  rows.forEach((r, i) => { if (r.length !== width) throw new Error(`skyline: art for tile ${n}, row ${i} is ${r.length} wide, not ${width}`); });
  art(cart, n, pal, rows);
}

// A cloud is a few overlapping circles with a flat bottom. Pixels near the
// underside get the shade colour (8); the rest are white (7).
function cloud(w, h, circles) {
  const inside = (x, y) => y < h - 1 && circles.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) =>
    (!inside(x, y) ? '.' : inside(x, y + 1) && inside(x, y + 2) ? '7' : '8')).join(''));
}

export function colours(cart) {
  //                 0 clear    1 ink      2 cream    3 grey     4 red      5 orange   6 yellow   7 teal     8 panel    9 panel lt a pink
  palette(cart, 0, ['#000000', '#1b1830', '#fff4dc', '#8d93b0', '#e04f4f', '#f0a020', '#ffd75e', '#3fb6a8', '#2a2748', '#454273', '#f9a0ae']);
  // The backdrop by day and at dusk. Slots: 1-5 sky from top to horizon, 6 sun, 7 cloud, 8 cloud shade,
  // 9 far wall, a far wall dark, b far windows, c water deep, d water, e water glint, f far roof line.
  const day = ['#000000', '#4a8fe0', '#62a6ea', '#80bdf0', '#a6d4f5', '#cfe9f7', '#fff7c2', '#ffffff', '#cfe0f2',
    '#829bd2', '#6b85c2', '#b4c8ec', '#2f6fb5', '#4a8fd0', '#c4e6f8', '#a3b8e2'];
  const dusk = ['#000000', '#3b2a6b', '#6a3a86', '#b0508c', '#ee7a6a', '#ffc070', '#fff0a0', '#ffc9b0', '#d98aa0',
    '#4f3d80', '#3c2e68', '#ffd75e', '#33265e', '#5a3a80', '#ffb080', '#63508f'];
  palette(cart, 1, day);
  palette(cart, 14, day);
  palette(cart, 15, dusk);
  // Buildings. 1 outline, 2-4 brick dark to light, 5-7 roof slab light to dark, 8-9 window glass,
  // a-b girder, c-d plants, e white, f red.
  palette(cart, 2, ['#000000', '#231d33', '#7a3f4a', '#a8545a', '#cf7a6a', '#e3ddd0', '#aaa5ad', '#6f6c80',
    '#6fd3e0', '#2f5f8a', '#e8a838', '#a86a28', '#5fb86a', '#357a52', '#fff6e0', '#e04f4f']);
  // Things. 1 outline, 2-3 parcel paper, 4 red, 5 white, 6-7 pigeon greys, 8 beak, 9-a mailbox blues,
  // b yellow, c green, d pink, e-f metal.
  palette(cart, 3, ['#000000', '#231d33', '#e0aa6c', '#a8703f', '#e04f4f', '#fff6e0', '#a4adc2', '#6a7390',
    '#f0a020', '#3f6fd0', '#2a4a94', '#ffd75e', '#5fb86a', '#f58fa0', '#b8bfd0', '#6f7690']);
}

export function tiles(cart) {
  // ---- backdrop (palette 1) ----
  draw(cart, T.CLOUD_BIG, 1, 32, cloud(32, 16, [[5, 12, 3.5], [10, 9, 5], [17, 7, 6.5], [24, 10, 4.5], [28, 12, 2.6]]));
  draw(cart, T.CLOUD_SMALL, 1, 24, cloud(24, 8, [[4, 5, 2.4], [9, 4, 3.6], [15, 4, 3.2], [20, 5, 2.2]]));
  for (const [base, wall, line] of [[T.FAR_WALL, '9', 'f'], [T.FAR_WALL + T.FAR_DARK, 'a', '9']]) {
    const w = wall.repeat(8), win = `${wall}bb${wall}${wall}bb${wall}`;
    draw(cart, base, 1, 8, [w, w, w, w, w, w, w, w]);
    draw(cart, base + 1, 1, 8, [w, win, win, w, w, win, win, w]);
    draw(cart, base + 2, 1, 8, ['........', '........', line.repeat(8), w, w, w, w, w]);
  }
  draw(cart, T.FAR_ANTENNA, 1, 8, ['...f....', '...f....', '...f....', '..fff...', '...f....', '...f....', '...f....', '...f....']);
  draw(cart, T.WATER_TOP, 1, 8, ['eeeeeeee', 'dddddddd', 'ddeeeddd', 'dddddddd', 'cdddddcd', 'dddddddd', 'dddeeddd', 'dcdddddc']);
  draw(cart, T.WATER, 1, 8, ['cccccccc', 'ccddddcc', 'cccccccc', 'cccccccc', 'dddccccc', 'cccccccc', 'cccccccc', 'ccccdddc']);
  draw(cart, T.WATER_GLINT, 1, 8, ['cccccccc', 'cccccccc', 'cceeeccc', 'cccccccc', 'cccccddd', 'cccccccc', 'ceeccccc', 'cccccccc']);

  // ---- buildings (palette 2) ----
  draw(cart, T.ROOF_L, 2, 8, ['1eeeeeee', '15555555', '15555555', '16666666', '17777777', '11111111', '.1222222', '.1222222']);
  draw(cart, T.ROOF, 2, 8, ['eeeeeeee', '55555555', '55555555', '66666666', '77777777', '11111111', '22222222', '22222222']);
  draw(cart, T.ROOF_R, 2, 8, ['eeeeeee1', '55555551', '55555551', '66666661', '77777771', '11111111', '2222221.', '2222221.']);
  draw(cart, T.WALL, 2, 8, ['44424444', '33323333', '33323333', '22222222', '44444442', '33333332', '33333332', '22222222']);
  draw(cart, T.WINDOW, 2, 8, ['44424444', '21111112', '21889812', '21898812', '21888812', '21111112', '2eeeeee2', '22222222']);
  draw(cart, T.WALL_L, 2, 8, ['.1424444', '.1323333', '.1323333', '.1222222', '.1444442', '.1333332', '.1333332', '.1222222']);
  draw(cart, T.WALL_R, 2, 8, ['4442441.', '3332331.', '3332331.', '2222221.', '4444441.', '3333331.', '3333331.', '2222221.']);
  draw(cart, T.GIRDER_L, 2, 8, ['11111111', '1aeaaaaa', '1aaaaaaa', '1bbbbbbb', '1bb11bb1', '1bbbbbbb', '1bbbbbbb', '11111111']);
  draw(cart, T.GIRDER, 2, 8, ['11111111', 'aaeaaaaa', 'aaaaaaaa', 'bbbbbbbb', '1bb11bb1', 'bbbbbbbb', 'bbbbbbbb', '11111111']);
  draw(cart, T.GIRDER_R, 2, 8, ['11111111', 'aaeaaaa1', 'aaaaaaa1', 'bbbbbbb1', '1bb11bb1', 'bbbbbbb1', 'bbbbbbb1', '11111111']);
  draw(cart, T.TANK, 2, 16, [
    '.......11.......', '.....117711.....', '...1177777711...', '..177777777771..', '..111111111111..', '..143434343421..',
    '..143434343421..', '..111111111111..', '..143434343421..', '..143434343421..', '..111111111111..', '...1.1....1.1...',
    '...11......11...', '...1.1....1.1...', '...1..1..1..1...', '...1...11...1...',
  ]);
  draw(cart, T.RAILING, 2, 8, ['........', '........', '........', '77777777', '6...6...', '6...6...', '6...6...', '6...6...']);
  draw(cart, T.PLANT, 2, 8, ['..c.cc..', '.cdccdc.', 'cdccdccc', '.cdcdcc.', '..1111..', '.144441.', '.133331.', '..1221..']);
  draw(cart, T.LAMP_FOOT, 2, 8, ['...17...', '...17...', '...17...', '...17...', '...17...', '...17...', '..1771..', '.177771.']);
  draw(cart, T.LAMP_HEAD, 2, 8, ['........', '..1111..', '.1eeee1.', '.1eaae1.', '.1eeee1.', '..1111..', '...17...', '...17...']);
  draw(cart, T.ANTENNA_FOOT, 2, 8, ['...1....', '...1....', '...1....', '..111...', '...1....', '...1....', '...1....', '..717...']);
  draw(cart, T.ANTENNA_TOP, 2, 8, ['........', '...f....', '...1....', '.1.1.1..', '..111...', '...1....', '1..1..1.', '.11111..']);
  draw(cart, T.VENT, 2, 8, ['.111111.', '.166661.', '.111111.', '..1671..', '..1671..', '..1671..', '..1671..', '.116711.']);
  // flag 0 = solid. The courier stands on roofs and girders and cannot walk through walls.
  flags(cart, Object.fromEntries([T.ROOF_L, T.ROOF, T.ROOF_R, T.WALL, T.WINDOW, T.WALL_L, T.WALL_R, T.GIRDER_L, T.GIRDER, T.GIRDER_R].map((n) => [n, [0]])));

  // ---- things (palette 3; the hearts use the HUD palette) ----
  draw(cart, T.PARCEL, 3, 8, ['.111111.', '12242221', '12242221', '14444441', '12242231', '12242331', '13343331', '.111111.']);
  draw(cart, T.HEART, 0, 8, ['.11..11.', '14a11441', '14444441', '14444441', '.144441.', '..1441..', '...11...', '........']);
  draw(cart, T.HEART_EMPTY, 0, 8, ['.11..11.', '18911881', '18888881', '18888881', '.188881.', '..1881..', '...11...', '........']);
  draw(cart, T.PIGEON_START, 3, 8, ['........', '.11.....', '1561....', '8166111.', '.166771.', '..11711.', '...d.d..', '........']);
  const bird = [
    '................', '................', '................', '................', '................', '...111..........',
    '..16161.........', '.8816661........', '..1666661111....', '...16666677771..', '...166667777771.', '...1666677777711',
    '....16667777711.', '.....1111111....',
  ];
  draw(cart, T.PIGEON, 3, 16, [...bird, '......d...d.....', '.....dd..dd.....']);
  draw(cart, T.PIGEON + 2, 3, 16, [...bird, '.......d.d......', '......dd.dd.....']);
  anim(cart, 'pigeon', 2, 2, [T.PIGEON, T.PIGEON + 2], 9);
  const post = '......1ef1......';
  draw(cart, T.MAILBOX, 3, 16, [
    '................', '................', '....1111111.....', '...199999991....', '..19999999991111', '..19999999991441',
    '..195555555a1441', '..191111111a1111', '..199999999a1...', '..1999b9999a1...', '..199bbb999a1...', '..1999b9999a1...',
    '..199999999a1...', '..1aaaaaaaaa1...', '...111111111....', post, post, post, post, post, post, post,
    '.....11ef11.....', '....1eeeeff1....',
  ]);
}
