// =====================================================================
//  hello.js: the "Hello, Advance" example, a gentle first tour
// ---------------------------------------------------------------------
//  One screen: a little gardener walks around a garden picking berries.
//  It is small on purpose, so every part of a project shows up once:
//  colours, tiles, one map layer, an animation, three sounds, a short
//  tune and three code files (those live in hello-code.js).
//
//  Which tile is what (the ART tab shows the same sheet):
//
//    tile   what                         palette   solid?
//    1-4    grass: plain, tufts, pink    0
//           flower, yellow flower
//    5      sandy path                   0
//    6      hedge                        0         yes
//    7, 8   pond water, with a sparkle   0         yes
//    9      pond corner (flipped for     0         yes
//           the other three corners)
//    10,11  pond top edge, left edge     0         yes
//    12     stone                        0         yes
//    32     gardener, step 1 (16x16)     1
//    34     gardener, step 2 (16x16)     1
//    36     berry                        0
//
//  Palette 0 is the garden and the HUD. Palettes 1, 2 and 3 are three
//  outfits for the gardener: the same drawing, different colours.
// =====================================================================

import { makeCart, palette, art, flags, firstMap, asciiMap, setCell, anim, instrument, pattern, song, sfx } from './util.js';
import { FILES } from './hello-code.js';

// art() with a safety net: a row that is too short or long is a typo, so say so.
function draw(cart, n, pal, width, rows) {
  rows.forEach((r, i) => { if (r.length !== width) throw new Error(`hello: art for tile ${n}, row ${i} is ${r.length} wide, not ${width}`); });
  art(cart, n, pal, rows);
}

function colours(cart) {
  //                 0 clear    1 ink      2 cream    3 grass lt 4 grass    5 grass dk 6 sand     7 sand dk
  palette(cart, 0, ['#000000', '#2b2233', '#fff6e0', '#a5dc78', '#7cc463', '#4f9a55', '#ecd9a0', '#c9a970',
    //               8 water    9 water lt a hedge dk b pink     c yellow   d wood     e wood dk  f berry red
    '#5db5d6', '#a5e0ee', '#2f6b4a', '#f08aa8', '#f7d154', '#a8703f', '#74492c', '#e0503f']);
  // The outfits. Slots: 1 outline, 2 skin, 3 hair, 4 shirt, 5 shirt shade, 6 trousers, 7 shoes, 8 white, 9 cheeks.
  palette(cart, 1, ['#000000', '#2b2233', '#ffd9b0', '#7a4a2a', '#e0503f', '#a8323a', '#3f5fa8', '#54303a', '#fff6e0', '#f09a8a']);
  palette(cart, 2, ['#000000', '#2b2233', '#ffd9b0', '#3a3350', '#4ea5d9', '#2f6f9c', '#e8c39e', '#54303a', '#fff6e0', '#f09a8a']);
  palette(cart, 3, ['#000000', '#2b2233', '#ffd9b0', '#c9772a', '#5fae5a', '#3b7d4a', '#7a5a8c', '#54303a', '#fff6e0', '#f09a8a']);
}

function tiles(cart) {
  draw(cart, 1, 0, 8, ['44444444', '44444444', '44544444', '44444444', '44444444', '44444454', '44444444', '44444444']);
  draw(cart, 2, 0, 8, ['44444444', '44344444', '43434444', '44444444', '44444434', '44444343', '44444444', '44444444']);
  draw(cart, 3, 0, 8, ['44444444', '444b4444', '44bcb444', '444b4444', '44454444', '44444444', '44444344', '44444444']);
  draw(cart, 4, 0, 8, ['44444444', '44444444', '4444c444', '444c2c44', '4444c444', '44445444', '43444444', '44444444']);
  draw(cart, 5, 0, 8, ['66666666', '66676666', '66666666', '66666666', '67666666', '66666676', '66666666', '66666666']);
  draw(cart, 6, 0, 8, ['5a5535a5', '53555355', 'a5535a55', '555a5553', '35555a55', '5a535555', '555a53a5', 'aaaaaaaa']);
  draw(cart, 7, 0, 8, ['88888888', '88888888', '88998888', '88888888', '88888888', '88888998', '88888888', '88888888']);
  draw(cart, 8, 0, 8, ['88888888', '88828888', '88222888', '88828888', '88888888', '89988888', '88888888', '88888888']);
  draw(cart, 9, 0, 8, ['44444666', '44466888', '44688888', '46888888', '46888888', '68888888', '68888888', '68888888']);
  draw(cart, 10, 0, 8, ['66666666', '88888888', '88888888', '88998888', '88888888', '88888888', '88888998', '88888888']);
  draw(cart, 11, 0, 8, ['68888888', '68888888', '68899888', '68888888', '68888888', '68888888', '68888998', '68888888']);
  draw(cart, 12, 0, 8, ['44444444', '44111144', '41666614', '16666671', '16666771', '16667771', '41777714', '44111144']);
  flags(cart, { 6: [0], 7: [0], 8: [0], 9: [0], 10: [0], 11: [0], 12: [0] });   // flag 0 = "you can't walk through this"

  // The gardener. Only the feet differ between the two steps.
  const body = [
    '................', '.....111111.....', '....13333331....', '...1333333331...', '...1332222331...', '...1321221231...',
    '...1222222221...', '...1292222921...', '....12222221....', '....11444411....', '...1244444421...', '...1244444421...',
    '....15444451....', '....16611661....',
  ];
  draw(cart, 32, 1, 16, [...body, '...177711661....', '...1111.1771....']);
  draw(cart, 34, 1, 16, [...body, '....166117771...', '....1771.1111...']);
  anim(cart, 'walk', 2, 2, [32, 34], 10);     // 2x2 tiles, two pictures, 10 game frames each

  draw(cart, 36, 0, 8, ['....11..', '...1551.', '..1f51..', '.1fbff1.', '.1ffff1.', '.1ffff1.', '..1ff1..', '...11...']);
}

function garden(cart) {
  const m = firstMap(cart, 'garden', 30, 20);     // 30 x 20 tiles is exactly one screen
  // Grass everywhere, with tufts and flowers sprinkled by a little sum (the same every time).
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 30; x++) {
      const n = (x * 7 + y * 13 + x * y) % 11;
      setCell(cart, m, 0, x, y, n === 0 || n === 5 ? 2 : n === 3 ? 3 : n === 7 ? 4 : 1);
    }
  }
  // Two paths that cross.
  for (let x = 1; x < 29; x++) { setCell(cart, m, 0, x, 12, 5); setCell(cart, m, 0, x, 13, 5); }
  for (let y = 3; y < 12; y++) { setCell(cart, m, 0, 8, y, 5); setCell(cart, m, 0, 9, y, 5); }
  // A hedge all the way round. Rows 0-1 and 18-19 sit under the HUD bars.
  for (let x = 0; x < 30; x++) for (const y of [0, 1, 2, 17, 18, 19]) setCell(cart, m, 0, x, y, 6);
  for (let y = 0; y < 20; y++) { setCell(cart, m, 0, 0, y, 6); setCell(cart, m, 0, 29, y, 6); }
  // The pond, drawn as text. One corner tile is flipped to make all four.
  asciiMap(cart, m, 0, [
    '1ttttt2',
    'l~~*~~r',
    'l~~~~~r',
    'l*~~~~r',
    '3bbbbb4',
  ], {
    '~': 7, '*': 8, t: 10, b: { tile: 10, flipY: true }, l: 11, r: { tile: 11, flipX: true },
    1: 9, 2: { tile: 9, flipX: true }, 3: { tile: 9, flipY: true }, 4: { tile: 9, flipX: true, flipY: true },
  }, { x: 19, y: 5 });
  for (const [x, y] of [[12, 7], [17, 15], [3, 10], [25, 15]]) setCell(cart, m, 0, x, y, 12);   // stones
}

function sounds(cart) {
  instrument(cart, 0, 'music box', { type: 'pulse', duty: 1, d: 6, s: 2, r: 4, vol: 11 });
  instrument(cart, 1, 'warm bass', { type: 'wave', d: 6, s: 11, r: 3, vol: 12 });
  instrument(cart, 2, 'tick', { type: 'noise', d: 1, s: 0, r: 1, vol: 6 });
  instrument(cart, 3, 'blip', { type: 'pulse', duty: 2, d: 3, s: 8, r: 2, vol: 10 });

  // Two patterns (2 bars each). Channel 0 tune, channel 1 bass, channel 2 a soft tick.
  const bass = 'C3 . . . G3 . . . A2 . . . E3 . . . F2 . . . C3 . . . G2 . . . D3 . . .';
  const tick = '. . C6 . . . C6 . . . C6 . . . C6 C6';
  pattern(cart, 0, 0, 'E5 . G5 . C6 . G5 . A5 . G5 . E5 . . . F5 . A5 . C6 . A5 . G5 . . . D5 . . .', { inst: 0, vol: 12 });
  pattern(cart, 1, 0, 'C6 . B5 . A5 . G5 . A5 . . . E5 . . . F5 . G5 . A5 . F5 . G5 . B5 . D6 . . .', { inst: 0, vol: 12 });
  for (const p of [0, 1]) {
    pattern(cart, p, 1, bass, { inst: 1, vol: 11 });
    pattern(cart, p, 2, tick, { inst: 2, vol: 8 });
  }
  song(cart, 0, 'garden', { bpm: 96, order: [0, 1] });

  sfx(cart, 0, 'pick', { inst: 0, speed: 3, steps: [['E5', 12], ['G5', 12], ['C6', 13], ['E6', 11], ['E6', 5]] });
  sfx(cart, 1, 'swap', { inst: 3, speed: 3, steps: [['C5', 10], ['G5', 11], ['G5', 4]] });
  sfx(cart, 2, 'pause', { inst: 3, speed: 4, steps: [['G5', 10], ['D5', 10], ['D5', 4]] });
  sfx(cart, 3, 'all found', { inst: 0, speed: 5, steps: [['C5', 12], ['E5', 12], ['G5', 12], ['C6', 13], ['G5', 10], ['C6', 13], ['C6', 8], ['C6', 4]] });
}

export const example = {
  id: 'hello',
  title: 'Hello, Advance',
  blurb: 'A first tour: walk a little gardener around, pick berries, change outfit. Three short files that show the basics.',
  tags: ['start here', 'one screen', 'animation', 'map', 'sound'],
  build() {
    const cart = makeCart('Hello, Advance', FILES);
    colours(cart);
    tiles(cart);
    garden(cart);
    sounds(cart);
    return cart;
  },
};
