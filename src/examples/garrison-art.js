// =====================================================================
//  garrison-art.js: colours and pictures for the "Tidewatch" example
// ---------------------------------------------------------------------
//  Everything here could be drawn by hand in the ART tab; it is written
//  as text so the example can live in the source tree. Most pictures
//  are the same on the left and the right, so only the LEFT HALF is
//  typed and mirror() makes the rest.
//
//  Which tile is what (state.js in the game has the same numbers as T):
//
//    tile        what                                   palette
//    1-4         dry sand, four speckle patterns        1
//    5, 6        wet sand (the road), two patterns      1
//    7           sea water                              1
//    8, 9        heart, shell (the money)               0
//    10, 11      pause bars, play triangle              0
//    16-21       small creature icons for the "next     3
//                wave" strip: scuttler, hermit, gull,
//                nurse, clam, king
//    64 (2x2)    rock                                   1
//    66 (2x2)    dune grass (build here, no walking)    1
//    68 (2x2)    the sandcastle                         1
//    70 (2x2)    a burrow (where creatures come out)    1
//    128-138     towers, 16x16 each: sling, mortar,     2
//                kelp, anemone, lamp, driftwood
//    192-214     creatures, 16x16, two steps each:      3
//                scuttler, hermit, gull, jelly, nurse, clam
//    256-259     sand flea and jellet, 8x8, two steps   3
//    260, 263    the king crab, 24x24, two steps        3
//
//  Palettes: 0 words and buttons, 1 the beach, 2 towers, 3 creatures,
//  4 all white (a creature flashes when hit), 5 all dim (things you
//  cannot afford), 6 and 7 the two upgrade paths (palette 2 with the
//  wood recoloured).
// =====================================================================

import { palette, art, fillTile, anim } from './util.js';

// art() with a safety net: a row that is too short or long is a typo, so say so.
function draw(cart, n, pal, width, rows) {
  rows.forEach((r, i) => { if (r.length !== width) throw new Error(`garrison: art for tile ${n}, row ${i} is ${r.length} wide, not ${width}`); });
  art(cart, n, pal, rows);
}
// left half -> whole picture
const mirror = (rows) => rows.map((r) => r + [...r].reverse().join(''));
// the same picture with some rows swapped for others: a cheap second animation frame
const swap = (rows, from, others) => rows.map((r, i) => (i >= from && i < from + others.length ? others[i - from] : r));

// A speckled 8x8 tile: mostly `base`, with other slots sprinkled by a little sum
// (the same every time, so the sheet never changes between builds).
function speckle(cart, n, pal, base, specks, salt) {
  fillTile(cart, n, pal, base);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const h = ((x * 73 + y * 151 + salt * 97) ^ (x * y * 31 + salt * 13)) % 61;
    for (const [slot, below] of specks) if (h < below) { cart.tiles[n * 64 + y * 8 + x] = slot; break; }
  }
}

const UI = ['#000000', '#1b1830', '#fff4dc', '#8d93b0', '#e04f4f', '#f0a020', '#ffd75e', '#5fbf6a', '#3fb6a8', '#4a8fe0',
  '#f9a0ae', '#2a2748', '#454273', '#9a6ad0', '#b9945a', '#ffffff'];
//             0 clear    1 outline  2 sand lt  3 sand     4 sand dk  5 wet      6 wet dk   7 rock lt  8 rock     9 rock dk
const LAND = ['#000000', '#4a3a2a', '#f6e6b4', '#ecd596', '#d9bd7c', '#bfa06c', '#a2855a', '#b8b2c0', '#8a8498', '#5c566a',
  // a grass   b grass dk c water    d foam     e shade    f flag
  '#86b860', '#4f8a48', '#5ab4d6', '#b6e6f0', '#c9a45e', '#e0504f'];
//              0 clear    1 outline  2 white    3 wood lt  4 wood     5 wood dk  6 stone lt 7 stone    8 leaf lt  9 leaf
const TOWER = ['#000000', '#2a2238', '#fff8e8', '#c98f52', '#9a6238', '#6a4028', '#c4c0cc', '#8c879a', '#9bdc6c', '#4fa052',
  // a pink    b magenta  c lamp     d orange   e sky      f navy
  '#f08ab8', '#b0447e', '#ffe066', '#f09a30', '#58b8e8', '#2f5a9a'];
//              0 clear    1 outline  2 white    3 crab lt  4 crab     5 crab dk  6 shell lt 7 shell    8 flea lt  9 flea
const CREEP = ['#000000', '#2a1c2a', '#ffffff', '#f6906a', '#d84c3a', '#8a2a2c', '#f0d49c', '#b88850', '#b4dc50', '#5c8c2c',
  // a jelly lt b jelly   c jelly dk d gull     e gold     f pink
  '#dcb0fa', '#a868e0', '#6a3aa8', '#b8c0d0', '#f8c030', '#f8a0b0'];

export function colours(cart) {
  palette(cart, 0, UI);
  palette(cart, 1, LAND);
  palette(cart, 2, TOWER);
  palette(cart, 3, CREEP);
  palette(cart, 4, CREEP.map((c, i) => (i === 0 ? c : '#ffffff')));
  palette(cart, 5, TOWER.map((c, i) => (i === 0 ? c : i === 1 ? '#2a2238' : i % 2 ? '#5a5672' : '#6e6a88')));
  // The two upgrade paths: the same tower pictures with warmer or cooler wood and trim.
  const recolour = (swaps) => TOWER.map((c, i) => swaps[i] || c);
  palette(cart, 6, recolour({ 3: '#f0a070', 4: '#d05a48', 5: '#8a2c34', 6: '#f0d8b0', 7: '#c09868' }));
  palette(cart, 7, recolour({ 3: '#8cc8e8', 4: '#4a88c8', 5: '#2c4c8a', 6: '#d0e4f0', 7: '#88a4c0' }));
}

function land(cart) {
  speckle(cart, 1, 1, 3, [[2, 5], [4, 9]], 1);
  speckle(cart, 2, 1, 3, [[2, 3], [4, 6]], 2);
  speckle(cart, 3, 1, 3, [[4, 4], [2, 9]], 3);
  speckle(cart, 4, 1, 3, [[2, 2], [4, 4]], 4);
  speckle(cart, 5, 1, 5, [[6, 8], [4, 10]], 5);
  speckle(cart, 6, 1, 5, [[6, 5], [4, 6]], 6);
  draw(cart, 7, 1, 8, ['cccccccc', 'ccddcccc', 'cccccccc', 'cccccddc', 'cccccccc', 'cdcccccc', 'cccccccc', 'ccccdccc']);

  draw(cart, 64, 1, 16, [
    '................',
    '......1111......',
    '....11777711....',
    '...1777777781...',
    '..177777778881..',
    '.17787777788881.',
    '.17777777888881.',
    '1777777788888991',
    '1777778888889991',
    '1778888888899991',
    '1888888889999991',
    '.18888999999991.',
    '.11999999999911.',
    '..441111111144..',
    '...4444444444...',
    '................',
  ]);
  draw(cart, 66, 1, 16, [
    '................',
    '................',
    '...a............',
    '..a.a...........',
    '..aba.a.........',
    '...bab..........',
    '...bb...........',
    '..........a.....',
    '.........a.a.a..',
    '.........aba.a..',
    '..........bab...',
    '..........bb....',
    '....a...........',
    '...aba..........',
    '....b...........',
    '................',
  ]);
  draw(cart, 68, 1, 16, mirror([
    '.......1',
    '......1f',
    '......1f',
    '......11',
    '.11..122',
    '1221.122',
    '12211223',
    '12222233',
    '1223333e',
    '.123333e',
    '.12331ee',
    '.1233111',
    '.1233111',
    '12233111',
    '11111111',
    '........',
  ]));
  draw(cart, 70, 1, 16, mirror([
    '........',
    '........',
    '........',
    '.....444',
    '...44111',
    '..441111',
    '.4411111',
    '.4411111',
    '.4411111',
    '..441111',
    '..244111',
    '...22444',
    '.....222',
    '........',
    '........',
    '........',
  ]));
}

function icons(cart) {
  draw(cart, 8, 0, 8, ['........', '.11.11..', '1441441.', '14a4441.', '1444441.', '.14441..', '..141...', '...1....']);
  draw(cart, 9, 0, 8, ['..1111..', '.162621.', '16262621', '16262621', '16565651', '.155551.', '..1111..', '........']);
  draw(cart, 10, 0, 8, ['........', '.22..22.', '.22..22.', '.22..22.', '.22..22.', '.22..22.', '.22..22.', '........']);
  draw(cart, 11, 0, 8, ['........', '.22.....', '.2222...', '.222222.', '.222222.', '.2222...', '.22.....', '........']);
  // creature icons for the strip that shows what the next wave brings
  draw(cart, 16, 3, 8, ['1.1..1.1', '141..141', '.1.11.1.', '.143341.', '14444441', '.144441.', '1.1111.1', '........']);
  draw(cart, 17, 3, 8, ['..1111..', '.166771.', '16776761', '16667771', '.111111.', '1.3443.1', '.1.11.1.', '........']);
  draw(cart, 18, 3, 8, ['...11...', '...e2...', '11.22.11', '1dd22dd1', '.1d22d1.', '..1221..', '...11...', '........']);
  draw(cart, 19, 3, 8, ['.1....1.', '..1111..', '.1f24f1.', '.1f44f1.', '.1ffff1.', '..1ff1..', '.1.11.1.', '........']);
  draw(cart, 20, 3, 8, ['........', '..1111..', '.167671.', '16767671', '11111111', '1d1dd1d1', '.177771.', '..1111..']);
  draw(cart, 21, 3, 8, ['.e.ee.e.', '.eeeeee.', '1.1bb1.1', '1b1221b1', '.1bbbb1.', '.1cccc1.', '1.1111.1', '........']);
}

function towers(cart) {
  // the pebble sling: a forked post with a stone in the pouch
  draw(cart, 128, 2, 16, mirror([
    '........', '.11.....', '1341....', '1341...1', '.1341.16', '.13441.1', '..134411', '...13444',
    '....1344', '.....134', '.....134', '...11134', '..166134', '.1667777', '.1111111', '........',
  ]));
  // the urchin mortar: a squat stone pot on a wooden sledge
  draw(cart, 130, 2, 16, mirror([
    '........', '........', '.....111', '....1555', '...16111', '..166777', '..167777', '..167777',
    '.1667777', '.1677777', '.1677777', '11111111', '13444444', '13444444', '.1111111', '........',
  ]));
  // the kelp snare: fronds that reach out and tangle
  draw(cart, 132, 2, 16, mirror([
    '........', '....1...', '...181.1', '...181.1', '.1.1981.', '181.1981', '181.1981', '1981.198',
    '.1981198', '.1981989', '..198989', '..119899', '.1661999', '16677111', '.1111111', '........',
  ]));
  // the stinging anemone
  draw(cart, 134, 2, 16, mirror([
    '........', '..1....1', '.1a1..1a', '.1a1..1a', '..1a1.1a', '1.1a1.1b', 'a1.1a11b', '1a11abab',
    '.1ababbb', '.1abbbbb', '..1bbbbb', '..1bbbbb', '.1667777', '16677777', '.1111111', '........',
  ]));
  // the lighthouse lamp
  draw(cart, 136, 2, 16, mirror([
    '.......1', '......1f', '.....1ff', '....1111', '....1ccc', '....1c2c', '....1111', '....1222',
    '....1ddd', '...12222', '...1dddd', '...12222', '..1ddddd', '.1667777', '.1111111', '........',
  ]));
  // driftwood: a stack of planks that only gets in the way
  draw(cart, 138, 2, 16, [
    '................', '................', '................', '................',
    '...1111111111...', '..133333333341..', '..134444444451..', '.11111111111111.',
    '.13333341333341.', '.13444451344451.', '1111111111111111', '1333341333341341',
    '1344451344451451', '1111111111111111', '................', '................',
  ]);
}

function creatures(cart) {
  const crab = mirror([
    '........', '........', '.11.....', '1341..11', '1441..12', '.141..11', '.1411111', '..114333',
    '...13344', '..113444', '.1.14444', '1.114445', '..1.1555', '.1.1.111', '.1..1...', '........',
  ]);
  draw(cart, 192, 3, 16, crab);
  draw(cart, 194, 3, 16, swap(crab, 10, mirror(['...14444', '.1114445', '1.1.1555', '..1..111', '...1....'])));

  const hermit = mirror([
    '........', '.....111', '...11666', '..166677', '.1667766', '.1677666', '16776667', '16666677',
    '17777777', '.1111111', '.1.13334', '1.114244', '..1.1444', '.1...111', '........', '........',
  ]);
  draw(cart, 196, 3, 16, hermit);
  draw(cart, 198, 3, 16, swap(hermit, 10, mirror(['...13334', '.1114244', '1.1.1444', '.....111'])));

  // the gull is seen from above, beak up; the game turns it to face the way it flies
  draw(cart, 200, 3, 16, mirror([
    '........', '........', '.......1', '......1e', '......12', '.11...12', '1dd11122', '1ddd2222',
    '.1dd2222', '..11d222', '....1d22', '.....1d2', '.....1d2', '......1d', '.......1', '........',
  ]));
  draw(cart, 202, 3, 16, mirror([
    '........', '........', '.......1', '......1e', '......12', '......12', '....1122', '..11d222',
    '.1dd2222', '1ddd1d22', '1dd1.1d2', '.11..1d2', '.....1d2', '......1d', '.......1', '........',
  ]));

  const jelly = mirror([
    '........', '.....111', '...11aaa', '..1aaaab', '.1aa2abb', '.1a2abbb', '1aaabbbb', '1abbbb1b',
    '1bbbbb1b', '1bbbbbbb', '.1cbcbbc', '.1c1c11c', '.c.1c..c', '.c..c..c', '..c....c', '........',
  ]);
  draw(cart, 204, 3, 16, jelly);
  draw(cart, 206, 3, 16, swap(jelly, 11, mirror(['.1c1c11c', '..c1c..c', '.c..c.c.', '.c...c..'])));

  // the nurse shrimp wears a red cross
  const nurse = mirror([
    '........', '..1.....', '...1....', '....1111', '...1ffff', '..1fff24', '..1f1f44', '..1fff24',
    '..13ffff', '...13fff', '..1.13ff', '.1..1333', '....1.11', '...1..1.', '........', '........',
  ]);
  draw(cart, 208, 3, 16, nurse);
  draw(cart, 210, 3, 16, swap(nurse, 10, mirror(['...113ff', '..1.1333', '.1..1.11', '......1.'])));

  const clam = mirror([
    '........', '........', '........', '....1111', '..116767', '.1676767', '16767676', '16767676',
    '11111111', '1d121ddd', '11111111', '17777777', '.1777777', '..117777', '....1111', '........',
  ]);
  draw(cart, 212, 3, 16, clam);
  draw(cart, 214, 3, 16, swap(clam, 3, mirror(['........', '....1111', '..116767', '.1676767', '16767676', '11111111', '1d121ddd'])));

  draw(cart, 256, 3, 8, ['........', '...11...', '..1881..', '.128821.', '.188881.', '..1991..', '.1.11.1.', '1......1']);
  draw(cart, 257, 3, 8, ['........', '...11...', '..1881..', '.128821.', '.188881.', '..1991..', '..1111..', '.1....1.']);
  draw(cart, 258, 3, 8, ['..1111..', '.1aabb1.', '1a1bb1b1', '1abbbbb1', '.1cbbc1.', '.c.cc.c.', '.c.c..c.', '........']);
  draw(cart, 259, 3, 8, ['..1111..', '.1aabb1.', '1a1bb1b1', '1abbbbb1', '.1cbbc1.', '..c..c..', '.c..c.c.', '........']);

  const king = mirror([
    '............', '........1.1.', '.......1e1e1', '.......1eeee', '.1111..11111', '1abbb1..1221',
    '1bb1bb1.1211', '1bb11b1..11a', '.1bb1b111aab', '..1bbb1aabbb', '...1111abbbb', '....1aabbbbb',
    '...1aabbbbbb', '...1abbbbbbb', '...1bbbbbbbc', '..11bbbbbbcc', '.1.1cbbbcccc', '1..11ccccccc',
    '..1.c1111111', '.1.1.1..1...', '1..1..1..1..', '..1...1.....', '............', '............',
  ]);
  draw(cart, 260, 3, 24, king);
  draw(cart, 263, 3, 24, swap(king, 16, mirror(['...1cbbbcccc', '.1111ccccccc', '1.1.c1111111', '..1.1...1...', '.1...1...1..', '.....1......'])));
}

export function addArt(cart) {
  colours(cart);
  land(cart);
  icons(cart);
  towers(cart);
  creatures(cart);
  // named animations, so the ART tab shows the walks and the game can say aspr("scuttler")
  anim(cart, 'scuttler', 2, 2, [192, 194], 10);
  anim(cart, 'hermit', 2, 2, [196, 198], 14);
  anim(cart, 'gull', 2, 2, [200, 202], 9);
  anim(cart, 'jelly', 2, 2, [204, 206], 16);
  anim(cart, 'nurse', 2, 2, [208, 210], 10);
  anim(cart, 'clam', 2, 2, [212, 214], 18);
  anim(cart, 'flea', 1, 1, [256, 257], 5);
  anim(cart, 'jellet', 1, 1, [258, 259], 9);
  anim(cart, 'king', 3, 3, [260, 263], 16);
}
