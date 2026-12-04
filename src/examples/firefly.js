// =====================================================================
//  firefly.js: the "Firefly Jar" example, a game played with the mouse
// ---------------------------------------------------------------------
//  One screen: a meadow at night. Move a jar with the mouse, click to
//  catch the fireflies drifting past, and let them go when it is full.
//  It is here to show the mouse functions: mouse(), mbtnp(), mwheel()
//  and cursor(). The D-pad and buttons work too. The game's code lives
//  in firefly-code.js.
//
//  Which tile is what (the ART tab shows the same sheet):
//
//    tile    what                               palette
//    1       sky, high up                       0
//    2       where the high sky meets the glow  0
//    3       sky glow near the hills            0
//    4, 10   a big star, a small star           0
//    5, 11   hilltops (two shapes)              0
//    6       hill                               0
//    7       top of the grass                   0
//    8       grass                              0
//    32      the jar (16x16)                    0
//    36      the moon (16x16)                   0
//    38, 39  firefly: wings up, wings down      0, 1 or 2
//
//  Palette 0 is everything. Palettes 1 and 2 are only for the firefly:
//  1 makes its light green (the rare kind), 2 is the dull colour
//  between blinks. The game also changes three sky colours of palette 0
//  as the wheel turns the hour.
// =====================================================================

import { makeCart, palette, art, fillTile, firstMap, setCell, instrument, pattern, song, sfx } from './util.js';
import { FILES } from './firefly-code.js';

// art() with a safety net: a row that is too short or long is a typo, so say so.
function draw(cart, n, pal, width, rows) {
  rows.forEach((r, i) => { if (r.length !== width) throw new Error(`firefly: art for tile ${n}, row ${i} is ${r.length} wide, not ${width}`); });
  art(cart, n, pal, rows);
}

function colours(cart) {
  //             0 clear    1 ink      2 cream    3 sky top  4 sky glow 5 hills    6 grass dk 7 grass
  const night = ['#000000', '#15122b', '#fff6d8', '#2a2850', '#5a4a78', '#262a4a', '#1f4a44', '#2f6b52',
    //           8 grass lt 9 moon     a light    b light dk c glass lt d glass    e lid      f lid dark
    '#4f9a62', '#f6e9a8', '#ffe45c', '#ffb03a', '#d6f1f5', '#86b9d0', '#b07a45', '#74492c'];
  palette(cart, 0, night);
  // The same colours with a different light (slots a and b): green, and switched off.
  palette(cart, 1, night.map((c, i) => (i === 10 ? '#8dffd2' : i === 11 ? '#35c9a0' : c)));
  palette(cart, 2, night.map((c, i) => (i === 10 ? '#8a8450' : i === 11 ? '#5d5a3c' : c)));
}

function tiles(cart) {
  fillTile(cart, 1, 0, 3);
  draw(cart, 2, 0, 8, ['33333333', '34333433', '33333333', '43434343', '34343434', '44444444', '43444344', '44444444']);
  fillTile(cart, 3, 0, 4);
  draw(cart, 4, 0, 8, ['33333333', '33393333', '33929333', '33393333', '33333333', '33333333', '33333333', '33333333']);
  draw(cart, 10, 0, 8, ['33333333', '33333333', '33333333', '33333333', '33333933', '33333333', '33333333', '33333333']);
  draw(cart, 5, 0, 8, ['44444444', '44444444', '44455444', '44555544', '45555554', '55555555', '55555555', '55555555']);
  draw(cart, 11, 0, 8, ['44444444', '44444444', '44444444', '44444455', '54444555', '55445555', '55555555', '55555555']);
  fillTile(cart, 6, 0, 5);
  draw(cart, 7, 0, 8, ['55555555', '55755575', '57557557', '77577577', '77777777', '76777767', '77777777', '77767777']);
  draw(cart, 8, 0, 8, ['77777777', '77677777', '77777787', '77777777', '76777777', '77777677', '77877777', '77777777']);

  // The jar. The middle is see-through, so the sky and the fireflies inside show.
  draw(cart, 32, 0, 16, [
    '................',
    '....ffffffff....',
    '...feeeeeeeef...',
    '...ffffffffff...',
    '....1dddddd1....',
    '...1dc....cd1...',
    '..1dc......cd1..',
    '..1d........d1..',
    '..1d........d1..',
    '..1d........d1..',
    '..1d........d1..',
    '..1d........d1..',
    '..1dc......cd1..',
    '...1dccccccd1...',
    '....11111111....',
    '................',
  ]);

  draw(cart, 36, 0, 16, [
    '................',
    '.....99999......',
    '...999999999....',
    '..99999999999...',
    '..99999992999...',
    '.9999999999999..',
    '.9992999999999..',
    '.9999999999999..',
    '.9999999999999..',
    '.9999999929999..',
    '..99999999999...',
    '..99999999999...',
    '...999999999....',
    '.....99999......',
    '................',
    '................',
  ]);

  // The firefly, wings up and wings down. Slots a and b are its light.
  draw(cart, 38, 0, 8, ['........', '.c....c.', '..c..c..', '...11...', '..1ba1..', '...aa...', '........', '........']);
  draw(cart, 39, 0, 8, ['........', '........', '...11...', '.cc11cc.', '..1ba1..', '...aa...', '........', '........']);
}

function meadow(cart) {
  const m = firstMap(cart, 'meadow', 30, 20);     // 30 x 20 tiles is exactly one screen
  for (let x = 0; x < 30; x++) {
    for (let y = 0; y < 20; y++) {
      let tile = 8;                               // grass at the bottom
      if (y < 8) {
        const n = (x * 7 + y * 13 + x * y) % 23;  // stars sprinkled by a little sum (the same every time)
        tile = n === 0 ? 4 : n === 9 ? 10 : 1;
      } else if (y === 8) tile = 2;
      else if (y < 13) tile = 3;
      else if (y === 13) tile = (x * 5 + 3) % 7 < 3 ? 5 : 11;
      else if (y < 16) tile = 6;
      else if (y === 16) tile = 7;
      setCell(cart, m, 0, x, y, tile);
    }
  }
}

function sounds(cart) {
  instrument(cart, 0, 'music box', { type: 'pulse', duty: 1, d: 7, s: 2, r: 5, vol: 10 });
  instrument(cart, 1, 'warm bass', { type: 'wave', d: 6, s: 10, r: 4, vol: 11 });
  instrument(cart, 2, 'chime', { type: 'pulse', duty: 2, d: 4, s: 6, r: 3, vol: 10 });
  instrument(cart, 3, 'hush', { type: 'noise', d: 2, s: 0, r: 2, vol: 5 });

  // A slow lullaby: two patterns (2 bars each). Channel 0 is the tune, channel 1 the bass.
  const bass = 'C3 . . . . . G3 . . . . . E3 . . . F3 . . . . . C3 . G2 . . . . . . .';
  pattern(cart, 0, 0, 'E5 . . G5 . . C6 . B5 . . G5 . . E5 . A5 . . F5 . . D5 . E5 . . . . . . .', { inst: 0, vol: 11 });
  pattern(cart, 1, 0, 'G5 . . E5 . . C5 . D5 . . F5 . . A5 . G5 . . E5 . . D5 . C5 . . . . . . .', { inst: 0, vol: 11 });
  for (const p of [0, 1]) pattern(cart, p, 1, bass, { inst: 1, vol: 10 });
  song(cart, 0, 'lullaby', { bpm: 84, order: [0, 1] });

  sfx(cart, 0, 'catch', { inst: 2, speed: 3, steps: [['C6', 11], ['E6', 12], ['G6', 12], ['G6', 5]] });
  sfx(cart, 1, 'free', { inst: 0, speed: 4, steps: [['C5', 10], ['E5', 11], ['G5', 11], ['C6', 12], ['E6', 12], ['G6', 12], ['C7', 10], ['C7', 5]] });
  sfx(cart, 2, 'miss', { inst: 3, speed: 3, steps: [['C5', 7], ['C4', 4]] });
  sfx(cart, 3, 'hour', { inst: 2, speed: 3, steps: [['G4', 8], ['D5', 8], ['D5', 3]] });
}

export const example = {
  id: 'firefly',
  title: 'Firefly Jar',
  blurb: 'A cosy one played with the mouse: move a jar around a night meadow, click to catch fireflies, then let them all go. Two short files.',
  tags: ['mouse', 'one screen', 'cosy', 'palette tricks'],
  build() {
    const cart = makeCart('Firefly Jar', FILES);
    colours(cart);
    tiles(cart);
    meadow(cart);
    sounds(cart);
    return cart;
  },
};
