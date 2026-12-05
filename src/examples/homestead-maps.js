// =====================================================================
//  homestead-maps.js: the four maps of "Puddlewick", drawn as text
// ---------------------------------------------------------------------
//  One character is one BIG tile (16x16 pixels, a 2x2 block of cells).
//  Each character puts something on up to three layers at once:
//
//    layer 0  the ground: grass, path, water, soil, floors
//    layer 1  things that stand on it: trees, walls, fences, furniture.
//             The game also writes crops and machines here with mset().
//    layer 3  what you walk BEHIND: tree tops
//
//  The farm's fields are not drawn here. They are plain grass: what is
//  tilled, wet or planted lives in the save file, and farm.js paints
//  it onto this map (see "the map is a picture of the data" in the
//  tutorial).
// =====================================================================

import { addMap, firstMap, asciiMap } from './util.js';
import { T } from './homestead-art.js';

// character -> [ground, thing, overhead]. 0 = leave empty.
const LEGEND = {
  '.': [T.GRASS], ',': [T.TUFTS], 'f': [T.FLOWERS], 'p': [T.PATH], 'w': [T.WATER], 'd': [T.DIRT],
  'T': [T.GRASS, T.TRUNK, T.TREETOP],        // the top goes one tile UP, on layer 3
  'b': [T.GRASS, T.BUSH], 'r': [T.GRASS, T.ROCK], '#': [T.GRASS, T.FENCE], '=': [T.DIRT, T.FENCE],
  'R': [T.GRASS, T.ROOF], 'H': [T.GRASS, T.WALL], 'W': [T.GRASS, T.WINDOW], 'D': [T.PATH, T.DOORWAY], 'L': [T.GRASS, T.DOOR],
  'S': [T.GRASS, T.BIN], 't': [T.DIRT, T.TROUGH], 'G': [T.PATH, T.GATE], 'B': [T.PLANKS], 'k': [T.PLANKS],
  'O': [T.GRASS, T.BOARD], 'c': [T.GRASS, T.COUNTER], 'l': [T.GRASS, T.WELL], 'n': [T.GRASS, T.BENCH],
  // indoors
  'X': [T.DARK, T.DARK], '_': [T.FLOOR], 'a': [T.FLOOR, T.BACKWALL], 'K': [T.FLOOR, T.STOVE], 's': [T.FLOOR, T.SHELF],
  'v': [T.FLOOR, T.IN_WINDOW], 'E': [T.FLOOR, T.BED_HEAD], 'e': [T.FLOOR, T.BED_FOOT], 'o': [T.FLOOR, T.TABLE],
  'u': [T.RUG], 'm': [T.MAT],
};

const FARM = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'T,RRRR.....,.......T=========T',
  'T.RRRR..f..........T=ddddddd=T',
  'T.HDWH.S......,.....=dddtddd=T',
  'T..p.........f......=ddddddd=T',
  'T,.p................dddddddd=T',
  'T..p.....,..........=ddddddd=T',
  'T..p................=========T',
  'T..p..........,..........f...T',
  'T..pppppppppppppppppppppppppGB',
  'T..p.....,...................T',
  'T..p................,........T',
  'Tf.p.........................T',
  'T..p....,.........f..........T',
  'T..p.........................T',
  'T..p..............,......b...T',
  'T,.p...r.....................T',
  'T..p............,.....f......T',
  'T..p.........................T',
  'TTTpTTTTTTTTTTTTTTTTTTTTTTTTTT',
];

const HOME = [
  'XXXXXXXXXXXXXXX',
  'XaaKasaavaaaaaX',
  'X__________E__X',
  'X__________e__X',
  'X____uuu______X',
  'X__o_uuu______X',
  'X_____________X',
  'X_____________X',
  'XXXXXXXmXXXXXXX',
  'XXXXXXXXXXXXXXX',
];

const TOWN = [
  'TTTTTTTTTTTpTTTTTTTTTTTT',
  'T.RRRR.,...p....RRRR..,T',
  'T.HWLH.....p....HLWH...T',
  'T..........p...........T',
  'T.ccc......p.......ccc.T',
  'T..........p...........T',
  'T,...pppppppppppppp....T',
  'T....p......O.....p..f.T',
  'T.f..p..l.........p....T',
  'T....p............p..,.T',
  'T.RRRR........n...p....T',
  'T.HLWH...,.....ccc.....T',
  'T..........f...........T',
  'TTTTTTTTTTTTTTTTTTTTTTTT',
];

const POND = [
  'TTTTTTTTTTTTTTTTTTTT',
  'T..,......f.....,..T',
  'T.....wwwwwwww.....T',
  'T...wwwwwwwwwwww.b.T',
  'T..wwwwwwwwwwwwww..T',
  'Bp.wwwwwwwwwwwwww..T',
  'T.pwwwwwwkwwwwwww.,T',
  'T.p.wwwwwkwwwwww...T',
  'T.pppppppp...f.....T',
  'T,.................T',
  'T...f.......r....,.T',
  'TTTTTTTTTTTTTTTTTTTT',
];

function stamp(cart, m, rows) {
  const pick = (k) => Object.fromEntries(Object.entries(LEGEND).filter(([, e]) => e[k]).map(([ch, e]) => [ch, e[k]]));
  asciiMap(cart, m, 0, rows, pick(0), { cell: 2 });
  asciiMap(cart, m, 1, rows, pick(1), { cell: 2 });
  asciiMap(cart, m, 3, rows, pick(2), { cell: 2, y: -1 });      // tree tops: one tile above their trunks
}

export function addMaps(cart) {
  stamp(cart, firstMap(cart, 'farm', 60, 40), FARM);
  stamp(cart, addMap(cart, 'home', 30, 20), HOME);
  stamp(cart, addMap(cart, 'town', 48, 28), TOWN);
  stamp(cart, addMap(cart, 'pond', 40, 24), POND);
}
