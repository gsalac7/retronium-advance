// =====================================================================
//  lantern-maps.js: the four maps of "Lantern Road", drawn as text
// ---------------------------------------------------------------------
//  One character is one 16x16 big tile. A character can put something on
//  up to three layers at once:
//     layer 0  the ground (grass unless the character says otherwise)
//     layer 1  a thing standing on it: wall, trunk, fence (mostly solid)
//     layer 2  something drawn OVER the characters: roofs and tree tops,
//              so the hero walks behind them
//  A tree 'T' is a trunk on layer 1 plus a tree top on layer 2 of the
//  tile above it; the lantern post 'L' works the same way.
//
//  Maps (numbers are what usemap() takes; names work too):
//     0 village  32x22 big tiles (64x44 tiles): bigger than the screen
//     1 shop     15x10: exactly one screen
//     2 forest   44x10: a long road that scrolls sideways
//     3 glade    15x10: the backdrop for battles
// =====================================================================

import { asciiMap, firstMap, addMap } from './util.js';
import { T, PAL } from './lantern-art.js';

const flip = (tile) => ({ tile, flipX: true });

// What each character means outdoors.
//   ground: 'grass' | 'path' | 'water' | a tile     thing: layer 1     top: layer 2, same tile
//   above: layer 2, one tile up                      built: a wall, so paths run right up to it
const OUTDOORS = {
  '.': {},
  '*': { ground: T.FLOWERS },
  '=': { ground: 'path' },
  '~': { ground: 'water' },
  '^': { thing: T.LEAVES },
  T: { thing: T.TRUNK, above: T.TREETOP },
  b: { thing: T.BUSH },
  o: { thing: T.ROCK },
  P: { thing: T.SIGN },
  F: { thing: T.FENCE },
  L: { thing: T.POST, above: T.LANTERN },
  s: { thing: T.STUMP },
  S: { thing: T.FLASK },
  // a house, left to right: roof top "ABBC", roof bottom "ammc", wall "[WOGDX]"
  A: { top: T.ROOF_TOP_END }, B: { top: T.ROOF_TOP }, C: { top: flip(T.ROOF_TOP_END) },
  a: { thing: T.ROOF_END, built: true }, m: { thing: T.ROOF, built: true }, c: { thing: flip(T.ROOF_END), built: true },
  '[': { thing: T.WALL_END, built: true }, ']': { thing: flip(T.WALL_END), built: true },
  W: { thing: T.WALL, built: true }, O: { thing: T.WINDOW, built: true }, G: { thing: T.SHOP_SIGN, built: true },
  D: { thing: T.DOOR, built: true }, X: { thing: T.DOOR_SHUT, built: true },
};

// Indoors the ground is floorboards, and '#' is the darkness outside the room.
const INDOORS = {
  '.': {},
  '#': { ground: T.DARK },
  w: { ground: T.BACK_WALL }, k: { ground: T.SHELF }, n: { ground: T.IN_WINDOW },
  c: { thing: T.COUNTER }, t: { thing: T.TABLE }, r: { thing: T.BARREL },
  u: { ground: T.RUG }, d: { ground: T.MAT }, E: { ground: T.WAY_OUT },
};

const VILLAGE = [
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
  '^TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT^',
  '^T...ABBBC....*.......ABBC...*T^',
  '^T.*.ammmc.T..........ammc....T^',
  '^T...[GDO]............[XO]....T^',
  '^T.....=...............=......T^',
  '^T..T..=....*..........=..b...T^',
  '^T.....=...............=......T^',
  '^T.*...=....FFFFFFF....=...*..T^',
  '^T.....=......*L*......=....P.T^',
  '^T.....=========================',
  '^T.....=========================',
  '^TABBC.=....*.......T.........T^',
  '^Tammc.=...............b......T^',
  '^T[OX].=............~~~~~.....T^',
  '^T..=..=...........~~~~~~~....T^',
  '^T..====...........~~~~~~~....T^',
  '^T.......*...T......~~~~~..o..T^',
  '^T..T...........*.............T^',
  '^T.......b.........T......*...T^',
  '^T............................T^',
  '^TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT^',
];

const SHOP = [
  '###############',
  '#wkkwnwwwnwkkw#',
  '#.........rr..#',
  '#cccc.........#',
  '#.............#',
  '#....uuu...t..#',
  '#....uuu......#',
  '#.............#',
  '#......d......#',
  '#######E#######',
];

const FOREST = [
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'T...*....T.......b...TT....T......*.......T^',
  'T..P......*..........TT..........b....P...T^',
  '===========.......=========.....======S.T^^^',
  'T.........=========..bb...=========......T^^',
  'T....T.........*.....bb...*.......T.......T^',
  'T..*.......T.........TT.....T.......*.....T^',
  'T....................TT...................T^',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];

const GLADE = [
  '^^^^^^^^^^^^^^^',
  'TTTTTTTTTTTTTTT',
  '....*......b...',
  '...............',
  '.*.........*...',
  '...............',
  '......*........',
  '..............*',
  '...*...........',
  '...............',
];

/** Put one big tile (2x2 tiles) on a map layer; asciiMap does the flipping. */
function big(cart, m, layer, x, y, entry) {
  asciiMap(cart, m, layer, ['x'], { x: entry }, { cell: 2, x, y });
}

/** Build one map from its rows of characters. */
function build(cart, m, rows, legend, floor) {
  rows.forEach((row, y) => {
    if (row.length !== rows[0].length) throw new Error(`lantern map ${m}: row ${y} is ${row.length} wide, expected ${rows[0].length}`);
  });
  const at = (x, y) => legend[rows[y]?.[x]];
  // Does the path (or pond) stop on this side? Map edges and walls count as "carries on".
  const stops = (x, y, kind) => { const n = at(x, y); return !!n && !n.built && n.ground !== kind; };
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const e = legend[ch];
    if (!e) throw new Error(`lantern map ${m}: nothing is drawn as "${ch}"`);
    let ground = e.ground ?? floor;
    if (ground === 'grass') ground = (x * 7 + y * 13) % 5 === 0 ? T.TUFTS : T.GRASS;   // sprinkle some tufts about
    if (ground === 'path' || ground === 'water') {
      const edges = (stops(x, y - 1, ground) ? 1 : 0) + (stops(x + 1, y, ground) ? 2 : 0) + (stops(x, y + 1, ground) ? 4 : 0) + (stops(x - 1, y, ground) ? 8 : 0);
      ground = (ground === 'path' ? T.PATH_EDGES : T.WATER_EDGES) + edges * 2;
    }
    big(cart, m, 0, x, y, ground);
    if (e.thing) big(cart, m, 1, x, y, e.thing);
    if (e.top) big(cart, m, 2, x, y, e.top);
    if (e.above && y > 0) big(cart, m, 2, x, y - 1, e.above);
  }));
}

/**
 * The pool of light under the lantern. Nothing new is drawn: the map cells near the
 * post simply use a different palette (a copy of the land or town colours). By day
 * the copies look the same; when the lantern is lit the game brightens only them.
 * Two rings, bright then soft, make the edge of the pool gentler.
 */
function lamplight(cart, m, cx, cy) {
  const map = cart.maps[m];
  const swap = { [PAL.LAND]: [PAL.LAND_LIT, PAL.LAND_GLOW], [PAL.TOWN]: [PAL.TOWN_LIT, PAL.TOWN_GLOW] };
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const far = Math.hypot(x * 8 + 4 - cx, (y * 8 + 4 - cy) * 1.3);   // squashed: a pool on the ground is an oval
      if (far > 62) continue;
      for (const cells of map.layers) {
        const cell = cells[y * map.w + x], to = swap[cell >> 12];
        if (cell && to) cells[y * map.w + x] = (cell & 0x0fff) | ((far < 38 ? to[0] : to[1]) << 12);   // the palette is the top 4 bits
      }
    }
  }
}

export function addMaps(cart) {
  build(cart, firstMap(cart, 'village', 64, 44), VILLAGE, OUTDOORS, 'grass');
  lamplight(cart, 0, 15 * 16 + 8, 9 * 16 + 12);
  build(cart, addMap(cart, 'shop', 30, 20), SHOP, INDOORS, T.FLOOR);
  build(cart, addMap(cart, 'forest', 88, 20), FOREST, OUTDOORS, 'grass');
  build(cart, addMap(cart, 'glade', 30, 20), GLADE, OUTDOORS, 'grass');
}
