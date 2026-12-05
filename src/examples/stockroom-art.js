// =====================================================================
//  stockroom-art.js: colours and pictures for the "Tuck Away" example
// ---------------------------------------------------------------------
//  Everything here could be drawn by hand in the ART tab; it is written
//  as text so the example can live in the source tree.
//
//  Every picture of the room is 16 x 16 pixels: a 2 x 2 block of tiles.
//  The numbers below are each block's top-left tile (tiles.js in the
//  game has the same table).
//
//    tile   what                               palette
//    64     floor                              world (2 to 7)
//    66     floor, the other shade             world
//    68     wall with floor below it (shows    world
//           its front face)
//    70     wall with more wall below it       world
//    72     ice                                world
//    74     a mark: a chalk square             world
//    76     a hole                             world
//    78     one-way floor pointing up          world   (flip it for down)
//    80     one-way floor pointing right       world   (flip it for left)
//    82     pressure plate, up                 world
//    84     pressure plate, pressed            world
//    86     door, shut                         world
//    88     door, open (just the frame)        world
//    128    crate                              1  (drawn with palette 8 when it is on a mark)
//    130    barrel; 132 the same, rolled on    1
//    134    a block that fell in a hole        1
//    136    the hint arrow, pointing up        0
//    192    Tuck facing you, 194 mid-step      1
//    196    Tuck facing away, 198 mid-step     1
//    200    Tuck facing right, 202 mid-step    1  (flip for left)
//    204    Tuck cheering                      1
//    256... small 8 x 8 pictures for the HUD   0
//
//  Palettes: 0 the HUD, 1 Tuck and the blocks, 2 to 7 one per world
//  (the SAME floor and wall tiles, painted with different colours),
//  8 a copy of palette 1 with the wood turned green, 9 10 11 copies of
//  palette 0 with the medal's metal turned gold, silver and bronze.
//
//  In a world palette: 1 darkest, 2 3 4 floor (two shades and the joint),
//  5 6 wall top, 7 8 wall front, 9 10 11 ice, 12 chalk, 13 hole,
//  14 15 metal.
// =====================================================================

import { palette, art, anim } from './util.js';

export const T = {
  FLOOR: 64, FLOOR2: 66, WALL: 68, WALLTOP: 70, ICE: 72, MARK: 74, HOLE: 76,
  ARROW_UP: 78, ARROW_RIGHT: 80, PLATE: 82, PLATE_DOWN: 84, DOOR: 86, DOOR_OPEN: 88,
  CRATE: 128, BARREL: 130, BARREL2: 132, FILL: 134, HINT: 136,
  TUCK_DOWN: 192, TUCK_UP: 196, TUCK_SIDE: 200, TUCK_CHEER: 204,
  MEDAL: 256, MEDAL_NONE: 257, UNDO: 258, RESTART: 259, BULB: 260, MENU: 261, LOCK: 262, POINTER: 263, STAR: 264,
};

// art() with a safety net: a row that is too short or long is a typo, so say so.
function draw(cart, n, pal, rows, width = 16) {
  rows.forEach((r, i) => { if (r.length !== width) throw new Error(`stockroom: art for tile ${n}, row ${i} is ${r.length} wide, not ${width}`); });
  art(cart, n, pal, rows);
}

// A 16 x 16 picture from a rule: fn(x, y) gives the slot for each pixel.
const grid = (fn) => Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => fn(x, y).toString(16)).join(''));
// Lay small shapes over a picture: over(base, rows) keeps base wherever rows has a ".".
const over = (base, rows) => base.map((row, y) => [...row].map((ch, x) => (rows[y][x] === '.' ? ch : rows[y][x])).join(''));

// ---- the room ----

// Floor: a flat slab with a thin joint along two edges, so cells can be counted, and a few specks.
const SPECKS = [[3, 4], [10, 2], [6, 11], [12, 9], [2, 13]];
const floor = (base, speck) => grid((x, y) => (x === 15 || y === 15 ? 4 : SPECKS.some(([sx, sy]) => sx === x && sy === y) ? speck : base));
const FLOOR = floor(2, 3), FLOOR2 = floor(3, 2);

// Wall seen a little from above: the top (10 rows), then its front face with brick joints.
const WALL = grid((x, y) => {
  if (y === 0) return 6;
  if (y < 10) return (x === 0 || x === 15) ? 6 : ((x + y * 3) % 11 === 0 ? 6 : 5);
  if (y === 10 || y === 15) return 1;
  const brick = (y === 12) || ((x + (y > 12 ? 4 : 0)) % 8 === 0);
  return brick ? 8 : 7;
});
const WALLTOP = grid((x, y) => (y === 0 || x === 0 || x === 15 ? 6 : ((x + y * 3) % 11 === 0 ? 6 : 5)));

// Ice: pale, with slanting streaks of shine.
const ICE = grid((x, y) => {
  if (x === 15 || y === 15) return 10;
  const d = (x + y) % 16;
  return d === 5 || (d === 6 && y > 3 && y < 12) ? 11 : d === 12 ? 10 : 9;
});

const MARK = over(FLOOR, [
  '................',
  '................',
  '..cccc....cccc..',
  '..c..........c..',
  '..c..........c..',
  '..c..........c..',
  '......c..c......',
  '.......cc.......',
  '.......cc.......',
  '......c..c......',
  '..c..........c..',
  '..c..........c..',
  '..c..........c..',
  '..cccc....cccc..',
  '................',
  '................',
]);

const HOLE = over(FLOOR, [
  '................',
  '..444444444444..',
  '.41111111111114.',
  '.41111111111114.',
  '.41ddddddddddd4.',
  '.41ddddddddddd4.',
  '.41ddddddddddd4.',
  '.41ddddddddddd4.',
  '.41ddddddddddd4.',
  '.41ddddddddddd4.',
  '.41ddddddddddd4.',
  '.41ddddddddddd4.',
  '.41ddddddddddd4.',
  '.4dddddddddddd4.',
  '..444444444444..',
  '................',
]);

const ARROW_UP = over(FLOOR, [
  '................',
  '.ffffffffffffff.',
  '.feeeeeeeeeeeef.',
  '.feeeeecceeeeef.',
  '.feeeecccceeeef.',
  '.feeecccccceeef.',
  '.feecccccccceef.',
  '.feccccccccccef.',
  '.feeeecccceeeef.',
  '.feeeecccceeeef.',
  '.feeeecccceeeef.',
  '.feeeecccceeeef.',
  '.feeeecccceeeef.',
  '.feeeeeeeeeeeef.',
  '.ffffffffffffff.',
  '................',
]);
// the same picture turned a quarter: read it column by column
const ARROW_RIGHT = grid((x, y) => parseInt(ARROW_UP[15 - x][y], 16));

const PLATE = over(FLOOR, [
  '................',
  '................',
  '...1111111111...',
  '..1eeeeeeeeee1..',
  '..1eeeeeeeeeef1.',
  '..1eeeccccceef1.',
  '..1eeceeeeecef1.',
  '..1eeceeeeecef1.',
  '..1eeceeeeecef1.',
  '..1eeceeeeecef1.',
  '..1eeeccccceef1.',
  '..1eeeeeeeeeef1.',
  '..1efffffffff11.',
  '...11111111111..',
  '................',
  '................',
]);
const PLATE_DOWN = over(FLOOR, [
  '................',
  '................',
  '................',
  '...1111111111...',
  '..1ffffffffff1..',
  '..1ffcccccfff1..',
  '..1fcfffffcff1..',
  '..1fcfffffcff1..',
  '..1fcfffffcff1..',
  '..1fcfffffcff1..',
  '..1ffcccccfff1..',
  '..1ffffffffff1..',
  '...1111111111...',
  '................',
  '................',
  '................',
]);

// A shut door: a row of metal bars, as tall as the cell.
const DOOR = grid((x, y) => {
  if (y === 0 || y === 15) return 1;
  if (y === 1 || y === 14) return 15;
  const bar = x % 4;
  return bar === 0 ? 1 : bar === 1 ? 14 : bar === 2 ? 15 : (y === 7 || y === 8 ? 12 : 1);
});
// Open: only the frame is left at the two sides.
const DOOR_OPEN = over(FLOOR, Array.from({ length: 16 }, (_, y) => (y === 0 || y === 15 ? '1ff1........1ff1' : '1ef1........1fe1')));

// ---- the blocks ----

const CRATE = [
  '................',
  '.11111111111111.',
  '.16666666666661.',
  '.16222222222241.',
  '.12114222224114.',
  '.12132422241314.',
  '.12213242413214.',
  '.12221324132214.',
  '.12222131322214.',
  '.12221314132214.',
  '.12213142413214.',
  '.12131422241314.',
  '.12114222224114.',
  '.12444444444441.',
  '.11111111111111.',
  '..111111111111..',
];

const BARREL = [
  '................',
  '....11111111....',
  '...1ffffffff1...',
  '..1f6fffffff41..',
  '.15555555555551.',
  '.1f6fffffffff41.',
  '.1f6fffffffff41.',
  '.1f6fffffffff41.',
  '.1fffffffffff41.',
  '.1fffffffffff41.',
  '.1fffffffffff41.',
  '.15555555555551.',
  '..1fffffffff41..',
  '...1ffffffff1...',
  '....11111111....',
  '................',
];
// rolled a quarter of the way round: the stave lines and the shine have moved
const BARREL2 = BARREL.map((r, y) => (y > 4 && y < 8 ? '.1fffff6fffff41.' : y === 3 ? '..1fffff6fff41..' : r));

const FILL = [
  '................',
  '................',
  '..111111111111..',
  '..144444444441..',
  '..143333333341..',
  '..143444444341..',
  '..143433334341..',
  '..143433334341..',
  '..143433334341..',
  '..143433334341..',
  '..143444444341..',
  '..143333333341..',
  '..144444444441..',
  '..111111111111..',
  '................',
  '................',
];

// ---- Tuck, a mole in blue overalls ----

const TUCK_DOWN = [
  '................',
  '.....111111.....',
  '....17777771....',
  '...1777777771...',
  '...17c1771c71...',
  '...1711771171...',
  '...1777997771...',
  '....17799771....',
  '....11111111....',
  '...1ca7aa7ac1...',
  '..1c1aaaaaa1c1..',
  '..1c1abaaba1c1..',
  '...11aaaaaa11...',
  '....1ab11ba1....',
  '....18811881....',
  '....111..111....',
];
const TUCK_DOWN2 = TUCK_DOWN.slice(0, 13).concat([
  '....1ab11881....',
  '....1881.11.....',
  '....111.........',
]);
const TUCK_UP = [
  '................',
  '.....111111.....',
  '....17777771....',
  '...1777777771...',
  '...1777777771...',
  '...1778778771...',
  '...1777777771...',
  '....17777771....',
  '....11111111....',
  '...1c7aaaa7c1...',
  '..1c1abaaba1c1..',
  '..1c1aaaaaa1c1..',
  '...11aaaaaa11...',
  '....1ab11ba1....',
  '....18811881....',
  '....111..111....',
];
const TUCK_UP2 = TUCK_UP.slice(0, 13).concat([
  '....1881.ba1....',
  '.....11.1881....',
  '.........111....',
]);
const TUCK_SIDE = [
  '................',
  '.....111111.....',
  '....177777711...',
  '...17777777771..',
  '...1777771c7791.',
  '...17777711779..',
  '...1777777771...',
  '....17777771....',
  '.....1111111....',
  '....1a7aaaa1....',
  '....1aaaac1c1...',
  '....1abaac1c1...',
  '....1aaaa111....',
  '....1ab1ba1.....',
  '....1881881.....',
  '....1111111.....',
];
const TUCK_SIDE2 = TUCK_SIDE.slice(0, 13).concat([
  '...1ba1.1ab1....',
  '..1881...1881...',
  '..111.....111...',
]);
const TUCK_CHEER = [
  '..1c1......1c1..',
  '..1c11111111c1..',
  '..1c17777771c1..',
  '...1777777771...',
  '...17c1771c71...',
  '...1711771171...',
  '...1777997771...',
  '....17111171....',
  '....11799711....',
  '....1a7aa7a1....',
  '....1aaaaaa1....',
  '....1abaaba1....',
  '....1aaaaaa1....',
  '....1ab11ba1....',
  '...1881..1881...',
  '...111....111...',
];

const HINT = [
  '................',
  '.......11.......',
  '......1661......',
  '.....166661.....',
  '....16666661....',
  '...1666666661...',
  '..166666666661..',
  '..111166661111..',
  '.....166661.....',
  '.....166661.....',
  '.....166661.....',
  '.....166661.....',
  '.....166661.....',
  '.....111111.....',
  '................',
  '................',
];

// ---- small pictures for the HUD (8 x 8, palette 0) ----
const SMALL = {
  [T.MEDAL]: ['.11..11.', '.181181.', '..1881..', '.166661.', '16f66661', '16f66661', '.166661.', '..1111..'],
  [T.MEDAL_NONE]: ['........', '........', '........', '..3333..', '.3....3.', '.3....3.', '..3333..', '........'],
  [T.UNDO]: ['........', '..2.....', '.22.....', '222222..', '.22...2.', '..2...2.', '....22..', '........'],
  [T.RESTART]: ['........', '.2.222..', '.22...2.', '.222..2.', '......2.', '.2...2..', '..222...', '........'],
  [T.BULB]: ['..666...', '.6fff6..', '.6fff6..', '.6fff6..', '..666...', '..333...', '..333...', '........'],
  [T.MENU]: ['........', '.222222.', '........', '.222222.', '........', '.222222.', '........', '........'],
  [T.LOCK]: ['..3333..', '.3....3.', '.3....3.', '33333333', '33311333', '33311333', '33333333', '........'],
  [T.POINTER]: ['11......', '1f1.....', '1ff1....', '1fff1...', '1ffff1..', '1ff111..', '1f1.....', '11......'],
  [T.STAR]: ['...6....', '...6....', '.66666..', '..666...', '..6.6...', '.6...6..', '........', '........'],
};

export function addArt(cart) {
  // 0: the HUD. 1 ink, 2 cream, 3 grey, 4 5 panels, 6 gold, 7 teal, 8 red, 9 silver, 10 bronze, 11 green, 15 white
  palette(cart, 0, ['#000000', '#1b1420', '#f4e9d0', '#8b8478', '#2e2638', '#4a3f55', '#f2c14e', '#4fb3a5',
    '#e0685a', '#c9d1d6', '#c07a4a', '#7bbf5a', '#b8862b', '#8793a0', '#8a4f2c', '#ffffff']);
  // 9 10 11: the HUD palette with the medal's metal (slot 6) and shine (slot 15) changed
  const hud = ['#000000', '#1b1420', '#f4e9d0', '#8b8478', '#2e2638', '#4a3f55', '#f2c14e', '#4fb3a5',
    '#e0685a', '#c9d1d6', '#c07a4a', '#7bbf5a', '#b8862b', '#8793a0', '#8a4f2c', '#ffffff'];
  [['#f2c14e', '#fff6c2', '#e0685a'], ['#c9d1d6', '#ffffff', '#4f86d6'], ['#c07a4a', '#efc09a', '#7bbf5a']].forEach(([metal, shine, ribbon], i) => {
    const p = [...hud];
    p[6] = metal; p[15] = shine; p[8] = ribbon;
    palette(cart, 9 + i, p);
  });
  // 1: Tuck and the blocks. 2 3 4 wood, 5 iron band, 6 shine, 7 8 fur, 9 nose, a b overalls, c paws, f barrel
  const things = ['#000000', '#2a1a14', '#dba55c', '#b57a3c', '#7e4f26', '#5c6170', '#f6dc9a', '#9a8878',
    '#5e5048', '#f2a3a3', '#4f86d6', '#2f4f8a', '#fbf6e6', '#7fc96b', '#3f8a4a', '#b5503a'];
  palette(cart, 1, things);
  // 8: the same, but the wood is green: a crate standing on a mark
  const done = [...things];
  done[2] = '#8fd67a'; done[3] = '#5fae58'; done[4] = '#357a44'; done[6] = '#d8f5b8';
  palette(cart, 8, done);

  // 2 to 7: one per world. Only the floor and wall colours differ much.
  //              dark       floor      floor 2    joint      top        top light  face       face dark
  const worlds = [
    ['#221c2c', '#b3aa9c', '#a79e90', '#8d8578', '#5d4c74', '#7b6796', '#40345a', '#2c2340'],   // Loading Bay: warm grey, plum walls
    ['#12222e', '#a4bfcc', '#96b2c0', '#7b98a8', '#3f6f92', '#5f93b8', '#2a4d6c', '#1b3550'],   // Cold Store: blue
    ['#1e1610', '#9c8c74', '#90806a', '#766852', '#5a4636', '#77604c', '#3e2f24', '#2a1f18'],   // Cellar: earth
    ['#10241e', '#b4ae94', '#a8a288', '#8c8670', '#3c7260', '#58947f', '#285044', '#1a382f'],   // Sorting Line: green
    ['#261418', '#8f96aa', '#838a9e', '#6a7186', '#7a3f48', '#9c5a62', '#572a34', '#3c1b24'],   // Vault: steel and red
    ['#201a0e', '#a59c82', '#998f76', '#7e755e', '#806428', '#a5863c', '#5a451a', '#3d2e10'],   // Brewery: brass
  ];
  //            ice        ice 2      shine      chalk      hole       metal      metal dark
  const shared = ['#cdeaf5', '#a5d3e6', '#ffffff', '#ffd75e', '#0c0a10', '#b9c0cc', '#6d7482'];
  worlds.forEach((w, i) => palette(cart, 2 + i, ['#000000', ...w, ...shared]));

  const room = [[T.FLOOR, FLOOR], [T.FLOOR2, FLOOR2], [T.WALL, WALL], [T.WALLTOP, WALLTOP], [T.ICE, ICE], [T.MARK, MARK],
    [T.HOLE, HOLE], [T.ARROW_UP, ARROW_UP], [T.ARROW_RIGHT, ARROW_RIGHT], [T.PLATE, PLATE], [T.PLATE_DOWN, PLATE_DOWN],
    [T.DOOR, DOOR], [T.DOOR_OPEN, DOOR_OPEN]];
  for (const [n, rows] of room) draw(cart, n, 2, rows);

  const things1 = [[T.CRATE, CRATE], [T.BARREL, BARREL], [T.BARREL2, BARREL2], [T.FILL, FILL],
    [T.TUCK_DOWN, TUCK_DOWN], [T.TUCK_DOWN + 2, TUCK_DOWN2], [T.TUCK_UP, TUCK_UP], [T.TUCK_UP + 2, TUCK_UP2],
    [T.TUCK_SIDE, TUCK_SIDE], [T.TUCK_SIDE + 2, TUCK_SIDE2], [T.TUCK_CHEER, TUCK_CHEER]];
  for (const [n, rows] of things1) draw(cart, n, 1, rows);
  draw(cart, T.HINT, 0, HINT);
  for (const [n, rows] of Object.entries(SMALL)) draw(cart, +n, 0, rows, 8);

  // named animations, so the ART tab shows them and the code can say aspr("tuck down", ...)
  anim(cart, 'tuck down', 2, 2, [T.TUCK_DOWN, T.TUCK_DOWN + 2], 6);
  anim(cart, 'tuck up', 2, 2, [T.TUCK_UP, T.TUCK_UP + 2], 6);
  anim(cart, 'tuck side', 2, 2, [T.TUCK_SIDE, T.TUCK_SIDE + 2], 6);
  anim(cart, 'barrel roll', 2, 2, [T.BARREL, T.BARREL2], 4);
}
