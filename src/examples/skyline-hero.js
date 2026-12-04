// =====================================================================
//  skyline-hero.js: the courier's pictures and animations
// ---------------------------------------------------------------------
//  The courier is 16x24 pixels (2x3 tiles) and faces right; the game
//  flips the picture when running left. Eight pictures sit side by side
//  on the tile sheet from tile 224:
//
//    224 idle 1   226 idle 2 (breathing in)
//    228 230 232 234   the four steps of the run
//    236 jumping up    238 falling
//
//  To save drawing, each picture is put together from parts: one head,
//  two upper bodies (arms down, arms swinging) and four pairs of legs.
//  The run's second pair of steps reuses the first with the two trouser
//  colours swapped, so the other leg looks like the near one.
//
//  Palette 4: 1 outline, 2 skin, 3 hair, 4 jacket, 5 jacket shade,
//  6 trousers, 7 trousers shade, 8 white, 9 bag, a shoes, b skin shade,
//  c cap, d cap shade.
// =====================================================================

import { palette, anim } from './util.js';
import { draw } from './skyline-art.js';

export const HERO_TILE = 224;

const BLANK = '................';

const HEAD = [
  BLANK,
  '.....111111.....',
  '....1cccccc1....',
  '...1cccccccc1...',
  '...1cccccccc111.',
  '...1dddddddddd1.',
  '...13322222111..',
  '...1332212121...',
  '...13222222b1...',
  '....1b222221....',
];

// arms down, a satchel on the hip
const BODY_REST = [
  '....14444441....',
  '...1444544441...',
  '..19944544841...',
  '..19994544441...',
  '..11994244451...',
  '....15555551....',
];

// one arm reaching forward
const BODY_SWING = [
  '....14444441....',
  '...1444444441...',
  '..199445544411..',
  '..1999444555221.',
  '..1199444441111.',
  '....15555551....',
];

const LEGS_STAND = [
  '....16666661....',
  '....16661661....',
  '....1661.1761...',
  '....1661.1761...',
  '....1661.1761...',
  '....1661.1761...',
  '....1aa1.1aa1...',
  '....1aaa11aaa1..',
];

const LEGS_STRIDE = [
  '....16666661....',
  '...1666666661...',
  '..16671..16661..',
  '.1667.....1661..',
  '.1a71.....1661..',
  '.1a1.......1661.',
  '..1........1aa1.',
  '............111.',
];

const LEGS_PASS = [
  '....16666661....',
  '....16666661....',
  '.....166761.....',
  '.....16671......',
  '.....1667111....',
  '.....1661aa1....',
  '.....1aa111.....',
  '.....1111.......',
];

const LEGS_JUMP = [
  '....16666661....',
  '...1666666661...',
  '..166711166661..',
  '..1a71...16661..',
  '..1a1.....1661..',
  '...1......1aa1..',
  '...........111..',
  BLANK,
];

const LEGS_FALL = [
  '....16666661....',
  '....16611661....',
  '...1661..1761...',
  '...1661..1761...',
  '...1661..1761...',
  '...1aa1..1aa1...',
  '...1aa1..1aa1...',
  '....11....11....',
];

// swap the two trouser colours, so the far leg becomes the near one
const otherLeg = (rows) => rows.map((r) => r.replace(/[67]/g, (c) => (c === '6' ? '7' : '6')));
// the whole upper body one pixel lower (a little bob); the top row of the body is squashed away
const low = (body) => [BLANK, ...HEAD, ...body.slice(1)];
const tall = (body) => [...HEAD, ...body];

export function hero(cart) {
  palette(cart, 4, ['#000000', '#1d1b2e', '#ffd4a8', '#6b3d2a', '#f6bb3a', '#cf7f2c', '#4763ab', '#2e4180',
    '#fff6e0', '#b05a3c', '#e04f4f', '#e0a07a', '#3fa8c9', '#2a7396']);

  const pictures = [
    [...tall(BODY_REST), ...LEGS_STAND],
    [...low(BODY_REST), ...LEGS_STAND],
    [...tall(BODY_SWING), ...LEGS_STRIDE],
    [...low(BODY_REST), ...LEGS_PASS],
    [...tall(BODY_SWING), ...otherLeg(LEGS_STRIDE)],
    [...low(BODY_REST), ...otherLeg(LEGS_PASS)],
    [...tall(BODY_SWING), ...LEGS_JUMP],
    [...tall(BODY_SWING), ...LEGS_FALL],
  ];
  pictures.forEach((rows, i) => draw(cart, HERO_TILE + i * 2, 4, 16, rows));

  const at = (i) => HERO_TILE + i * 2;
  // name, width and height in tiles, the pictures, game frames per picture
  anim(cart, 'hero idle', 2, 3, [at(0), at(1)], 28);
  anim(cart, 'hero run', 2, 3, [at(2), at(3), at(4), at(5)], 6);
  anim(cart, 'hero jump', 2, 3, [at(6), at(7)], 8);     // the game picks the picture itself: 0 going up, 1 coming down
}
