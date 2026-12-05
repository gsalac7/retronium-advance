// =====================================================================
//  hollowlight-art.js: the colours and pictures of "Hollowlight"
// ---------------------------------------------------------------------
//  Small things (room tiles, hearts, item icons) are typed out as rows
//  of characters, like the other examples. The creatures are made a
//  different way, to show it can be done: each is DRAWN BY CODE from a
//  few ovals and boxes on a little scratch canvas, then given a dark
//  outline automatically. Twelve creatures and four bosses would be a
//  lot of typing otherwise, and this keeps them all in one style.
//
//  Which tile is what (the ART tab shows the same sheet; T in state.js
//  has the same numbers for the game's code):
//
//    1-4     floor: the four quarters of a 16x16 flagstone   palette 1
//    5       a cracked flagstone quarter                     1
//    6, 7    wall top, wall face (bricks)                    1
//    8, 9    pit: its rim, its dark middle                   1
//    10, 11  door shut, the dark doorway behind it           1
//    12, 13  the boss door shut, its doorway                 1
//    14-19   heart, empty heart, coin, sparkpot, crosshair,
//            the warden's pot lid                            0 (lid: 4)
//    32-46   16x16 things: pillar, pedestal, stairs, sparkpot,
//            bell shrine, the shopkeeper owl                 1, 0, 4
//    96-108  the lamplighter (spiky hair, a blade on the back):
//            front, back, side (2 frames each), and curled
//            up for the dodge roll                           2
//    160-180 the creatures, 16x16 each                       3-6
//    224-258 item icons, 8x8 each (see data/items.json)      0
//    288-300 the four bosses, 32x32 each                     12, 5, 4, 14
//
//  Palettes: 0 words and icons, 1 the room (repainted for every floor
//  with setpal), 2 the lamplighter, 3 soot, 4 brass, 5 wax, 6 ghost
//  light, 7 the player's sparks, 8 enemy shots and warnings, 9 all
//  white (the hit flash), 10 "about to attack" orange, 12 the cuckoo,
//  13 frozen, 14 midnight.
// =====================================================================

import { palette, art, flags, flagBlock } from './util.js';

// ---- colours -------------------------------------------------------

export const PALETTES = {
  //   0 clear    1 ink      2 cream    3 grey     4 red      5 orange   6 yellow   7 green
  0: ['#000000', '#14101c', '#fff3d6', '#8d8a99', '#e0524a', '#f08a3c', '#ffd54a', '#6fc16a',
    // 8 teal     9 sky      a blue     b purple   c pink     d brown    e tan      f dark grey
    '#2f9c95', '#5ab6e8', '#3566b8', '#8a5cc2', '#ee8fb5', '#8a5a3c', '#e2b889', '#4a4658'],
  // the room: the game repaints these for each floor (see data/floors.json)
  1: ['#000000', '#120d14', '#2a1c22', '#3b2830', '#4a3028', '#6b4636', '#9a6b48', '#3a2a2c',
    '#4b3836', '#5c4640', '#0a0810', '#241a20', '#5a3a22', '#8a5c30', '#e0b050', '#ffd870'],
  // the lamplighter (see the drawing further down for what each slot is)
  //   1 outline  2 skin     3 skin dk  4 hair dk  5 hair     6 hair lt  7 tunic dk
  2: ['#000000', '#1a1424', '#ffdcb4', '#d4946c', '#a8742a', '#e8c04c', '#fff2a8', '#182038',
    // 8 tunic    9 tunic lt a steel dk b steel    c steel lt d scarf    e leather  f eyes
    '#2c3a64', '#4a5e9a', '#4a5266', '#9aa4b8', '#e6eeff', '#c43c3a', '#6a4630', '#46d8e0'],
  // Creatures all use the slots the same way, so any creature can wear any of these:
  //   1 outline, 2 eye white, 3 body dark, 4 body, 5 body light, 6 bright bit, 7 second bit,
  //   8 darkest, 9 pupil, a shine
  3: ['#000000', '#15101c', '#fff6e0', '#3a304a', '#5a4c70', '#8272a0', '#f0b040', '#d86040', '#251c30', '#0c0810', '#ffffff'],
  4: ['#000000', '#1a120e', '#fff6e0', '#7a4a20', '#b87a30', '#e8b450', '#fff0a0', '#58c0b0', '#4a2c14', '#0c0810', '#ffffff'],
  5: ['#000000', '#20141a', '#ffffff', '#c89a78', '#f0d8b0', '#fff4dc', '#ffb030', '#ff6a30', '#8a6050', '#20141a', '#fff8c0'],
  6: ['#000000', '#0e1a28', '#ffffff', '#2a7a90', '#50c0c8', '#a0f0e0', '#f0ffb0', '#ff80c0', '#1a4a60', '#0a1420', '#ffffff'],
  // the player's sparks: 2-7 fire, 8-9 ice, a-b lightning, c-d moss, e-f rose
  7: ['#000000', '#7a3010', '#ffffff', '#fff2a0', '#ffd040', '#ff9a30', '#f05a28', '#a03018',
    '#e8fbff', '#80d0ff', '#40f0e0', '#3080f0', '#a0ff80', '#40c050', '#ff70c0', '#c040e0'],
  // enemy shots are always pink, so they can never be mistaken for yours; 7-9 are warning reds
  8: ['#000000', '#3a0a30', '#ffffff', '#ffb0d8', '#ff50a0', '#c02080', '#7a1060', '#ff3030', '#ff9090', '#601010'],
  9: ['#000000', ...new Array(15).fill('#ffffff')],
  10: ['#000000', '#5a1010', '#ffffff', '#ff7a20', '#ffb030', '#ffe070', '#ffffff', '#ffffff', '#c04010', '#5a1010', '#ffffff',
    '#ffb030', '#ffffff', '#ff7a20', '#c04010', '#ffffff'],   // b-f: so the lamplighter flashes whole during a rush
  12: ['#000000', '#1a0e10', '#fff6e0', '#6a3020', '#a04828', '#d87838', '#ffd050', '#e04040', '#40181a', '#0c0810', '#ffffff'],
  13: ['#000000', '#1a3a6a', '#ffffff', '#4a8ad0', '#80c0f0', '#c0e8ff', '#ffffff', '#c0e8ff', '#3a6ab0', '#1a3a6a', '#ffffff'],
  14: ['#000000', '#0a0818', '#fff6e0', '#2a2460', '#4840a0', '#8078d8', '#ffd860', '#ff5a8a', '#16123a', '#06040c', '#ffffff'],
};

// ---- a scratch canvas for drawing creatures from shapes --------------

function canvas(w, h) {
  const p = new Uint8Array(w * h);
  const cv = {
    w, h, p,
    px(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < w && y < h) p[y * w + x] = c; return cv; },
    box(x, y, bw, bh, c) { for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) cv.px(x + i, y + j, c); return cv; },
    // a filled oval centred on (cx, cy)
    ell(cx, cy, rx, ry, c) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) p[y * w + x] = c;
      }
      return cv;
    },
    // a shaded ball: dark underneath, the body colour, and a small light patch up and to the left
    ball(cx, cy, rx, ry, dark = 3, mid = 4, light = 5) {
      cv.ell(cx, cy, rx, ry, dark).ell(cx - 0.4, cy - 0.8, rx - 0.9, ry - 1.1, mid);
      return cv.ell(cx - rx * 0.35, cy - ry * 0.45, rx * 0.3, ry * 0.25, light);
    },
    line(x0, y0, x1, y1, c) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) cv.px(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c);
      return cv;
    },
    // a 2x2 eye: white with a pupil in the corner given by (dx, dy)
    eye(x, y, dx = 1, dy = 1) { cv.box(x, y, 2, 2, 2); return cv.px(x + dx, y + dy, 9); },
    // copy the left half over the right half, mirrored
    mirror() { for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) p[y * w + (w - 1 - x)] = p[y * w + x]; return cv; },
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

// copy a scratch canvas onto the tile sheet, starting at tile n
function put(cart, n, pal, cv) {
  const rows = [];
  for (let y = 0; y < cv.h; y++) rows.push([...cv.p.subarray(y * cv.w, (y + 1) * cv.w)].map((v) => (v ? v.toString(16) : '.')).join(''));
  art(cart, n, pal, rows);
}

// art() with a safety net: a row of the wrong length is a typo, so say so
function draw(cart, n, pal, width, rows) {
  rows.forEach((r, i) => { if (r.length !== width) throw new Error(`hollowlight: art for tile ${n}, row ${i} is ${r.length} wide, not ${width}`); });
  art(cart, n, pal, rows);
}

// ---- the room ---------------------------------------------------------

function roomTiles(cart) {
  // One 16x16 flagstone is four tiles: only the top and left edges have a dark line,
  // so when they repeat across the floor the lines join into a grid.
  draw(cart, 1, 1, 8, ['77777777', '78888888', '78888888', '78888988', '78888888', '78888888', '78988888', '78888888']);
  draw(cart, 2, 1, 8, ['77777777', '88888888', '88898888', '88888888', '88888888', '88888878', '88888888', '88888888']);
  draw(cart, 3, 1, 8, ['78888888', '78888888', '78878888', '78888888', '78888888', '78888898', '78888888', '78888888']);
  draw(cart, 4, 1, 8, ['88888888', '88888888', '88888888', '88988888', '88888888', '88888888', '88888788', '88888888']);
  draw(cart, 5, 1, 8, ['88888888', '88878888', '88788888', '88877888', '88888788', '88887888', '88888788', '88888888']);
  draw(cart, 6, 1, 8, ['22222222', '22322222', '22222222', '22222232', '22222222', '23222222', '22222322', '22222222']);
  draw(cart, 7, 1, 8, ['66666666', '55555555', '55545555', '55545555', '44444444', '54555555', '54555555', '11111111']);
  draw(cart, 8, 1, 8, ['bbbbbbbb', 'bbbbbbbb', '1b1b1b1b', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa']);
  draw(cart, 9, 1, 8, ['aaaaaaaa', 'aaaaaaaa', 'aaaaabaa', 'aaaaaaaa', 'aaaaaaaa', 'aabaaaaa', 'aaaaaaaa', 'aaaaaaaa']);
  draw(cart, 10, 1, 8, ['11111111', 'cdcddcdc', 'cdcddcdc', 'cdceecdc', 'cdceecdc', 'cdcddcdc', 'cdcddcdc', '11111111']);
  draw(cart, 11, 1, 8, ['aaaaaaaa', 'abbbbbba', 'aaaaaaaa', 'aaaaaaaa', 'abbbbbba', 'aaaaaaaa', 'aaaaaaaa', 'abbbbbba']);
  draw(cart, 12, 1, 8, ['11111111', '1eeeeee1', '1e1ee1e1', '1ee11ee1', '1ee11ee1', '1e1ee1e1', '1eeeeee1', '11111111']);
  draw(cart, 13, 1, 8, ['aaaaaaaa', 'aeaaaaea', 'aaaaaaaa', 'aaafaaaa', 'aaaaaaaa', 'aaaaafaa', 'aeaaaaea', 'aaaaaaaa']);

  // a stone pillar: a lit top and a darker front
  draw(cart, 32, 1, 16, [
    '1111111111111111', '1666666666666661', '1655555555555561', '1655555555555561',
    '1655555555555561', '1655555555555561', '1655555555555561', '1666666666666661',
    '1444444444444441', '1454444444444541', '1444444444444441', '1444445444444441',
    '1444444444444441', '1454444444454441', '1444444444444441', '1111111111111111',
  ]);
  // a pedestal for an item to float over
  draw(cart, 34, 1, 16, [
    '................', '................', '................', '................',
    '................', '................', '................', '................',
    '..111111111111..', '.16666666666661.', '.15555555555551.', '..144444444441..',
    '...1455555541...', '...1455555541...', '..144444444441..', '..111111111111..',
  ]);
  // the stairs down
  draw(cart, 36, 1, 16, [
    '1111111111111111', '1eeeeeeeeeeeeee1', '1e666666666666e1', '1e6aaaaaaaaaa6e1',
    '1e6a55555555a6e1', '1e6aaaaaaaaaa6e1', '1e6aa555555aa6e1', '1e6aaaaaaaaaa6e1',
    '1e6aaa4444aaa6e1', '1e6aaaaaaaaaa6e1', '1e6aaaa44aaaa6e1', '1e6aaaaaaaaaa6e1',
    '1e6aaaaaaaaaa6e1', '1e666666666666e1', '1eeeeeeeeeeeeee1', '1111111111111111',
  ]);

  // Flag 0 = a wall: stops everything. Flag 1 = a pit: stops feet, but sparks fly over.
  flags(cart, { 6: [0], 7: [0], 10: [0], 12: [0], 8: [1], 9: [1] });
  flagBlock(cart, 32, 2, 2, [0]);
}

// ---- small pictures: the HUD and things lying about -----------------------

function smallThings(cart) {
  draw(cart, 14, 0, 8, ['.11.11..', '1441441.', '14c4441.', '1444441.', '.14441..', '..141...', '...1....', '........']);
  draw(cart, 15, 0, 8, ['.11.11..', '1ff1ff1.', '1fffff1.', '1fffff1.', '.1fff1..', '..1f1...', '...1....', '........']);
  draw(cart, 16, 0, 8, ['........', '..1111..', '.162661.', '.166651.', '.166651.', '.165551.', '..1111..', '........']);
  draw(cart, 17, 0, 8, ['.....6..', '....5...', '..1111..', '.1ffff1.', '.1f3ff1.', '.1ffff1.', '..1111..', '........']);
  draw(cart, 18, 0, 8, ['...6....', '...2....', '........', '62...26.', '........', '...2....', '...6....', '........']);
  // the warden's pot lid, drawn as if it faces right; the game turns it with rot
  draw(cart, 19, 4, 8, ['....11..', '....151.', '....1541', '....1541', '....1541', '....1541', '....151.', '....11..']);

  // a sparkpot with its fuse lit (the bomb-like tool)
  draw(cart, 38, 0, 16, [
    '................', '.........6......', '........5.6.....', '.......d........',
    '......dd........', '....111111......', '...1ffffff1.....', '..1ff3fffff1....',
    '..1f3ffffff1....', '..1ffffffff1....', '..1ffffffff1....', '..1fffffff11....',
    '...1fffff11.....', '....111111......', '................', '................',
  ]);
  // the bell of the shrine
  draw(cart, 40, 0, 16, [
    '.......11.......', '......1661......', '.....166661.....', '....16626661....',
    '....16266661....', '...1662666661...', '...1666666651...', '...1666666651...',
    '..166666666551..', '..166666665551..', '.11111111111111.', '......1dd1......',
    '......1551......', '.....1dddd1.....', '....1dddddd1....', '....11111111....',
  ]);
  // the shopkeeper: a round owl in brass colours
  const owl = canvas(16, 16);
  owl.ball(8, 9.5, 6, 5.5).ell(8, 11, 3.5, 3.5, 5);
  owl.px(3, 3, 4).px(3, 4, 4).px(4, 4, 4).mirror();           // ear tufts
  owl.ell(5.5, 7.5, 2.2, 2.2, 2).ell(10.5, 7.5, 2.2, 2.2, 2).px(5, 7, 9).px(10, 7, 9);
  owl.px(7, 9, 6).px(8, 9, 6).px(7, 10, 6).px(6, 15, 6).px(9, 15, 6).outline();
  put(cart, 42, 4, owl);
}

// ---- the lamplighter ----------------------------------------------------
//
// Hand-placed pixels this time, not shapes: a face this small needs every pixel chosen.
// A young swordsman with a big crown of spiky hair, a red scarf, one steel shoulder
// guard and a broad blade strapped across the back (its hilt peeks over a shoulder).
// The light comes from the top left, like everything else in the game: the hair is
// palest on the left, darker on the right. Slots (palette 2):
//   1 outline   2 skin   3 skin shadow   4-6 hair dark, mid, light   7-9 tunic dark, mid, light
//   a-c steel dark, mid, light   d scarf   e leather   f eyes (the lamplight in them)

const HERO = {
  front: [
    '......1..1...11.', '.....161161.1cb1', '...16655555411e1', '.1656555555441e1',
    '165555565554abcb', '.165555555541111', '..15452452451...', '..142222222241..',
    '..14212221241...', '...12f222f31....', '..1dd2223ddd1...', '..1d998888bcb1..',
    '.1b18988887ab1..', '1b12eeeeeeee21..', '1...17811781....', '....1ee1.1ee1...',
  ],
  back: [
    '.11...1..1......', '1bc1.141141.....', '1e11655555441...', '1e1665555554541.',
    'bcba655545555541', '111165555555541.', '..14555555541...', '..14555455541...',
    '...145454541....', '....13333331....', '..1ddddddddd1...', '..1bcba888891...',
    '..1288cb888921..', '..12eeeecbee21..', '....17811781b1..', '....1ee1.1ee1...',
  ],
  side: [
    '......1...1.....', '.....161.161....', '..11.16516651...', '.1661655555551..',
    '16655555555541..', '.165554552221...', '..15554542f21...', '..154543222221..',
    '...145413221....', '...1e1dd331.....', '.1bcb1ddddd1....', '..1ab199988871..',
    '.1ab1998887921..', '.1ab1eeeeeee21..', '1ab1.1781.1781..', '.1..1ee1..1eee1.',
  ],
  // curled into a ball for the dodge roll (the game spins it)
  roll: [
    '................', '................', '......1111......', '....11666511....',
    '...1655555541...', '..165555555541..', '..155565555541..', '.1555555555441..',
    '.1dddddddddd41..', '.1888888889981..', '.1788888889981..', '..17888888881...',
    '..1b7788888e1...', '...1cb77ee11....', '....111111......', '................',
  ],
};

// A walk is two pictures: the second only changes the feet, so it reuses the body.
const step2 = (rows, feet) => [...rows.slice(0, 14), ...feet];

function lamplighter(cart) {
  draw(cart, 96, 2, 16, HERO.front);
  draw(cart, 98, 2, 16, step2(HERO.front, ['1...1ee11781....', '....1111.1ee1...']));
  draw(cart, 100, 2, 16, HERO.back);
  draw(cart, 102, 2, 16, step2(HERO.back, ['....1ee11781b1..', '....1111.1ee1...']));
  draw(cart, 104, 2, 16, HERO.side);
  draw(cart, 106, 2, 16, step2(HERO.side, ['1ab1..17881.....', '.1...1eeee1.....']));
  draw(cart, 108, 2, 16, HERO.roll);
}

// ---- the creatures (16x16 each; data/enemies.json says which is which) ----

function creatures(cart) {
  let c;
  // 160 dustmote: a puff of soot with tufts and big eyes
  c = canvas(16, 16).ball(8, 9.5, 5.2, 4.6);
  c.px(4, 4, 3).px(5, 5, 3).px(8, 3, 3).px(8, 4, 3).px(11, 4, 3).px(10, 5, 3);
  c.eye(5, 8, 1, 1).eye(9, 8, 0, 1).px(6, 14, 8).px(9, 14, 8).outline();
  put(cart, 160, 3, c);

  // 162 ratchet: a gear-backed beetle with a horn
  c = canvas(16, 16).ell(8, 9.5, 6.4, 4.6, 3).ell(8, 9, 5.4, 3.6, 4).ell(6.5, 7.6, 2.4, 1.2, 5);
  for (const [x, y] of [[2, 6], [4, 4], [1, 9], [2, 12]]) c.box(x, y, 2, 2, 3);
  c.mirror().box(7, 3, 2, 4, 6).px(7, 2, 6);
  c.eye(5, 10, 1, 0).eye(9, 10, 0, 0).px(4, 14, 8).px(7, 14, 8).px(8, 14, 8).px(11, 14, 8).outline();
  put(cart, 162, 4, c);

  // 164 candle sentry: a candle stub with a face; its flame is slot 6 and 7
  c = canvas(16, 16).box(5, 8, 6, 7, 4).box(9, 8, 2, 7, 3).box(4, 14, 8, 1, 3).box(5, 7, 6, 1, 5);
  c.px(5, 9, 5).px(5, 10, 5).px(10, 9, 4).px(4, 9, 4).px(4, 10, 4).px(11, 10, 3).px(11, 11, 3);
  c.ell(8, 4.5, 2, 2.6, 7).ell(8, 5, 1.2, 1.6, 6).px(8, 1, 7).px(7, 6, 10).px(8, 7, 9);
  c.px(6, 10, 9).px(9, 10, 9).px(7, 12, 9).px(8, 12, 9).outline();
  put(cart, 164, 5, c);

  // 166 gloop: a blob of soft wax (the little ones are the same picture drawn smaller)
  c = canvas(16, 16).ball(8, 10.5, 6.4, 4.4).ell(8, 7, 3.6, 3.2, 4).ell(6.8, 5.6, 1.4, 1, 5);
  c.eye(5, 9, 1, 1).eye(9, 9, 0, 1).px(7, 12, 8).px(8, 12, 8).px(2, 13, 4).px(13, 12, 4).outline();
  put(cart, 166, 5, c);

  // 168 tin warden: a stout fellow in a helmet (the lid it carries is tile 19)
  c = canvas(16, 16).ball(8, 10.5, 5, 4.2).ell(8, 6, 4.4, 3.6, 4).box(3, 6, 10, 1, 3).ell(6.6, 4.4, 1.6, 0.9, 5);
  c.box(5, 8, 6, 2, 8).px(6, 8, 6).px(9, 8, 6).px(8, 2, 7).px(7, 2, 7).px(5, 14, 8).px(10, 14, 8).outline();
  put(cart, 168, 4, c);

  // 170 cuckoo nest: a little clock house with a round door
  c = canvas(16, 16).box(3, 7, 10, 8, 4).box(11, 7, 2, 8, 3);
  for (let i = 0; i < 6; i++) c.box(7 - i, 2 + i, 2 + i * 2, 1, i < 2 ? 5 : 3);
  c.ell(8, 11, 2.6, 2.6, 9).ell(8, 11, 1.4, 1.4, 8).px(8, 5, 6).px(7, 5, 6).box(4, 14, 8, 1, 3).outline();
  put(cart, 170, 4, c);

  // 172 blink wisp: a ghostly flame
  c = canvas(16, 16).ell(8, 9, 4.4, 5, 3).ell(8, 8.6, 3.4, 4, 4).ell(6.8, 6.6, 1.4, 1.2, 5);
  c.px(8, 2, 4).px(8, 3, 4).px(7, 3, 3).px(5, 14, 3).px(8, 14, 4).px(11, 14, 3).px(8, 15, 3);
  c.px(6, 9, 9).px(6, 10, 9).px(9, 9, 9).px(9, 10, 9).px(7, 12, 7).px(8, 12, 7).outline();
  put(cart, 172, 6, c);

  // 174 sootpot: a toad that lobs embers; eyes on top of its head
  c = canvas(16, 16).ball(8, 10.5, 6.2, 4.2).ell(4.5, 6.5, 2.4, 2.4, 4).ell(11.5, 6.5, 2.4, 2.4, 4);
  c.eye(4, 6, 1, 0).eye(10, 6, 0, 0).box(5, 11, 6, 1, 8).px(4, 10, 8).px(11, 10, 8).px(7, 12, 6).px(8, 12, 6);
  c.px(3, 14, 8).px(12, 14, 8).outline();
  put(cart, 174, 3, c);

  // 176 pendulum bob: a brass weight with one eye
  c = canvas(16, 16).ball(8, 8.5, 5.4, 5.4).ell(8, 8.5, 2.6, 2.6, 2).ell(8, 8.5, 1.2, 1.2, 9);
  c.px(7, 2, 6).px(8, 2, 6).px(3, 8, 7).px(12, 9, 7).outline();
  put(cart, 176, 4, c);

  // 178 lampmoth: pale wings with a bright spot on each
  c = canvas(16, 16).ell(4, 6.5, 3.4, 3.8, 4).ell(4.5, 11, 2.4, 2.6, 3).ell(4, 6.5, 1.2, 1.2, 6).mirror();
  c.ell(8, 8.5, 1.5, 4.2, 8).px(7, 5, 6).px(8, 5, 6).px(6, 2, 8).px(9, 2, 8).px(6, 3, 8).px(9, 3, 8).outline();
  put(cart, 178, 5, c);

  // 180 spring jack: a head on a spring in a box
  c = canvas(16, 16).box(4, 11, 8, 4, 4).box(10, 11, 2, 4, 3).box(4, 11, 8, 1, 5);
  c.line(6, 10, 9, 9, 8).line(9, 9, 6, 8, 8).line(6, 8, 9, 7, 8);
  c.ball(8, 4.5, 3.6, 3.2).px(6, 4, 9).px(9, 4, 9).px(7, 6, 6).px(8, 6, 6).px(8, 0, 6).px(7, 1, 6).px(8, 1, 6).outline();
  put(cart, 180, 3, c);
}

// ---- the bosses (32x32 each) -------------------------------------------------

function bosses(cart) {
  let c;
  // 288 the Grand Cuckoo: a big round clock bird
  c = canvas(32, 32).ell(5, 20, 3.4, 6.5, 3).ell(27, 20, 3.4, 6.5, 3);
  c.ball(16, 20, 10.5, 9.5).ball(16, 10.5, 8, 7);
  c.ell(16, 21.5, 4.4, 4.4, 8).ell(16, 21.5, 3.4, 3.4, 2).line(16, 21, 16, 19, 9).line(16, 21, 18, 22, 9);
  c.ell(12, 9.5, 2.4, 2.4, 2).ell(20, 9.5, 2.4, 2.4, 2).px(12, 10, 9).px(13, 10, 9).px(19, 10, 9).px(20, 10, 9);
  for (let i = 0; i < 4; i++) c.box(13 + i, 12 + i, 6 - i * 2, 1, 6);
  c.box(14, 2, 2, 2, 7).box(16, 1, 2, 3, 7).box(18, 2, 2, 2, 7).box(11, 30, 3, 1, 6).box(18, 30, 3, 1, 6).outline();
  put(cart, 288, 12, c);

  // 292 the Wax Regent: a tall melting candle in a crown
  c = canvas(32, 32).ell(16, 28, 12.5, 3.2, 3).box(9, 11, 14, 17, 4).box(19, 11, 4, 17, 3).ell(16, 11, 7, 2.2, 5);
  c.box(8, 13, 2, 6, 4).box(22, 14, 2, 8, 3).box(11, 26, 2, 3, 5).px(8, 19, 4).px(23, 22, 3);
  c.ell(12.5, 18, 1.6, 2.2, 9).ell(19.5, 18, 1.6, 2.2, 9).px(12, 17, 2).px(19, 17, 2).box(13, 23, 6, 1, 8).px(12, 24, 8).px(19, 24, 8);
  c.box(10, 7, 12, 3, 6);
  for (const x of [10, 15, 21]) c.box(x, 5, 1, 2, 6);
  c.px(16, 5, 6).px(13, 8, 7).px(18, 8, 7).ell(16, 2.6, 1.6, 2.4, 7).px(15, 3, 6).px(16, 3, 6).outline();
  put(cart, 292, 5, c);

  // 296 the Escapement: a great toothed wheel with one eye
  c = canvas(32, 32);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.ell(16 + Math.cos(a) * 12.6, 16 + Math.sin(a) * 12.6, 2.2, 2.2, 3); }
  c.ell(16, 16, 11.6, 11.6, 3).ell(15.6, 15.4, 10.2, 10.2, 4).ell(16, 16, 7.4, 7.4, 8).ell(16, 16, 6.2, 6.2, 5);
  c.ell(16, 16, 3.8, 3.8, 2).ell(16, 16, 1.8, 1.8, 9).px(15, 15, 10);
  c.ell(9, 9, 1.4, 1.4, 7).ell(24, 20, 1.2, 1.2, 7).ell(10, 23, 1, 1, 7).ell(11, 11, 2, 1, 5).outline();
  put(cart, 296, 4, c);

  // 300 the Hollow Hour: a sleepy moon with a clock for a face
  c = canvas(32, 32).ell(16, 16, 13.4, 13.4, 3).ell(16, 16, 12, 12, 4).ell(14.6, 14.8, 10.6, 10.6, 5);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.px(16 + Math.cos(a) * 10.4, 16 + Math.sin(a) * 10.4, 8); }
  c.line(16, 17, 16, 10, 6).line(16, 17, 21, 20, 6).px(16, 17, 2);
  c.line(9, 13, 12, 13, 9).px(10, 14, 9).px(11, 14, 9).line(20, 13, 23, 13, 9).px(21, 14, 9).px(22, 14, 9);
  c.box(14, 23, 4, 1, 9).px(13, 22, 9).px(18, 22, 9).px(8, 18, 7).px(9, 18, 7).px(23, 18, 7).px(24, 18, 7).outline();
  put(cart, 300, 14, c);
}

// ---- item icons, 8x8, in the order of ICONS below -----------------------------

// The icon for item number i (its "icon" in data/items.json) is tile 224 + i.
export const ICON_ROWS = [
  /* 0 brass nib      */ ['...11...', '..1661..', '..1661..', '.166661.', '.166161.', '..1661..', '...11...', '........'],
  /* 1 long wick      */ ['...5....', '..565...', '..565...', '...1....', '...1....', '..222...', '..222...', '..222...'],
  /* 2 quick flint    */ ['6....6..', '..6.....', '.33336..', '3333333.', '3ff3333.', '.3ff33..', '..333...', '........'],
  /* 3 fat candle     */ ['...56...', '...65...', '.222222.', '.222222.', '.2e2222.', '.2e2222.', '.2e2222.', '.eeeeee.'],
  /* 4 needle spark   */ ['......12', '.....121', '....121.', '...121..', '..121...', '.161....', '166.....', '66......'],
  /* 5 rubber ember   */ ['..4444..', '.45c444.', '45c44444', '45444444', '44444444', '44444441', '.444441.', '..4411..'],
  /* 6 forked taper   */ ['.5...5..', '.6...6..', '.2...2..', '.2...2..', '..2.2...', '...2....', '...2....', '...2....'],
  /* 7 splitting seed */ ['...7....', '..777...', '.77177..', '.77177..', '.71717..', '.7.1.7..', '7..1..7.', '........'],
  /* 8 moth compass   */ ['..1111..', '.122221.', '12242221', '12242221', '122a2221', '122a2221', '.122221.', '..1111..'],
  /* 9 tinderbox      */ ['...5....', '..565...', '..565...', '.dddddd.', '.d6666d.', '.dddddd.', '.dddddd.', '........'],
  /* 10 frost pane    */ ['99999999', '92999929', '99299299', '99922999', '99922999', '99299299', '92999929', '99999999'],
  /* 11 copper thread */ ['....99..', '...99...', '..9999..', '....99..', '...99...', '..99....', '.99.....', '........'],
  /* 12 homesick coal */ ['.11.....', '.1551...', '..1551..', '...1551.', '...1551.', '..1551..', '.1551...', '.11.....'],
  /* 13 dripping wax  */ ['...2....', '...2....', '..222...', '..222...', '.22222..', '.2e222..', '.22222..', '..222...'],
  /* 14 halo motes    */ ['..6..6..', '.6....6.', '........', '6..22..6', '6..22..6', '........', '.6....6.', '..6..6..'],
  /* 15 pendulum heart*/ ['.44.44..', '4c44444.', '4444444.', '.44444..', '..444...', '...4....', '...6....', '..666...'],
  /* 16 oiled boots   */ ['..ddd...', '..ddd...', '..ddd...', '..dddd..', '..ddddd.', '.ddddddd', '.1111111', '........'],
  /* 17 cinder cloak  */ ['..4444..', '.444444.', '.444444.', '44444444', '44544544', '4.4444.4', '...44...', '........'],
  /* 18 afterglow     */ ['........', '6.6.....', '.666....', '66266.66', '.666....', '6.6.....', '........', '........'],
  /* 19 bellows       */ ['1111....', '1dd11...', '1dddd11.', '1dddddd6', '1dddd11.', '1dd11...', '1111....', '........'],
  /* 20 gleaner purse */ ['..1..1..', '...11...', '..dddd..', '.dddddd.', '.dd66dd.', '.dd66dd.', '.dddddd.', '..dddd..'],
  /* 21 ember snack   */ ['..eeee..', '.eedeee.', 'eeeeedee', 'edeeeeee', 'eeeedeee', 'eeeeeeee', '.edeeee.', '..eeee..'],
  /* 22 powder keg    */ ['....6...', '...5....', '.dddddd.', '.111111.', '.dddddd.', '.dddddd.', '.111111.', '.dddddd.'],
  /* 23 vesper bell   */ ['...66...', '..6666..', '..6266..', '.662666.', '.666666.', '66666666', '...11...', '...66...'],
  /* 24 glass bell    */ ['...99...', '..9999..', '..9299..', '.992999.', '.999999.', '99999999', '...11...', '...99...'],
  /* 25 spite thistle */ ['.b.b.b..', '..bbb...', '.bbbbb..', '..bbb...', '...7....', '..77....', '...77...', '...7....'],
  /* 26 lucky cog     */ ['.6.66.6.', '.666666.', '66611666', '.61..16.', '.61..16.', '66611666', '.666666.', '.6.66.6.'],
  /* 27 rear lantern  */ ['..1111..', '...11...', '..1661..', '.165561.', '.165561.', '.165561.', '..1111..', '........'],
  /* 28 bomb satchel  */ ['..1111..', '.1....1.', '.dddddd.', 'dddddddd', 'dd1ff1dd', 'dd1ff1dd', 'dddddddd', '.dddddd.'],
  /* 29 pocket sun    */ ['6..6..6.', '.6.6.6..', '..666...', '6662666.', '..666...', '.6.6.6..', '6..6..6.', '........'],
  /* 30 windup key    */ ['.66.66..', '6..6..6.', '.66.66..', '...6....', '...6....', '...66...', '...6....', '...66...'],
  /* 31 tin kettle    */ ['........', '...33...', '..3333.3', '.3333333', '3333333.', '3323333.', '.33333..', '........'],
  /* 32 moth jar      */ ['..dddd..', '..1111..', '.1....1.', '.1.2c.1.', '.1c2..1.', '.1..2c1.', '.1....1.', '..1111..'],
  /* 33 not found yet */ ['........', '..ffff..', '.f...ff.', '....ff..', '...ff...', '........', '...ff...', '........'],
  /* 34 static wool   */ ['..2222..', '.222222.', '22222222', '22292222', '22229222', '.222222.', '..2222.9', '......9.'],
];

/** Put all the colours and pictures of the game into the project. */
export function addArt(cart) {
  for (const [p, hexes] of Object.entries(PALETTES)) palette(cart, Number(p), hexes);
  roomTiles(cart);
  smallThings(cart);
  lamplighter(cart);
  creatures(cart);
  bosses(cart);
  ICON_ROWS.forEach((rows, i) => draw(cart, 224 + i, 0, 8, rows));
}
