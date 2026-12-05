// =====================================================================
//  hollowlight-art.js: the colours and pictures of "Hollowlight"
// ---------------------------------------------------------------------
//  Small things (room tiles, hearts, item icons) are typed out as rows
//  of characters, like the other examples. So are the lamplighter, the
//  creatures and the bosses: at 16x16 a face is a handful of pixels, so
//  every one of them is chosen by hand, with one dark outline and one
//  light (from the top left) for the whole game. Only the shopkeeper owl
//  is still DRAWN BY CODE from a few ovals on a little scratch canvas,
//  to show that can be done too.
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

// ---- a scratch canvas for drawing from shapes (the shopkeeper owl uses it) ----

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
//
// Hand-placed pixels, like the lamplighter: the same dark outline and the same light from the
// top left (palest pixels up and to the left, the body's dark shade down and to the right).
// Every creature palette uses its slots the same way, so any creature can wear any of them
// (and the all-white hit flash, the orange tell and the icy freeze):
//   1 outline   2 eye white   3 body dark   4 body   5 body light   6 bright bit   7 second bit
//   8 darkest   9 pupil   a shine
// Creatures face right; the game mirrors them to face left.

function creatures(cart) {
  // 160 dustmote: a puff of soot with three tufts, big eyes and little feet
  draw(cart, 160, 3, 16, [
    '................', '......1...1.....', '.....151.141....', '...1155114411...',
    '..155a55544441..', '.15555555444431.', '.15555544444431.', '155552244224431.',
    '155542944294431.', '.144429442944331', '.14444444444331.', '.14444488443331.',
    '..134444433331..', '...1133333311...', '....18111181....', '.....1....1.....',
  ]);
  // 162 ratchet: a beetle whose back is a gear, a bright horn up the middle, fangs below
  draw(cart, 162, 4, 16, [
    '................', '...11..11..11...', '..155116511441..', '.15555165144441.',
    '155a541651444331', '1555441651444331', '.15444165144331.', '1544431651343331',
    '1444111651113331', '.13144444433131.', '.13142244223131.', '..114294492311..',
    '.18133388333181.', '181.16111161.181', '11...1....1...11', '................',
  ]);
  // 164 candle sentry: a stub of candle with sleepy-stern eyes on a dish; the flame is slots 6, 7 and a
  draw(cart, 164, 5, 16, [
    '........1.......', '.......171......', '.......1761.....', '......17661.....',
    '.....176a661....', '.....16aaa61....', '......16a61.....', '...1111191111...',
    '...15a5545541...', '...1544444431...', '...1588448831...', '...1429442931...',
    '...1444884331...', '...1444433331...', '.15333333333381.', '..111111111111..',
  ]);
  // 166 gloop: a soft blob of wax with drips at its foot (the little ones are this picture drawn smaller)
  draw(cart, 166, 5, 16, [
    '................', '................', '................', '......1111......',
    '....11a55411....', '...15a5544441...', '..155554444441..', '.15554444444431.',
    '.15442244224431.', '1444429442944331', '1444444884443331', '1444444444433331',
    '1344444443333381', '.13333333333881.', '..131111311181..', '...1....1...1...',
  ]);
  // 168 tin warden: a tin bucket for a helmet, eyes glowing in the visor slit, stubby arms
  // (the pot lid it carries is tile 19, drawn on its own)
  draw(cart, 168, 4, 16, [
    '.......11.......', '......1771......', '...1111711111...', '...1565554431...',
    '...1555544431...', '...1588868681...', '...1588868681...', '...1544444431...',
    '..155444443331..', '...1888888881...', '.15544444443331.', '1584447444333831',
    '1484444444333831', '.11344443333311.', '...1881111881...', '...1111..1111...',
  ]);
  // 170 cuckoo nest: a little clock house; something peers out of its round door
  draw(cart, 170, 4, 16, [
    '.......11.......', '......1431......', '.....144381.....', '....14443881....',
    '...1444438881...', '..144443388881..', '.11111111111111.', '..133333333381..',
    '..155444444431..', '..154489984431..', '..154892928431..', '..154899998431..',
    '..144488884431..', '..134666666331..', '.18888888888881.', '..111111111111..',
  ]);
  // 172 blink wisp: a ghostly flame with a flicking tip, hollow eyes and trailing wisps
  draw(cart, 172, 6, 16, [
    '.........1......', '........151.....', '.......1541.....', '......155441....',
    '....15654441....', '...1566544431...', '...1555444431...', '...14a944a931...',
    '...1499449931...', '...1474884731...', '...1444444331...', '...1344443331...',
    '....13433431....', '...1311331131...', '..181..131..181.', '..1.....1....1..',
  ]);
  // 174 sootpot: a toad with eyes on top of its head and a glowing stove door in its belly
  draw(cart, 174, 3, 16, [
    '................', '................', '..1111....1111..', '.155541..154441.',
    '.15294111142941.', '1552945544429431', '1555444444444431', '1544444444444331',
    '1448888888888831', '1344444444444331', '1344488888443331', '.13448767843331.',
    '.13348888833331.', '.18811111111881.', '.1111......1111.', '................',
  ]);
  // 176 pendulum bob: a brass weight on a ring with one big eye (the Escapement swings it too)
  draw(cart, 176, 4, 16, [
    '.......11.......', '......1661......', '......1531......', '....11154111....',
    '...1665554441...', '..165444444431..', '.16544422224431.', '.1644222a924331.',
    '.17442229924371.', '.15442222224331.', '.14444222243331.', '.14444444333381.',
    '..134444333381..', '...1333333881...', '....11111111....', '................',
  ]);
  // 178 lampmoth: pale wings with bright spots, a furry body and feathery feelers
  draw(cart, 178, 5, 16, [
    '....1......1....', '.....1....1.....', '.111..1111..111.', '1a55118888115541',
    '1555512882155441', '1566543883456641', '1577543883447731', '1455443883444431',
    '.13443388334431.', '..111138831111..', '..154438834441..', '..147438834731..',
    '..144318813431..', '...131.11.131...', '................', '................',
  ]);
  // 180 spring jack: a grinning head in a floppy cap, on a spring, in a box
  draw(cart, 180, 3, 16, [
    '...........11...', '..........1661..', '.......111771...', '....117777771...',
    '..117777777771..', '..166666666631..', '..155295542931..', '..148222222831..',
    '...1488888831...', '....13333331....', '.....155551.....', '.11111333311111.',
    '.18888555588881.', '.15555555555531.', '.14446444464331.', '.11111111111111.',
  ]);
}

// ---- the bosses (32x32 each) -------------------------------------------------
//
// Drawn the same way, with the same slots, each in its own palette.

function bosses(cart) {
  // 288 the Grand Cuckoo: a fat, cross clock bird with a red comb, a clock on its belly and folded wings
  draw(cart, 288, 12, 32, [
    '............11.11.11............',
    '...........1771771771...........',
    '............177777771...........',
    '...........1147777311...........',
    '..........145544444431..........',
    '.........15555554444331.........',
    '........1488555544448831........',
    '.......144228855448822331.......',
    '.......144229955449922331.......',
    '.......144422166651224331.......',
    '.......144444166551444331.......',
    '.......134444416514443331.......',
    '....111134444441144433331111....',
    '...15544134554333344433144331...',
    '..1555443555554444444384443331..',
    '..1555443558888884444384443331..',
    '.155544435822a22222843844333331.',
    '.154444338222922222283843333381.',
    '.133554338222922222283833443381.',
    '.155444338822929222883834433381.',
    '.144443338222792222283833333881.',
    '.133544338222222222283833443381.',
    '.154443338222222222283834333881.',
    '.144433335822282222843833338881.',
    '..1344333458888884433383343381..',
    '..1333333444444444333388888881..',
    '...13131314444444333338181811...',
    '....1.1.1133333333333331.1.1....',
    '.........11333333333311.........',
    '..........11611116111...........',
    '..........16661116661...........',
    '..........11111.11111...........',
  ]);
  // 292 the Wax Regent: a tall melting candle with a crown and a haughty face, standing in its own puddle
  draw(cart, 292, 5, 32, [
    '...............11...............',
    '..............1771..............',
    '.............176671.............',
    '............1766a671............',
    '........1...176aa671...1........',
    '.......1a1...16aa61...171.......',
    '.......1a611..1991..11671.......',
    '.......1a66a6119911666771.......',
    '.......1aa666676666766771.......',
    '.......1a6666666666667771.......',
    '......11533335333343333311......',
    '.......154554544443433331.......',
    '.......154554444444433331.......',
    '.......154888844448888331.......',
    '.......144522244442223331.......',
    '.......144529245442923331.......',
    '.......114544445444433331.......',
    '........14554445444433381.......',
    '........14554443444433381.......',
    '........14554444444433311.......',
    '........1455488888843331........',
    '........1455844444483331........',
    '........1455444444443331........',
    '.....1114455444444443333111.....',
    '...11455445544444444333333311...',
    '..1455554455444444443333333331..',
    '.14a555443333333333333344333331.',
    '.154444444444444444444444443331.',
    '.133444444444444444444444433331.',
    '..1133333444444444444433333311..',
    '....111133333333333333331111....',
    '........1111111111111111........',
  ]);
  // 296 the Escapement: a great toothed wheel, four spokes and one teal eye under a heavy brass lid
  draw(cart, 296, 4, 32, [
    '..............1111..............',
    '.............155551.............',
    '.............155551.............',
    '.......1111.11555511.1111.......',
    '......15555144444443144441......',
    '......15554444444444334441......',
    '......15444564444446433341......',
    '......14555555588444443331......',
    '.....1455555888458884443331.....',
    '..1111565588888458888843631111..',
    '.155545558888884588888843333331.',
    '.155545558888455444388843333331.',
    '.155444588884555444338883333331.',
    '.155444588845111111133883333331.',
    '..1144448884227a99722388333311..',
    '...14448555422799972233383831...',
    '...14648444422779772233383331...',
    '..1144448883422777223388333311..',
    '.155344488833422222338883333331.',
    '.155344488884333333388883333331.',
    '.155534448888334433888833333331.',
    '.155533448888883388888833333331.',
    '..1111363488888338888833831111..',
    '.....1333334888338883333331.....',
    '......13333333388333333331......',
    '......14333383333338333331......',
    '......14443333333333333331......',
    '......14444133333333133331......',
    '.......1111.11333311.1111.......',
    '.............133331.............',
    '.............133331.............',
    '..............1111..............',
  ]);
  // 300 the Hollow Hour: a sleeping moon in a striped nightcap, with a clock for a face
  draw(cart, 300, 14, 32, [
    '................................',
    '.................11111..........',
    '...........111111772271.........',
    '.........1177722777227711.......',
    '.......1122777227772277721......',
    '......17722777227772277721......',
    '.....1777227772277722777221.....',
    '.....17772277722777227772271....',
    '....12a22a222a22a222a22a22771...',
    '....1222222222222222222222771...',
    '.....1242552544244244233127771..',
    '.....1455585555444448433327771..',
    '....145555555554444644433376661.',
    '....14555555555544644443336a6661',
    '...14458555555564464444483666661',
    '...14455555555564644444433666661',
    '..14445555555556464444443336661.',
    '..1444459555954664449444933311..',
    '..144444499954464444499933331...',
    '..144844444444424444444438331...',
    '..144447744444444444444377331...',
    '..134444444444444444444333331...',
    '..134444444444499444443333331...',
    '...1344444444449944444333331....',
    '...1334844444444444443338331....',
    '....13344444444444433333331.....',
    '....13333444444443333333331.....',
    '.....133333333333333333331......',
    '......1333833333333383331.......',
    '.......13333333833333331........',
    '........113333333333311.........',
    '..........11133333111...........',
  ]);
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
