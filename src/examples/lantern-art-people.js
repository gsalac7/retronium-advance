// =====================================================================
//  lantern-art-people.js: the hero, villagers, monsters and portraits
// ---------------------------------------------------------------------
//  Characters are 16x24 pixels: 2 tiles wide, 3 tall. The tile table is
//  at the top of lantern-art.js.
//
//  Two tricks keep the amount of drawing small:
//   - A walk frame is the standing picture with different LEGS, so each
//     direction is one body plus three sets of legs.
//   - Portraits and battle sprites are the small sprites doubled in size
//     and smoothed (see scale2x below). In your own game you would draw
//     these by hand in the ART tab; this gets a consistent look quickly.
// =====================================================================

import { anim } from './util.js';
import { PAL, draw } from './lantern-art.js';

const EMPTY = '................';

// ---- Wren, the hero (palette 3) ----
// 1 outline, 2-3 hair, 4-5 skin, 6-8 tunic, 9 scarf, a boots and belt, b eye white, c trousers, d buckle
const FRONT = [
  EMPTY,
  '.....111111.....', '...1133333311...', '..133333333331..', '.13333333333331.', '.13332333323331.',
  '.13325555552331.', '.1325b1551b5231.', '.1245b1551b5421.', '..145555555541..', '...1455445541...',
  '....19999991....', '...1999999991...', '..178899998871..', '..177777777771..', '..157777777751..',
  '..15aaaadaaa51..', '..116777777611..', '...1677777761...',
];
const BACK = [
  EMPTY,
  '.....111111.....', '...1133333311...', '..133333333331..', '.13333333333331.', '.13333323333331.',
  '.13323333332331.', '.13333333333331.', '.12333333333321.', '..123333333321..', '...1223333221...',
  '....19999991....', '...1999999991...', '..177799997771..', '..177777997771..', '..157777997751..',
  '..15aaaaaaaa51..', '..116777777611..', '...1677777761...',
];
const SIDE = [
  EMPTY,
  '....1111111.....', '..11333333311...', '.1333333333331..', '.13333333333331.', '.13333332333331.',
  '.13333325555531.', '.1333325551b51..', '.1233245551b51..', '..122445555551..', '...1224555541...',
  '....19999991....', '...1999999991...', '...1789999871...', '...1777777771...', '...1777557771...',
  '...1aaa55aaa1...', '...1677777761...', '...1677777761...',
];
const LEGS = ['....1cc11cc1....', '....1cc11cc1....', '....1aa11aa1....', '...1aaa11aaa1...', '...1111..1111...'];
const LEGS_STEP = ['....1cc11cc1....', '....1cc11aa1....', '....1aa11111....', '...1aaa1........', '...1111.........'];
const SIDE_LEGS = ['....1cccccc1....', '.....1cccc1.....', '.....1aaaa1.....', '.....1aaaaa1....', '.....1111111....'];
const SIDE_STRIDE = ['....1cccccc1....', '...1cc1..1cc1...', '..1aa1....1aa1..', '..1aaa1...1aaa1.', '..1111....11111.'];
const SIDE_PASS = ['....1cccccc1....', '.....1cccc1.....', '.....1caaa1.....', '......1aaa1.....', '......11111.....'];
const mirror = (rows) => rows.map((r) => [...r].reverse().join(''));

// ---- villagers (palette 4) ----
// 1 outline, 2-3 skin, 4-5 grey hair, 6 brown, 7 black, 8-9 purple, a-b green, c orange, d yellow, e red, f white
const MARA = [
  '......1111......', '.....144441.....', '....14455441....', '...1444444441...', '..144444444441..', '..144544445441..',
  '..145333333541..', '..143133331341..', '..143333333341..', '...1332332331...', '....13333331....', '...1dddddddd1...',
  '..199999999991..', '.19989999998991.', '.13989999998931.', '.11899999999811.', '..189999999981..', '..189999999981..',
  '..189999999981..', '..189999999981..', '.18999999999981.', '.18999999999981.', '.18888888888881.', '..111111111111..',
];
const JUN = [
  EMPTY, EMPTY, EMPTY, EMPTY, EMPTY,
  '.....111111.....', '...1166666611...', '..166666666661..', '..166666666661..', '..166366663661..', '..163333333361..',
  '..163133331361..', '..123333333321..', '...1233223321...', '....11333311....', '...1bbbbbbbb1...', '..13bbbbbbbb31..',
  '..13abbbbbba31..', '...1abbbbbba1...', '...1cccccccc1...', '....1cc11cc1....', '....13311331....', '...1666116661...',
  '...1111..1111...',
];
const OTTO = [
  EMPTY,
  '.....111111.....', '....1dddddd1....', '...1dddddddd1...', '...1cccccccc1...', '.11dddddddddd11.', '1dddddddddddddd1',
  '.11133333333111.', '..133133331331..', '..133333333331..', '..163666666361..', '...1666666661...', '....16666661....',
  '...1cffffffc1...', '..1ccffffffcc1..', '..13cffffffc31..', '..13cccccccc31..', '...1cccccccc1...', '...1555555551...',
  '....15511551....', '....15511551....', '....16611661....', '...1666116661...', '...1111..1111...',
];
const PIM = [
  EMPTY,
  '.....111111.....', '...1177777711...', '..177777777771..', '.17777777777771.', '.17773777737771.', '.17733333333771.',
  '.17731333313771.', '.17233333333271.', '.17123333332171.', '...1123333211...', '....1eeeeee1....', '...1eeffffee1...',
  '..1eeffffffee1..', '..13effffffe31..', '..13effffffe31..', '...1effffffe1...', '...1effffffe1...', '...1eeffffee1...',
  '...1eeeeeeee1...', '..1eeeeeeeeee1..', '..1eeeeeeeeee1..', '...1111111111...', '....161..161....',
];

// ---- monsters (palette 5), drawn 16x16 ----
const BRAMBLE = [
  EMPTY,
  '...5.......5....', '..151.1111.151..', '...1113333111...', '..133344443331..', '.13344444444331.', '5134444444444315',
  '1334114444114331', '1334771447714331', '1333781441873331', '.13333333333331.', '.13231111113231.', '5123313113133215',
  '.12223333332221.', '..122222222221..', '...1111111111...',
];
const MOTH = [
  '......1..1......', '.11...1..1...11.', '1aa1...11...1aa1', '1aba1.1cc1.1aba1', '1abba17cc71abba1', '1abdba1cc1abdba1',
  '1abbba1991abbba1', '.1abba1991abba1.', '.1aaaa1991aaaa1.', '..19aa1991aa91..', '..1999a11a9991..', '...1999119991...',
  '...1991..1991...', '....11....11....', EMPTY, EMPTY,
];

/**
 * Double a picture's size and smooth the staircase edges ("Scale2x").
 * Each pixel becomes four; a corner copies its two neighbours when they match
 * each other, which turns blocky diagonals into clean ones.
 */
function scale2x(rows) {
  const h = rows.length, w = rows[0].length;
  const at = (x, y) => rows[Math.min(h - 1, Math.max(0, y))][Math.min(w - 1, Math.max(0, x))];
  const out = [];
  for (let y = 0; y < h; y++) {
    let top = '', bottom = '';
    for (let x = 0; x < w; x++) {
      const p = at(x, y), up = at(x, y - 1), right = at(x + 1, y), left = at(x - 1, y), down = at(x, y + 1);
      top += (left === up && left !== down && up !== right ? up : p) + (up === right && up !== left && right !== down ? right : p);
      bottom += (down === left && down !== right && left !== up ? left : p) + (right === down && right !== up && down !== left ? down : p);
    }
    out.push(top, bottom);
  }
  return out;
}

// A portrait: 16 rows of a sprite (its head and shoulders), doubled, on a plain backdrop.
const portrait = (rows, from, backdrop) => scale2x(rows.slice(from, from + 16)).map((r) => r.replaceAll('.', backdrop));
// The second frame of a villager's idle "breathing": the head sinks one pixel.
const breathe = (rows) => [EMPTY, ...rows.slice(0, 13), ...rows.slice(14)];

export function addPeople(cart) {
  const H = PAL.HERO, F = PAL.FOLK, E = PAL.FOE;
  const frames = [
    [...FRONT, ...LEGS], [...FRONT, ...LEGS_STEP], [...FRONT, ...mirror(LEGS_STEP)],
    [...BACK, ...LEGS], [...BACK, ...LEGS_STEP], [...BACK, ...mirror(LEGS_STEP)],
    [...SIDE, ...SIDE_LEGS], [...SIDE, ...SIDE_STRIDE], [...SIDE, ...SIDE_PASS],
  ];
  frames.forEach((rows, i) => draw(cart, 192 + i * 2, H, rows, `hero frame ${i}`));
  // frame 0 of each walk is the standing picture, so { frame: 0 } shows the hero at rest
  anim(cart, 'hero down', 2, 3, [192, 194, 192, 196], 8);
  anim(cart, 'hero up', 2, 3, [198, 200, 198, 202], 8);
  anim(cart, 'hero side', 2, 3, [204, 206, 204, 208], 8);

  [MARA, JUN, OTTO, PIM].forEach((rows, i) => {
    draw(cart, 288 + i * 4, F, rows, `villager ${i}`);
    draw(cart, 290 + i * 4, F, breathe(rows), `villager ${i} breathing`);
  });
  // the Bramble that waits on the road is the same 16x16 monster in a 16x24 box
  const brambleSmall = [...new Array(8).fill(EMPTY), ...BRAMBLE];
  draw(cart, 304, E, brambleSmall, 'bramble on the road');
  draw(cart, 306, E, [EMPTY, ...brambleSmall.slice(0, 23)], 'bramble on the road 2');

  draw(cart, 384, F, portrait(MARA, 0, 'a'), 'Mara portrait');
  draw(cart, 388, F, portrait(JUN, 5, '8'), 'Jun portrait');
  draw(cart, 392, F, portrait(OTTO, 1, 'a'), 'Otto portrait');
  draw(cart, 396, F, portrait(PIM, 1, '8'), 'Pim portrait');
  draw(cart, 400, H, portrait(frames[0], 1, 'c'), 'Wren portrait');

  draw(cart, 512, E, scale2x(BRAMBLE), 'Bramble');
  draw(cart, 516, E, scale2x(MOTH), 'Gloom Moth');
  draw(cart, 520, H, scale2x(frames[6]), 'Wren ready');
  draw(cart, 524, H, scale2x(frames[7]), 'Wren striking');
}
