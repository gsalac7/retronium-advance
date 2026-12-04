// =====================================================================
//  lantern-art.js: palettes and the world's tiles for "Lantern Road"
// ---------------------------------------------------------------------
//  Everything here is drawn as text: one character per pixel
//  ('.' see-through, 1-9 then a-f for palette slots 1-15). The world is
//  built from 16x16 "big tiles": a 2x2 block of the console's 8x8 tiles,
//  named by the number of its top-left tile.
//
//  PALETTES
//    0  UI and effects (the console's friendly default: 1 dark, 2 cream)
//    1  land: grass, path, water, trees        (tinted by the time of day)
//    2  town: walls, roofs, wood, stone        (tinted; slots e and f GLOW)
//    3  the hero                               (tinted)
//    4  villagers and their portraits          (tinted)
//    5  monsters                               (tinted)
//    6-9 lamplight: copies of 1 and 2 (6, 7 bright; 8, 9 softer). The map
//       cells around the lantern post use these, and the game warms them
//       up when the lantern is lit: a pool of light with no extra drawing
//    15 all cream: sprites drawn with { pal: 15 } flash white when hit
//
//  TILE TABLE (top-left tile of each picture; the sheet is 32 tiles wide)
//    rows 0-1    land, palette 1 (16x16 each)
//       2 grass        4 grass with tufts   6 flowers       8 path
//      10 water       12 tree trunk        14 tree top     16 bush
//      18 thick leaves 20 stump            22 stump with the oil flask
//    rows 2-3    town, palette 2 (16x16 each)
//      64 roof top, left end   66 roof top    68 roof bottom, left end
//      70 roof bottom          72 wall        74 wall, left end
//      76 window               78 open door   80 closed door
//      82 shop sign            84 fence       86 lantern post
//      88 lantern head         90 rock        92 signpost
//    rows 4-5    indoors, palette 2 (16x16 each)
//     128 floorboards 130 back wall  132 table     134 shelf   136 counter
//     138 rug         140 doormat    142 barrel    144 window  146 darkness
//     148 doorway out
//    rows 6-8    the hero, palette 3 (16x24 each, see lantern-art-people.js)
//     192 194 196 facing down: stand, step, step
//     198 200 202 facing up    204 206 208 facing right (flip for left)
//    rows 9-11   villagers, palette 4 (16x24, two frames each)
//     288 Mara   292 Jun   296 Otto   300 Pim   304 Bramble (palette 5)
//    rows 12-15  portraits, 32x32
//     384 Mara   388 Jun   392 Otto   396 Pim   400 Wren (palette 3)
//    rows 16-21  battle sprites
//     512 Bramble 32x32   516 Gloom Moth 32x32   (palette 5)
//     520 Wren ready, 524 Wren striking, 32x48   (palette 3)
//    rows 22-23  704 + 2 x edges: the path with grass creeping in
//    rows 24-25  768 + 2 x edges: the pond with a bank
//                (edges: 1 north + 2 east + 4 south + 8 west)
//    row 26      832 menu cursor   833 tonic   834 oil flask   (8x8, palette 0)
// =====================================================================

import { palette, art, flagBlock } from './util.js';

export const PAL = { UI: 0, LAND: 1, TOWN: 2, HERO: 3, FOLK: 4, FOE: 5, LAND_LIT: 6, TOWN_LIT: 7, LAND_GLOW: 8, TOWN_GLOW: 9, WHITE: 15 };

/** Tile numbers of the big tiles (see the table above). */
export const T = {
  GRASS: 2, TUFTS: 4, FLOWERS: 6, PATH: 8, WATER: 10, TRUNK: 12, TREETOP: 14, BUSH: 16, LEAVES: 18, STUMP: 20, FLASK: 22,
  ROOF_TOP_END: 64, ROOF_TOP: 66, ROOF_END: 68, ROOF: 70, WALL: 72, WALL_END: 74, WINDOW: 76, DOOR: 78, DOOR_SHUT: 80,
  SHOP_SIGN: 82, FENCE: 84, POST: 86, LANTERN: 88, ROCK: 90, SIGN: 92,
  FLOOR: 128, BACK_WALL: 130, TABLE: 132, SHELF: 134, COUNTER: 136, RUG: 138, MAT: 140, BARREL: 142, IN_WINDOW: 144,
  DARK: 146, WAY_OUT: 148,
  PATH_EDGES: 704, WATER_EDGES: 768,
  CURSOR: 832, ICON_TONIC: 833, ICON_OIL: 834,
};

/**
 * art() with a safety net: every row must be the same width, and the picture must be
 * whole tiles. A typo in a row would otherwise quietly shift half a picture.
 */
export function draw(cart, n, pal, rows, name = `tile ${n}`) {
  const w = rows[0].length;
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(`lantern art "${name}": row ${i} is ${r.length} wide, expected ${w}`);
  });
  if (w % 8 || rows.length % 8) throw new Error(`lantern art "${name}": ${w}x${rows.length} is not whole tiles`);
  art(cart, n, pal, rows);
}

export function addPalettes(cart) {
  // palette 0 stays as the console's default: the dialogue box and panel() expect 1 dark, 2 light
  palette(cart, PAL.LAND, [null, '#1f2a1c', '#2f5230', '#44743a', '#6a9a45', '#8bb858', '#b5d472', '#5a4028',
    '#8a6238', '#c9a063', '#dfbd80', '#2f5f8a', '#4a8fbf', '#8cc7e0', '#e8607a', '#f6e58a']);
  palette(cart, PAL.TOWN, [null, '#2a1c1a', '#5c3424', '#8a5432', '#b47a44', '#d8a868', '#efe0bc', '#cdb890',
    '#8e2f2a', '#bf4a36', '#e07050', '#6f6a78', '#a8a4b0', '#3f7d58', '#5a7a9c', '#4a4450']);
  palette(cart, PAL.HERO, [null, '#2a1c24', '#7a3a22', '#b85a2a', '#d89868', '#f4c898', '#2f5d8c', '#4ea5d9',
    '#9fd4ee', '#c8553d', '#6a4428', '#fff8ea', '#54505e', '#e8b04a', '#8a5a3c', '#f6e58a']);
  palette(cart, PAL.FOLK, [null, '#2a1c24', '#c88a60', '#f0c090', '#d8d4dc', '#9a96a8', '#6a4428', '#3a2c34',
    '#5c3f7a', '#8566a8', '#3f7d58', '#7fb069', '#e98b4b', '#f2c14e', '#c8553d', '#fff8ea']);
  palette(cart, PAL.FOE, [null, '#1a1420', '#234a2c', '#3f7d3a', '#7fb850', '#6a4428', '#a87a40', '#e04848',
    '#ff9a70', '#3a2a5a', '#6a4f9a', '#a890d8', '#e0d8f8', '#f2e06a', '#fff8ea', '#e86a9a']);
  palette(cart, PAL.WHITE, [null, ...new Array(15).fill('#fff8ea')]);
  // the lamplight palettes start as plain copies; light.js repaints them while the game runs
  for (const [copy, from] of [[PAL.LAND_LIT, PAL.LAND], [PAL.TOWN_LIT, PAL.TOWN], [PAL.LAND_GLOW, PAL.LAND], [PAL.TOWN_GLOW, PAL.TOWN]]) {
    cart.colors.copyWithin(copy * 16 + 1, from * 16 + 1, from * 16 + 16);
  }
}

// ---------------------------------------------------------------- land

const GRASS = [
  '4444444444444444', '4444544444444444', '4445444444443444', '4444444444444444',
  '4444444454444444', '4444444544444444', '4344444444444444', '4444444444444544',
  '4444444444445444', '4444444444444444', '4444344444444444', '4444444445444444',
  '4444444454444444', '4544444444444434', '5444444444444444', '4444444444444444',
];
const TUFTS = [
  '4444444444444444', '4445444444444444', '4454544444454444', '4434344444545444',
  '4444444444434344', '4444444444444444', '4444445444444444', '4444454544444444',
  '4444434344444444', '4444444444445444', '4544444444454544', '5454444444434344',
  '3434444444444444', '4444444454444444', '4444444545444444', '4444444343444444',
];
const FLOWERS = [
  '4444444444444444', '4444e44444444444', '444efe4444454444', '4444e44444444444',
  '4444344444444f44', '444444444444fef4', '4444444444444f44', '4454444444444344',
  '4444444e44444444', '444444efe4444444', '4444444e44444444', '4444444344444544',
  '44f4444444444444', '4fef444444e44444', '44f444444efe4444', '4434444444e44444',
];
const PATH = [
  '9999999999999999', '99a9999999999899', '9999999999999999', '9999998999999999',
  '9999999999a99999', '9999999999999999', '9899999999999999', '9999999999999a99',
  '99999a9999999999', '9999999999999999', '9999999998999999', '999a999999999999',
  '9999999999999989', '9999999999999999', '99999999a9999999', '9999999999999999',
];
const WATER = [
  'cccccccccccccccc', 'cccccccccccccccc', 'ccddddcccccccccc', 'cdccccdccccccccc',
  'cccccccccccccccc', 'ccccccccccdddccc', 'cccccccccdcccdcc', 'cccccccccccccccc',
  'cccccccccccccccc', 'cccbbbcccccccccc', 'ccbcccbccccccccc', 'cccccccccccccccc',
  'ccccccccccccdddc', 'cccccccccccdcccc', 'cccccccccccccccc', 'cccccccccccccccc',
];
// A tree is two big tiles: the trunk (solid, on the "things" layer) and the top,
// which goes on an upper layer one tile higher so the hero can walk behind it.
const TREETOP = [
  '................', '.....111111.....', '...1144444411...', '..144454444331..',
  '.14445444433331.', '.14444443333331.', '1444444333333321', '1443443333333221',
  '1434333333332221', '1433333323332221', '1333332333322221', '1333333333222221',
  '1333323332222221', '1333233322222221', '1332333222222221', '.13333332222221.',
];
const TRUNK = [
  '.13333322222221.', '.12332222222221.', '..122222222221..', '...1122222211...',
  '.....117711.....', '......1871......', '......1871......', '......1871......',
  '......1871......', '.....178871.....', '....17888771....', '..3317788777133.',
  '.33331177711333.', '..333331113333..', '....33333333....', '................',
];
const BUSH = [
  '................', '................', '................', '....11111.......',
  '..1144444111....', '.144544443331...', '.1445444333331..', '1444443333333211',
  '1443433333332221', '1433333323322221', '1333332333222221', '.13333333222221.',
  '.13323322222221.', '..112222222211..', '...3111111113...', '....33333333....',
];
// Thick forest for the edges of a map: the same tree top with the gaps filled in dark.
const LEAVES = TREETOP.map((r) => r.replaceAll('.', '2'));
const STUMP_BASE = [
  '..18aaaaaaaa81..', '..178888888871..', '..178878878871..', '..177878878771..',
  '.31177777777113.', '.33311111111333.', '...3333333333...',
];
const STUMP = [
  '................', '................', '................', '................', '................',
  '....11111111....', '...1aaaaaaaa1...', '..1a99a99a9aa1..', '..1a9a999a99a1..', ...STUMP_BASE,
];
const FLASK = [
  '.......11.......', '......1771......', '......1dd1......', '.....1dddd1.....', '....1ddffdd1....',
  '....1dffffd1....', '...1a1ffff1a1...', '..1a91ffff19a1..', '..1a9a1111a9a1..', ...STUMP_BASE,
];

// How far the grass creeps in along a tile's side, pixel by pixel: a ragged edge looks natural.
const RAG = [2, 1, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, 2, 1, 1, 2];

/**
 * A copy of a ground tile with a soft border on some sides. `edges` adds up
 * 1 north, 2 east, 4 south, 8 west. Outside the ragged line is `outer` (grass);
 * the line itself is `rim` (a darker bank). Sixteen of these let a path or pond
 * blend into the grass whatever its shape: the map builder picks the right one.
 */
function edged(rows, edges, outer, rim) {
  return rows.map((row, y) => [...row].map((ch, x) => {
    let depth = 99;
    if (edges & 1) depth = Math.min(depth, y - RAG[x]);
    if (edges & 2) depth = Math.min(depth, 15 - x - RAG[(y + 9) % 16]);
    if (edges & 4) depth = Math.min(depth, 15 - y - RAG[(x + 5) % 16]);
    if (edges & 8) depth = Math.min(depth, x - RAG[(y + 3) % 16]);
    return depth < 0 ? outer : depth === 0 ? rim : ch;
  }).join(''));
}

// ---------------------------------------------------------------- town

// Roofs are rows of shingles. Two bands, the second shifted sideways, repeat down the roof.
const SHINGLE_A = ['aaaaaaa8aaaaaaa8', '9999999899999998', '9999999899999998', '8888888888888888'];
const SHINGLE_B = ['aaa8aaaaaaa8aaaa', '9998999999989999', '9998999999989999', '8888888888888888'];
const EMPTY = '................';
const ROOF_TOP = [EMPTY, EMPTY, EMPTY, EMPTY,
  '1111111111111111', 'aaaaaaaaaaaaaaaa', '9999999999999999', '8888888888888888', ...SHINGLE_A, ...SHINGLE_B];
const ROOF = [...SHINGLE_A, ...SHINGLE_B, ...SHINGLE_A,
  '2222222222222222', '1111111111111111', '7777777777777777', '7777777777777777'];
// The left end of a row of roof or wall: a dark outline one pixel in. The right end is the same tile flipped.
const leftEnd = (rows, inner = '') => rows.map((r) => (r === EMPTY ? r : '.1' + inner + r.slice(2 + inner.length)));

const WALL = [
  '6666666666666666', '6666666666666666', '6666667666666666', '6666666666666666',
  '6666666666666766', '6676666666666666', '6666666666666666', '6666666666666666',
  '6666666667666666', '6666666666666666', '6766666666666666', '6666666666666666',
  '7777777777777777', '3333333333333333', '2222222222222222', '1111111111111111',
];
const WALL_FOOT = WALL.slice(12);
const WINDOW = [
  '6666666666666666', '6666666666666666', '6662222222222666', '6662eeee2eeee266',
  '6662eeee2eeee266', '6662eeee2eeee266', '6662222222222666', '6662eeee2eeee266',
  '6662eeee2eeee266', '6662eeee2eeee266', '6662222222222666', '6663444444443666', ...WALL_FOOT,
];
const DOOR = [
  '6662222222222666', '6623333333333266', '6623111111113266', '6623111111113266',
  '6623111111113266', '6623111111113266', '6623111111113266', '6623111111113266',
  '6623111111113266', '6623111111113266', '6623111111113266', '6623111111113266',
  '6623111111113266', '3323111111113233', '2223555555553222', '1111111111111111',
];
const DOOR_SHUT = [
  '6662222222222666', '6623333333333266', '6623443443443266', '6623443443443266',
  '6623443443443266', '6623443443443266', '6623443443443266', '6623443443463266',
  '6623443443463266', '6623443443443266', '6623443443443266', '6623443443443266',
  '6623443443443266', '3323443443443233', '2223222222223222', '1111111111111111',
];
const SHOP_SIGN = [
  '6666666666666666', '6661111111111666', '6615555555555166', '6615555dd5555166',
  '6615555dd5555166', '661555dddd555166', '66155dd6ddd55166', '66155dddddd55166',
  '661555dddd555166', '6615555555555166', '6661111111111666', '6666666666666666', ...WALL_FOOT,
];
const FENCE = [
  EMPTY, EMPTY, EMPTY, EMPTY,
  '..141......141..', '..131......131..', '4443444444443444', '3333333333333333',
  '2213122222213122', '..131......131..', '4443444444443444', '3333333333333333',
  '2213122222213122', '..131......131..', '..121......121..', EMPTY,
];
// The lantern: a post (solid) and a head on the upper layer. Its panes use slot f,
// which the game repaints when the lantern is lit.
const LANTERN = [
  EMPTY, EMPTY, '......1111......', '.....1bbbb1.....',
  '....1bccccb1....', '...1111111111...', '...1ffbffbff1...', '...1ffbffbff1...',
  '...1ffbffbff1...', '...1ffbffbff1...', '...1ffbffbff1...', '...1111111111...',
  '....1bccccb1....', '.....1bccb1.....', '......1cb1......', '......1cb1......',
];
const POST = [
  '......1cb1......', '......1cb1......', '......1cb1......', '......1cb1......',
  '......1cb1......', '......1cb1......', '......1cb1......', '......1cb1......',
  '......1cb1......', '......1cb1......', '.....11cb11.....', '....1cccbbb1....',
  '...1ccccbbbb1...', '...1bbbbbbbb1...', '....11111111....', EMPTY,
];
const ROCK = [
  EMPTY, EMPTY, EMPTY, '.....11111......',
  '...11ccccc11....', '..1cc66cccccb1..', '.1cc6ccccccbbb1.', '.1ccccccccbbbb1.',
  '1ccccccccbbbbbb1', '1cccbccccbbbbbb1', '1ccbbbcbbbbbbbb1', '1bbbbbbbbbbbbbb1',
  '.1bbbbbbbbbbbb1.', '..111111111111..', EMPTY, EMPTY,
];
const SIGN = [
  EMPTY, EMPTY, '..111111111111..', '.14444444444441.',
  '.14222422242241.', '.14444444444441.', '.14224222422441.', '.14444444444441.',
  '.13333333333331.', '..111112211111..', '......1321......', '......1321......',
  '......1321......', '......1321......', '.....113211.....', EMPTY,
];

// ---------------------------------------------------------------- indoors

const FLOOR = [
  '5555555555555555', '5555555545555555', '5555555545555555', '4444444444444444',
  '5555555555555555', '5545555555555555', '5545555555555555', '4444444444444444',
  '5555555555555555', '5555555555554555', '5555555555554555', '4444444444444444',
  '5555555555555555', '5555545555555555', '5555545555555555', '4444444444444444',
];
const PANELLING = ['3333333333333333', '4434443444344434', '4434443444344434', '4434443444344434', '2222222222222222', '1111111111111111'];
const BACK_WALL = [
  '1111111111111111', '7777777777777777', '6666666666666666', '6666666666666666',
  '6666666766666666', '6666666666666666', '6666666666666666', '6676666666666666',
  '6666666666666666', '6666666666667666', ...PANELLING,
];
const SHELF = [
  '1111111111111111', '7777777777777777', '6333333333333336', '63d22922c22a2236',
  '63dd2992cc2aa236', '63dd2992cc2aa236', '6344444444444436', '63922d22a22c2236',
  '63992dd2aa2cc236', '63992dd2aa2cc236', '6344444444444436', ...PANELLING.slice(1),
];
const IN_WINDOW = [
  '1111111111111111', '7777777777777777', '6662222222222666', '6662eeee2eeee266',
  '6662eeee2eeee266', '6662222222222666', '6662eeee2eeee266', '6662eeee2eeee266',
  '6662222222222666', '6663444444443666', ...PANELLING,
];
const TABLE = [
  EMPTY, EMPTY, '.11111111111111.', '1555555555555551',
  '1545555555545551', '1555555555555551', '1555554555555551', '1444444444444441',
  '1333333333333331', '.11111111111111.', '.131........131.', '.131........131.',
  '.131........131.', '.131........131.', '.111........111.', EMPTY,
];
const COUNTER = [
  '1111111111111111', '5555555555555555', '5555545555555455', '4444444444444444',
  '1111111111111111', '3333333333333333', '3343333433334333', '3343333433334333',
  '3343333433334333', '3343333433334333', '3343333433334333', '3343333433334333',
  '3343333433334333', '2222222222222222', '1111111111111111', EMPTY,
];
const RUG = [
  'dddddddddddddddd', 'ddddddd55ddddddd', 'dddddd5dd5dddddd', 'ddddd5dddd5ddddd',
  'dddd5dd99dd5dddd', 'ddd5dd9999dd5ddd', 'dd5dd999999dd5dd', 'd5dd99999999dd5d',
  'd5dd99999999dd5d', 'dd5dd999999dd5dd', 'ddd5dd9999dd5ddd', 'dddd5dd99dd5dddd',
  'ddddd5dddd5ddddd', 'dddddd5dd5dddddd', 'ddddddd55ddddddd', 'dddddddddddddddd',
];
const MAT = [
  ...FLOOR.slice(0, 4),
  '5111111111111115', '5189898989898915', '5198989898989815', '5189898989898915',
  '5198989898989815', '5189898989898915', '5198989898989815', '5111111111111115',
  ...FLOOR.slice(12),
];
const BARREL = [
  EMPTY, '....11111111....', '..114444444411..', '.14433333333441.',
  '.14444444444441.', '.1bbbbbbbbbbbb1.', '.13434343434341.', '.13434343434341.',
  '.13434343434341.', '.13434343434341.', '.1bbbbbbbbbbbb1.', '.13434343434341.',
  '.12323232323231.', '..112222222211..', '....11111111....', EMPTY,
];
const DARK = new Array(16).fill('1111111111111111');
const WAY_OUT = ['4444444444444444', '3333333333333333', '2222222222222222', ...new Array(13).fill('1111111111111111')];

// ---------------------------------------------------------------- UI

const CURSOR = ['.11.....', '.161....', '.1661...', '.16661..', '.1661...', '.161....', '.11.....', '........'];
const ICON_TONIC = ['..1111..', '...22...', '..1221..', '.177771.', '.177271.', '.177771.', '..1111..', '........'];
const ICON_OIL = ['...11...', '..1221..', '..1661..', '.166661.', '.166261.', '.166661.', '..1111..', '........'];

/** Draw every world tile onto the sheet and mark the ones you can't walk through. */
export function addTiles(cart) {
  const L = PAL.LAND, B = PAL.TOWN;
  draw(cart, T.GRASS, L, GRASS, 'grass');
  draw(cart, T.TUFTS, L, TUFTS, 'tufts');
  draw(cart, T.FLOWERS, L, FLOWERS, 'flowers');
  draw(cart, T.PATH, L, PATH, 'path');
  draw(cart, T.WATER, L, WATER, 'water');
  draw(cart, T.TRUNK, L, TRUNK, 'trunk');
  draw(cart, T.TREETOP, L, TREETOP, 'treetop');
  draw(cart, T.BUSH, L, BUSH, 'bush');
  draw(cart, T.LEAVES, L, LEAVES, 'leaves');
  draw(cart, T.STUMP, L, STUMP, 'stump');
  draw(cart, T.FLASK, L, FLASK, 'flask');
  for (let edges = 0; edges < 16; edges++) {
    draw(cart, T.PATH_EDGES + edges * 2, L, edged(PATH, edges, '4', '8'), 'path edge');
    draw(cart, T.WATER_EDGES + edges * 2, L, edged(WATER, edges, '3', 'b'), 'water edge');
  }

  draw(cart, T.ROOF_TOP_END, B, leftEnd(ROOF_TOP).map((r, i) => (i === 4 ? '..11111111111111' : r)), 'roof top end');
  draw(cart, T.ROOF_TOP, B, ROOF_TOP, 'roof top');
  draw(cart, T.ROOF_END, B, [...leftEnd(ROOF.slice(0, 14)), ...leftEnd(ROOF.slice(14), '3')], 'roof end');
  draw(cart, T.ROOF, B, ROOF, 'roof');
  draw(cart, T.WALL, B, WALL, 'wall');
  draw(cart, T.WALL_END, B, [...leftEnd(WALL.slice(0, 15), '3'), '.111111111111111'], 'wall end');
  draw(cart, T.WINDOW, B, WINDOW, 'window');
  draw(cart, T.DOOR, B, DOOR, 'door');
  draw(cart, T.DOOR_SHUT, B, DOOR_SHUT, 'shut door');
  draw(cart, T.SHOP_SIGN, B, SHOP_SIGN, 'shop sign');
  draw(cart, T.FENCE, B, FENCE, 'fence');
  draw(cart, T.POST, B, POST, 'lantern post');
  draw(cart, T.LANTERN, B, LANTERN, 'lantern head');
  draw(cart, T.ROCK, B, ROCK, 'rock');
  draw(cart, T.SIGN, B, SIGN, 'signpost');

  draw(cart, T.FLOOR, B, FLOOR, 'floor');
  draw(cart, T.BACK_WALL, B, BACK_WALL, 'back wall');
  draw(cart, T.TABLE, B, TABLE, 'table');
  draw(cart, T.SHELF, B, SHELF, 'shelf');
  draw(cart, T.COUNTER, B, COUNTER, 'counter');
  draw(cart, T.RUG, B, RUG, 'rug');
  draw(cart, T.MAT, B, MAT, 'mat');
  draw(cart, T.BARREL, B, BARREL, 'barrel');
  draw(cart, T.IN_WINDOW, B, IN_WINDOW, 'indoor window');
  draw(cart, T.DARK, B, DARK, 'dark');
  draw(cart, T.WAY_OUT, B, WAY_OUT, 'way out');

  draw(cart, T.CURSOR, PAL.UI, CURSOR, 'cursor');
  draw(cart, T.ICON_TONIC, PAL.UI, ICON_TONIC, 'tonic icon');
  draw(cart, T.ICON_OIL, PAL.UI, ICON_OIL, 'oil icon');

  // Flag 0 = solid. Everything the hero bumps into; grass, paths, doors, rugs and roofs stay open.
  const solid = [T.WATER, T.TRUNK, T.BUSH, T.LEAVES, T.STUMP, T.FLASK,
    T.ROOF_END, T.ROOF, T.WALL, T.WALL_END, T.WINDOW, T.DOOR_SHUT, T.SHOP_SIGN, T.FENCE, T.POST, T.ROCK, T.SIGN,
    T.BACK_WALL, T.TABLE, T.SHELF, T.COUNTER, T.BARREL, T.IN_WINDOW, T.DARK];
  for (const n of solid) flagBlock(cart, n, 2, 2, [0]);
  for (let edges = 0; edges < 16; edges++) flagBlock(cart, T.WATER_EDGES + edges * 2, 2, 2, [0]);
}
