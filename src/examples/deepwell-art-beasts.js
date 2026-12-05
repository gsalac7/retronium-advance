// =====================================================================
//  deepwell-art-beasts.js: Wren, the nine creatures and the three bosses
// ---------------------------------------------------------------------
//  Wren is typed by hand, one character per pixel, and put together
//  from parts (a head-and-cloak "top" and a pair of legs) so thirteen
//  pictures need only a few dozen typed rows.
//
//  The creatures are built from ovals on the drawing board of
//  deepwell-art.js. They all use the same slots (1 outline, 2-4 dark to
//  light, 5 eye white, 6 pupil, 7 the warning colour) so any creature
//  can be drawn in any of the three creature palettes.
//
//  Wren's pictures (16x16, from tile 192, two tiles apart):
//    0 idle  1 idle (breathing)  2-5 run  6 jump  7 fall
//    8 attack (ladle out)  9 attack (follow through)  10-11 climb
//  Creatures (from tile 320): kind k uses pictures 2k and 2k+1:
//    0 mossling 1 snapper 2 drip 3 lampfly 4 spitter 5 pike
//    6 emberhog 7 cinder 8 wisp
//  Bosses (32x32, from tile 448): 0-1 Mossback, 2-3 Old Pincer,
//    4-5 the Stopper.
// =====================================================================

import { art, anim } from './util.js';
import { T, board } from './deepwell-art.js';

const BLANK = '................';
const TOP = [
  BLANK,
  '......1111......',
  '.....144441.....',
  '....14444441....',
  '..111555555111..',
  '.14444444444441.',
  '..111111111111..',
  '...12222122121..',
  '...12222122121..',
  '...13222222231..',
  '...1cccccccc1...',
  '..1667666661....',
  '..1666766661....',
  '...17666671.....',
];
// seen from behind, hands up on the vine
const BACK = [...TOP.slice(0, 7), '..21bbbbbbbbb12.', '..11bbbbbbbbb11.', '...1bbbbbbbbb1..', '...1cccccccc1...', '...16666666c1...', '...1666666661...', '...17666671.....'];
const withRow = (rows, i, row) => rows.map((r, k) => (k === i ? row : r));
const LEGS = {
  stand: ['...1b1..1b1.....', '...111..111.....'],
  stride: ['..1b1....1b1....', '..11.....111....'],
  pass: ['....1b11b1......', '....111111......'],
  tuck: ['...1b1.1b1......', '....1...1.......'],
  hang: ['..1b1....1b1....', '..1b1....1b1....'],
  climbA: ['...1b1..1b1.....', '...111..........'],
  climbB: ['...1b1..1b1.....', '........111.....'],
};
const low = (top) => [BLANK, ...top.slice(0, 13)];             // the whole top one pixel lower: a little bob

function hero(cart) {
  const frames = [
    [...TOP, ...LEGS.stand], [...low(TOP), ...LEGS.stand],
    [...TOP, ...LEGS.stride], [...low(TOP), ...LEGS.pass], [...TOP, ...LEGS.stride.map((r) => r.replace('1b1....1b1', '1b1...1b1.'))], [...low(TOP), ...LEGS.pass],
    [...TOP, ...LEGS.tuck], [...TOP, ...LEGS.hang],
    [...withRow(TOP, 11, '..166766666299a.'), ...LEGS.stride], [...withRow(TOP, 12, '..166676666299a.'), ...LEGS.stand],
    [...BACK, ...LEGS.climbA], [...BACK, ...LEGS.climbB],
  ];
  frames.forEach((rows, i) => {
    rows.forEach((r, k) => { if (r.length !== 16) throw new Error('deepwell: hero picture ' + i + ' row ' + k + ' is ' + r.length + ' wide'); });
    art(cart, T.HERO + i * 2, 2, rows);
  });
  const at = (i) => T.HERO + i * 2;
  anim(cart, 'wren idle', 2, 2, [at(0), at(1)], 30);
  anim(cart, 'wren run', 2, 2, [at(2), at(3), at(4), at(5)], 6);
  anim(cart, 'wren climb', 2, 2, [at(10), at(11)], 10);
}

export const beastTile = (f) => T.BEAST + (f % 16) * 2 + Math.floor(f / 16) * 64;

function beasts(cart) {
  const put = (f, pal, b) => b.outline(1).put(cart, beastTile(f), pal);
  const eyes = (b, x1, x2, y) => b.px(x1, y, 5).px(x1, y + 1, 6).px(x2, y, 5).px(x2, y + 1, 6);
  const dark = (b, from) => b.fn((x, y, v) => (y >= from && v === 3 ? 2 : undefined));

  // 0 mossling: a blob that walks
  put(0, 3, eyes(dark(board(16, 16).ell(7.5, 11, 6, 4.6, 3).ell(6, 9, 3, 1.4, 4), 14), 5, 10, 10));
  put(1, 3, eyes(dark(board(16, 16).ell(7.5, 12, 7, 3.6, 3).ell(6, 10.5, 3.5, 1.2, 4), 14), 5, 10, 11));
  // 1 snapper: all mouth; the second picture is the mouth wide open (its warning)
  const snap = (open) => { const b = board(16, 16).ell(7.5, 10.5, 6.5, 5, 3).ell(4.5, 5, 2.2, 2.2, 3).ell(10.5, 5, 2.2, 2.2, 3); b.rect(3, open ? 8 : 10, 10, open ? 5 : 2, open ? 7 : 6); for (let x = 3; x < 13; x += 2) b.px(x, open ? 8 : 10, 5).px(x + 1, open ? 12 : 11, 5); return eyes(b, 4, 10, 4); };
  put(2, 3, snap(false)); put(3, 3, snap(true));
  // 2 drip: hangs from ceilings
  const drip = (rx, ry) => eyes(board(16, 16).fn((x, y) => (y < 9 && Math.abs(x - 7.5) < (y - 0.5) * 0.45 ? 3 : undefined)).ell(7.5, 10, rx, ry, 3).ell(6, 8.5, 1.5, 1.5, 4), 6, 9, 10);
  put(4, 5, drip(4, 4.6)); put(5, 5, drip(3, 5.5));
  // 3 lampfly: wings up, wings down
  const fly = (wy) => board(16, 16).ell(3, wy, 3, 1.8, 5).ell(12, wy, 3, 1.8, 5).ell(7.5, 8.5, 3, 3.4, 3).ell(7.5, 12, 2.2, 2.2, 8).px(6, 8, 6).px(9, 8, 6).px(7, 6, 4);
  put(6, 3, fly(5)); put(7, 3, fly(9));
  // 4 spitter: a plant with a mouth; it swells before it spits
  const spit = (big) => board(16, 16).rect(7, 9, 2, 7, 2).ell(4, 14.5, 3, 1.3, 3).ell(11, 14.5, 3, 1.3, 3).ell(7.5, 6, big ? 6 : 5, big ? 5.4 : 4.5, big ? 4 : 3).ell(7.5, 6.5, 2.2, 2.2, big ? 7 : 6).px(5, 3, 4).px(4, 4, 4);
  put(8, 3, spit(false)); put(9, 3, spit(true));
  // 5 pike: faces right, leaps out of water
  const pike = (tail) => board(16, 16).fn((x, y) => (x < 5 && Math.abs(y - 8 - tail) < (5 - x) * 0.9 + 0.5 ? 2 : undefined)).ell(8.5, 8, 6, 3.4, 3).ell(8.5, 9.5, 4.5, 1.4, 4).px(12, 7, 5).px(13, 7, 6).px(14, 9, 5).px(13, 10, 5).px(8, 4, 2).px(9, 4, 2).px(9, 3, 2);
  put(10, 5, pike(0)); put(11, 5, pike(1));
  // 6 emberhog: faces right, charges
  const hog = (step) => { const b = board(16, 16).ell(6.5, 9.5, 6, 4.4, 3).ell(11.5, 10, 3.4, 3.2, 3).ell(5.5, 8, 3.5, 1.5, 4).rect(2 + step, 13, 2, 3, 2).rect(9 - step, 13, 2, 3, 2).px(12, 9, 7).px(15, 10, 10).px(15, 11, 10).px(13, 12, 5).px(14, 13, 5); for (let x = 2; x < 10; x += 2) b.px(x, 4 + (x % 4 ? 0 : 1), 4); return b; };
  put(12, 4, hog(0)); put(13, 4, hog(1));
  // 7 cinder: a hopping coal
  const cinder = (lean) => board(16, 16).fn((x, y) => (y < 7 && Math.abs(x - 7.5 - lean * (7 - y) * 0.3) < (y - 0.5) * 0.55 ? 3 : undefined)).ell(7.5, 9.5, 5, 5, 3).ell(7.5, 10.5, 3.2, 3.2, 4).ell(7.5, 11, 1.6, 1.6, 7).px(5, 8, 6).px(10, 8, 6);
  put(14, 4, cinder(1)); put(15, 4, cinder(-1));
  // 8 wisp: drifts through walls
  const wisp = (k) => board(16, 16).ell(7.5, 6.5, 5, 5, 3).rect(3, 7, 10, 6, 3).fn((x, y) => (y > 12 && y < 15 && (x + k) % 4 < 2 && x > 2 && x < 13 ? 3 : undefined)).ell(6, 4.5, 2, 1.4, 4).rect(5, 7, 2, 3, 6).rect(9, 7, 2, 3, 6);
  put(16, 5, wisp(0)); put(17, 5, wisp(2));
}

function bosses(cart) {
  const put = (i, pal, b) => b.outline(1).put(cart, T.BOSS + i * 4, pal);
  // Mossback: a toad as big as a doorway. Picture 2 is the crouch before a leap.
  const toad = (crouch) => {
    const d = crouch ? 3 : 0;
    const b = board(32, 32).ell(15.5, 21 + d * 0.6, 14 + d * 0.4, 10 - d * 0.7, 3).ell(15.5, 25, 9, 5.5, 4).ell(4, 30, 4, 1.8, 2).ell(27, 30, 4, 1.8, 2)
      .ell(8, 10 + d, 4.6, 4.6, 3).ell(23, 10 + d, 4.6, 4.6, 3).ell(8, 10 + d, 2.6, 2.6, 5).ell(23, 10 + d, 2.6, 2.6, 5).rect(8, 9 + d, 2, 3, 6).rect(22, 9 + d, 2, 3, 6);
    b.fn((x, y, v) => (y === 20 + (crouch ? 1 : 0) && Math.abs(x - 15.5) < 10 ? (crouch ? 7 : 2) : (hashish(x, y) && v === 3 && y > 13 ? 2 : undefined)));
    return b;
  };
  const hashish = (x, y) => (x * 7 + y * 13) % 31 === 0;
  put(0, 3, toad(false)); put(1, 3, toad(true));
  // Old Pincer: a crab that runs from wall to wall. Picture 2 has the claws up.
  const crab = (up) => board(32, 32).rect(6, 25, 2, 6, 2).rect(11, 26, 2, 5, 2).rect(19, 26, 2, 5, 2).rect(24, 25, 2, 6, 2)
    .rect(10, 6, 2, 8, 2).rect(20, 6, 2, 8, 2).ell(3.5, up ? 9 : 17, 3.5, 4.6, up ? 7 : 9).ell(27.5, up ? 9 : 17, 3.5, 4.6, up ? 7 : 9)
    .ell(15.5, 19, 12, 8, 3).ell(12, 15, 6, 2.6, 4).ell(11, 5, 2.4, 2.4, 5).ell(21, 5, 2.4, 2.4, 5).rect(11, 4, 2, 3, 6).rect(20, 4, 2, 3, 6)
    .fn((x, y, v) => (y === 23 && Math.abs(x - 15.5) < 6 && v === 3 ? 2 : undefined));
  put(2, 5, crab(false)); put(3, 5, crab(true));
  // The Stopper: the stone that plugs the spring. The crystal on top is the only soft part.
  const stop = (awake) => board(32, 32).fn((x, y) => (y < 9 && y > 0 && Math.abs(x - 15.5) < y * 0.55 ? (x < 15 ? 10 : 7) : undefined))
    .rect(4, 9, 24, 21, 3).rect(5, 10, 22, 2, 4).rect(4, 27, 24, 3, 2).rect(8, 15, 5, awake ? 4 : 1, awake ? 7 : 6).rect(19, 15, 5, awake ? 4 : 1, awake ? 7 : 6)
    .rect(10, 22, 12, 3, 6).fn((x, y, v) => (y === 22 && x > 9 && x < 22 && x % 3 === 0 ? 5 : (x * 5 + y * 11) % 37 === 0 && v === 3 ? 8 : undefined));
  put(4, 4, stop(true)); put(5, 4, stop(false));
}

export function addBeasts(cart) {
  hero(cart);
  beasts(cart);
  bosses(cart);
}
