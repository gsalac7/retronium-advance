// =====================================================================
//  beatline-art.js: colours and pictures for "Beatline Junction"
// ---------------------------------------------------------------------
//  Palettes (16 colours each; a colour number is palette * 16 + slot):
//
//    0      the screen: night blues, cream text, the judgement colours
//    1      the backdrop: sky bands, hills, stars. The GAME repaints
//           this one every frame (it pulses on beats and changes with
//           the bars), so nothing else may use it
//    2-5    one per lane, all laid out the same way (1 dark, 2 middle,
//           3 light, 4 shine, 5 very dark, 6 dim). One note picture
//           drawn with { pal: 2 + lane } gives four colours of note
//    6      Pip the owl          7  the train          8  a missed note (grey)
//
//  The small pictures are typed as rows of characters. The train and
//  the hills are drawn by little formulas instead: wheels are circles,
//  hills are sums of sine waves that join up at the edges so the strip
//  can scroll round and round.
// =====================================================================

import { palette, art, anim, firstMap, setCell } from './util.js';

export const T = {
  note: 1, ring: 4,
  left: 8, right: 9, up: 10, down: 11, star: 12, starOff: 13, finger: 14, lamp: 15,
  owl: 64, owlBob: 67, owlCheer: 70, owlSad: 73,
  engine: 160, engine2: 165, coach: 170, coach2: 174,
  far: 384, near: 480,
};

const NOTE = [
  '....1111111111111111....',
  '..11333333333333332211..',
  '.1334433333333333322221.',
  '.1344333333333333222221.',
  '.1333333333333322222221.',
  '.1332222222222222222221.',
  '..11222222222222222211..',
  '....1111111111111111....',
];
const RING = [
  '....2222222222222222....',
  '..22................22..',
  '.2....................2.',
  '.2....................2.',
  '.2....................2.',
  '.2....................2.',
  '..22................22..',
  '....2222222222222222....',
];
const ARROW = ['...2....', '..22....', '.2222222', '22222222', '.2222222', '..22....', '...2....', '........'];
const STAR = ['...6....', '...6....', '.66666..', '6666666.', '.66666..', '.66.66..', '.6...6..', '........'];
const FINGER = ['..22....', '..22....', '..2222..', '..222222', '2.222222', '22222222', '.222222.', '..2222..'];
const LAMP = ['..3333..', '...33...', '..5555..', '.566665.', '.566665.', '.566665.', '..5555..', '...33...'];

const OWL = [
  '........................',
  '.......7777777777.......',
  '......777777777777......',
  '......788888888887......',
  '.....77777777777777.....',
  '....1111111111111111....',
  '...122222222222222221...',
  '..12244444222244444221..',
  '..12444444422444444421..',
  '..12445544422445544421..',
  '..12445544466445544421..',
  '..12444444666644444421..',
  '..12244444266244444221..',
  '..12222222222222222221..',
  '.1922223333333333222291.',
  '.1992233333333333322991.',
  '.1992333233323332332991.',
  '.1992333333333333332991.',
  '.1992333323332333332991.',
  '..19223333333333332291..',
  '..11222333333333322211..',
  '....1222222222222221....',
  '.....111aa1111aa111.....',
  '......aaaa....aaaa......',
];
const swap = (rows, at, lines) => rows.map((r, i) => (i >= at && i < at + lines.length ? lines[i - at] : r));
// tuck the wings in: the brown at each edge of a row becomes empty space
const tuck = (r) => { const f = (s) => s.replace(/^(\.*)19+/, (m) => '.'.repeat(m.length - 1) + '1'); return [...f([...f(r)].reverse().join(''))].reverse().join(''); };
const OWL_BOB = ['........................', ...OWL.slice(0, 21), OWL[22], OWL[23]];
const OWL_SAD = swap(OWL, 8, ['..12444444422444444421..', '..12411114422411114421..', '..12444444466444444421..']);
const OWL_CHEER = swap(OWL, 9, ['..12441144422441144421..', '9.12414414466414414421.9'])
  .map((r, i) => (i === 11 || i === 12 ? '99' + r.slice(2, 22) + '99' : i === 13 ? '.9' + r.slice(2, 22) + '9.' : i >= 14 && i <= 19 ? tuck(r) : r));

// ---- a tiny drawing board for the pictures made by formula ----
function board(w, h) {
  const px = Array.from({ length: h }, () => new Array(w).fill('.'));
  const b = {
    dot(x, y, c) { if (x >= 0 && y >= 0 && x < w && y < h) px[y][x] = c; },
    box(x, y, bw, bh, fill, edge = fill) {
      for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) b.dot(x + i, y + j, i === 0 || j === 0 || i === bw - 1 || j === bh - 1 ? edge : fill);
    },
    disc(cx, cy, r, fill, edge = fill) {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        const d = Math.hypot(i, j);
        if (d <= r + 0.3) b.dot(cx + i, cy + j, d > r - 0.8 ? edge : fill);
      }
    },
    rows: () => px.map((r) => r.join('')),
  };
  return b;
}

// A wheel with two spokes. `turn` picks which way the spokes point, so two pictures make it roll.
function wheel(b, cx, cy, turn) {
  b.disc(cx, cy, 3, '7', '1');
  for (let k = -2; k <= 2; k++) { if (turn) { b.dot(cx + k, cy + k, '8'); b.dot(cx + k, cy - k, '8'); } else { b.dot(cx + k, cy, '8'); b.dot(cx, cy + k, '8'); } }
  b.dot(cx, cy, '5');
}

function engine(turn) {
  const b = board(40, 24);
  b.box(28, 2, 4, 7, '8', '1'); b.box(27, 1, 6, 2, '5', '1');            // chimney
  b.box(20, 5, 5, 4, '5', '1');                                          // dome
  b.box(14, 8, 23, 9, '2', '1');                                         // boiler
  for (let x = 15; x < 36; x++) { b.dot(x, 9, '3'); b.dot(x, 13, '5'); }
  b.box(1, 4, 14, 13, '2', '1'); b.box(0, 3, 16, 2, 'a', '1');           // cab and its roof
  b.box(3, 7, 5, 5, '6', '1'); b.box(9, 7, 4, 5, '6', '1');
  b.box(0, 16, 38, 3, '4', '1');                                         // the red frame
  for (let k = 0; k < 4; k++) { b.dot(36 + k, 17 + k, '1'); b.dot(36 + k, 18 + k, '8'); b.dot(35 + k, 19 + Math.min(k, 2), '8'); }   // cowcatcher
  b.dot(37, 10, '5'); b.dot(37, 11, '5'); b.dot(38, 10, '6'); b.dot(38, 11, '6');   // head lamp
  [6, 17, 28].forEach((x) => wheel(b, x, 20, turn));
  return b.rows();
}

function coach(turn) {
  const b = board(32, 24);
  b.box(1, 5, 30, 12, '4', '1'); b.box(0, 3, 32, 3, 'a', '1');
  for (let k = 0; k < 4; k++) b.box(3 + k * 7, 7, 5, 5, '6', '1');
  for (let x = 2; x < 30; x++) b.dot(x, 14, '5');
  b.box(1, 16, 30, 3, '8', '1');
  [7, 24].forEach((x) => wheel(b, x, 20, turn));
  return b.rows();
}

// Hills: the height at x is a few sine waves added up. Every wave fits a whole number of
// times into 240 pixels, so the right edge meets the left edge and the strip can wrap.
function hills(h, waves, fill, edge, extras) {
  const b = board(240, h);
  for (let x = 0; x < 240; x++) {
    let top = h * 0.45;
    for (const [n, size, shift] of waves) top += Math.sin(x / 240 * Math.PI * 2 * n + shift) * size;
    top = Math.max(1, Math.round(top));
    for (let y = top; y < h; y++) b.dot(x, y, y === top ? edge : fill);
    extras?.(b, x, top);
  }
  return b.rows();
}

export function addArt(cart) {
  palette(cart, 0, ['#0b0d1e', '#151a36', '#fff4dc', '#8f97b8', '#e2574c', '#f09a4a', '#ffd166', '#7fd18b',
    '#2d3a6e', '#5cc8e8', '#3a2a4a', '#b07cd8', '#f29bb8', '#6b4a3a', '#1c2447', '#46558f']);
  palette(cart, 1, [null, '#0e1230', '#1a1f4a', '#2c2a5e', '#553a6e', '#1d2a55', '#101832', '#fff4dc', '#ffd166', '#2f4078', '#fff0c0', '#d8c890']);
  const lane = (dark, mid, light, shine, deep, dim) => [null, dark, mid, light, shine, deep, dim];
  palette(cart, 2, lane('#7a4a12', '#f0a030', '#ffd166', '#fff4c0', '#2a1f14', '#a86a1c'));
  palette(cart, 3, lane('#1f6b55', '#3fc49a', '#8ff0c8', '#e6fff4', '#10261f', '#2a8f70'));
  palette(cart, 4, lane('#24508f', '#4a9cf0', '#9ad0ff', '#eaf6ff', '#121f38', '#346fb8'));
  palette(cart, 5, lane('#8f2f52', '#f0608f', '#ffa6c4', '#ffeaf2', '#2e1420', '#b8456c'));
  palette(cart, 8, lane('#2a2e45', '#4a4f6e', '#6a7090', '#8f97b8', '#1a1c2c', '#3a3f5a'));     // a missed note goes grey
  palette(cart, 6, [null, '#2a1c1a', '#8a5a3c', '#f0dcb0', '#fff8ea', '#1d1b26', '#f09a4a', '#2f5d8c', '#ffd166', '#6b4630', '#e98b4b']);
  palette(cart, 7, [null, '#1a1626', '#2f7d5b', '#58b07e', '#c8553d', '#ffd166', '#fff0b0', '#8f97b8', '#46506e', '#ffffff', '#1f5a44']);

  art(cart, T.note, 2, NOTE);
  art(cart, T.ring, 2, RING);
  const flipX = (rows) => rows.map((r) => [...r].reverse().join(''));
  const turn = (rows) => rows.map((_, y) => rows.map((r) => r[y]).join(''));      // swap x and y: left becomes up
  art(cart, T.left, 0, ARROW); art(cart, T.right, 0, flipX(ARROW));
  art(cart, T.up, 0, turn(ARROW)); art(cart, T.down, 0, turn(flipX(ARROW)));
  art(cart, T.star, 0, STAR); art(cart, T.starOff, 0, STAR.map((r) => r.replace(/6/g, 'f')));
  art(cart, T.finger, 0, FINGER); art(cart, T.lamp, 0, LAMP);
  art(cart, T.owl, 6, OWL); art(cart, T.owlBob, 6, OWL_BOB); art(cart, T.owlCheer, 6, OWL_CHEER); art(cart, T.owlSad, 6, OWL_SAD);
  art(cart, T.engine, 7, engine(0)); art(cart, T.engine2, 7, engine(1));
  art(cart, T.coach, 7, coach(0)); art(cart, T.coach2, 7, coach(1));
  anim(cart, 'engine', 5, 3, [T.engine, T.engine2], 5);
  anim(cart, 'coach', 4, 3, [T.coach, T.coach2], 5);
  anim(cart, 'owl', 3, 3, [T.owl, T.owlBob], 30);

  art(cart, T.far, 1, hills(24, [[2, 5, 0], [5, 3, 1], [9, 1.5, 2]], '5', '9'));
  art(cart, T.near, 1, hills(32, [[1, 4, 3], [3, 3, 0.5], [7, 2, 1]], '6', '5', (b, x, top) => {
    // a little house with a lit window every 60 pixels, and a fir tree between them
    if (x % 60 === 20) { b.box(x, top - 6, 7, 7, '6'); b.dot(x + 2, top - 3, '8'); b.dot(x + 3, top - 3, '8'); b.dot(x + 3, top - 7, '6'); b.dot(x + 2, top - 7, '6'); b.dot(x + 4, top - 7, '6'); }
    if (x % 60 === 50) for (let k = 0; k < 8; k++) for (let i = -Math.floor(k / 2); i <= Math.floor(k / 2); i++) b.dot(x + i, top - 8 + k, '6');
  }));

  // One screen of map: the far hills on layer 0, the near ones on layer 1. Both wrap as they scroll.
  firstMap(cart, 'backdrop', 30, 20);
  for (let x = 0; x < 30; x++) {
    for (let y = 0; y < 3; y++) setCell(cart, 0, 0, x, 13 + y, T.far + x + y * 32, { pal: 1 });
    for (let y = 0; y < 4; y++) setCell(cart, 0, 1, x, 16 + y, T.near + x + y * 32, { pal: 1 });
  }
}
