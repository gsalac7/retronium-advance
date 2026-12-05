// =====================================================================
//  skyfire-art.js: the colours, pictures and backdrops of "Emberwing"
// ---------------------------------------------------------------------
//  Small things (bullets, pickups, icons) are typed out as rows of
//  characters. The bird, the ten storm creatures and the three bosses
//  are DRAWN BY CODE from ovals and lines on a scratch canvas and then
//  outlined automatically, which keeps thirty-odd pictures in one style.
//  The three backdrops (one map per stage) are stamped out by code too.
//
//  Which tile is what (T in state.js has the same numbers):
//
//    1        the hitbox dot shown while you hold focus        palette 0
//    2-5      enemy bullets: pellet, orb, diamond, big orb     8 (or 9)
//    6-9      your shots: spark, fan pellet, lance, seeker     7
//    10-13    pickups: Power, Bomb, medal, 1UP                 7
//    14-17    weapon icons: spark, fan, lance, seekers         7
//    18, 19   HUD icons: a life, a bomb                        7
//    64-69    Emberwing, 16x16, three wing positions           2
//    128-159  creatures 0-7, 16x16, two frames each            3-6
//    192-199  creatures 8-9                                    3-6
//    256-279  three bosses, 32x32, calm and "about to fire"    12-14
//    384-615  backdrop: clouds, sea, islands, stars, lighthouse 1
//
//  Palettes: 0 words and icons, 1 the backdrop (repainted for every
//  stage with setpal), 2 Emberwing, 3-6 creatures, 7 your shots and the
//  pickups (warm), 8 and 9 enemy bullets (pink, violet: never warm, so
//  they cannot be mistaken for yours), 10 all white (the hit flash),
//  11 "about to fire" orange, 12-14 the bosses.
// =====================================================================

import { palette, art, addMap, firstMap, setCell } from './util.js';

export const PALETTES = {
  //   0 clear    1 ink      2 cream    3 grey     4 red      5 orange   6 yellow   7 green
  0: ['#000000', '#10121c', '#fff3d6', '#8d93a8', '#e0524a', '#f08a3c', '#ffd54a', '#6fc16a',
    // 8 teal     9 sky      a blue     b purple   c pink     d brown    e tan      f dark grey
    '#2f9c95', '#5ab6e8', '#3566b8', '#8a5cc2', '#ee8fb5', '#8a5a3c', '#e2b889', '#3a3f55'],
  // the backdrop as it is for stage 1; data/stages.json repaints it for the others
  //   1-3 sky top to bottom, 4 horizon glow, 5-6 far cloud, 7-9 near cloud, a-c sea, d foam and stars, e-f land
  1: ['#000000', '#2b2a5c', '#6a4a86', '#c8647a', '#ffb070', '#8a5a8c', '#c48aa0', '#5a3a6a',
    '#a8648c', '#ffc8a8', '#1c2a5a', '#2c4a86', '#4a78b0', '#ffe8c0', '#241c3c', '#40305a'],
  // Emberwing: 1 outline, 2 white, 3 deep red, 4 orange, 5 yellow, 6 pale flame, 7 beak, 8 eye
  2: ['#000000', '#3a1410', '#ffffff', '#c03a20', '#f07a28', '#ffc840', '#fff4b0', '#5a3a30', '#10121c'],
  // Creatures all use the slots the same way, so any creature can wear any of these:
  //   1 outline, 2 eye white, 3 body dark, 4 body, 5 body light, 6 bright bit, 7 second bit, 8 darkest, 9 pupil
  3: ['#000000', '#141828', '#f4fbff', '#3c4a6c', '#6078a0', '#9ab4d8', '#ffe070', '#70e0e8', '#242c44', '#0a0c14'],
  4: ['#000000', '#101c18', '#f4fff0', '#2c5a48', '#48906c', '#8cd0a0', '#f0f080', '#ff9060', '#183428', '#08100c'],
  5: ['#000000', '#1c1028', '#fff4ff', '#503470', '#8050a8', '#b888e0', '#ffd0f0', '#70f0c0', '#30204a', '#0c0814'],
  6: ['#000000', '#1c1410', '#fffbe8', '#6a4a30', '#a87840', '#e0b060', '#fff0a0', '#ff7050', '#3c2818', '#100c08'],
  // your shots and the pickups: 2 white, 3 pale yellow, 4 yellow, 5 orange, 6 red, 7-8 lance blue, 9-a seeker green, b dark
  7: ['#000000', '#6a2408', '#ffffff', '#fff4a8', '#ffd040', '#ff9a30', '#e85028', '#c8f4ff', '#58c8ff', '#c8ffa0', '#50d060', '#2a1c30'],
  // enemy bullets: 1 dark rim, 2 white core, 3 light, 4 colour, 5 deep
  8: ['#000000', '#5a0a40', '#ffffff', '#ffc0e0', '#ff5aa8', '#c82080'],
  9: ['#000000', '#28106a', '#ffffff', '#d0c8ff', '#8a70ff', '#5030d0'],
  10: ['#000000', ...new Array(15).fill('#ffffff')],
  11: ['#000000', '#5a1808', '#ffffff', '#e06018', '#ff9830', '#ffd060', '#ffffff', '#ffffff', '#a03810', '#5a1808'],
  // the bosses: a storm whale, a hail crab, the crowned eye of the storm
  12: ['#000000', '#101830', '#f4fbff', '#2c3c70', '#4a64a8', '#80a0e0', '#ffe070', '#ff6a8a', '#1a2448', '#0a0c14'],
  13: ['#000000', '#1c1014', '#fffbe8', '#7a3028', '#b85038', '#e88858', '#c8f4ff', '#58c8ff', '#44181a', '#100808'],
  14: ['#000000', '#0c0a20', '#ffffff', '#3a2c78', '#6048b8', '#a088f0', '#ffe070', '#ff5aa8', '#1c1640', '#06040c'],
};

// ---- a scratch canvas for drawing from shapes ------------------------

function canvas(w, h) {
  const p = new Uint8Array(w * h);
  const cv = {
    w, h, p,
    px(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) p[y * w + x] = c; return cv; },
    box(x, y, bw, bh, c) { for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) cv.px(x + i, y + j, c); return cv; },
    // a filled oval centred on (cx, cy)
    ell(cx, cy, rx, ry, c) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) p[y * w + x] = c;
      }
      return cv;
    },
    // a shaded ball: dark underneath, the body colour, a light patch up and to the left
    ball(cx, cy, rx, ry, dark = 3, mid = 4, light = 5) {
      cv.ell(cx, cy, rx, ry, dark).ell(cx - 0.3, cy - 0.7, rx - 0.8, ry - 1, mid);
      return cv.ell(cx - rx * 0.3, cy - ry * 0.45, rx * 0.35, ry * 0.25, light);
    },
    line(x0, y0, x1, y1, c) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) cv.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c);
      return cv;
    },
    // a 2x2 eye looking left: white with a pupil
    eye(x, y, dx = 0, dy = 1) { cv.box(x, y, 2, 2, 2); return cv.px(x + dx, y + dy, 9); },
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

// ---- small things, typed out -----------------------------------------

function smallThings(cart) {
  const a = (n, pal, rows) => art(cart, n, pal, rows);
  a(1, 0, ['........', '..1111..', '.142241.', '.122221.', '.122221.', '.142241.', '..1111..', '........']);   // hitbox dot
  // enemy bullets: a white core inside a coloured rim reads against any sky
  a(2, 8, ['........', '........', '...11...', '..1241..', '..1421..', '...11...', '........', '........']);
  a(3, 8, ['........', '..1111..', '.143341.', '.132231.', '.132231.', '.143341.', '..1111..', '........']);
  a(4, 8, ['........', '...11...', '..1431..', '.143231.', '.132341.', '..1341..', '...11...', '........']);
  a(5, 8, ['..1111..', '.154451.', '15433451', '14322341', '14322341', '15433451', '.154451.', '..1111..']);
  // your shots
  a(6, 7, ['........', '........', '.1111111', '15543221', '15543221', '.1111111', '........', '........']);
  a(7, 7, ['........', '........', '..1111..', '.154321.', '.154321.', '..1111..', '........', '........']);
  a(8, 7, ['........', '........', '........', '88777222', '88777222', '........', '........', '........']);
  a(9, 7, ['........', '...bb...', '..ba9b..', '.ba929b.', '.ba999b.', '..baab..', '...bb...', '........']);
  // pickups
  a(10, 7, ['.111111.', '15555551', '15222551', '15255251', '15222551', '15255551', '15255551', '.111111.']);
  a(11, 7, ['.bbbbbb.', 'b888888b', 'b822288b', 'b828828b', 'b822288b', 'b828828b', 'b822288b', '.bbbbbb.']);
  a(12, 7, ['..1111..', '.144441.', '14322441', '14244541', '14244541', '14455541', '.145541.', '..1111..']);
  a(13, 7, ['.bbbbbb.', 'baaaaaab', 'ba2a2a2b', 'ba2a2a2b', 'ba2a2a2b', 'ba2a222b', 'baaaaaab', '.bbbbbb.']);
  // weapon icons (a frame, with a little picture of the shot)
  const frame = (rows) => ['.bbbbbb.', ...rows.map((r) => 'b' + r + 'b'), '.bbbbbb.'];
  a(14, 7, frame(['111111', '111111', '154321', '154321', '111111', '111111']));
  a(15, 7, frame(['111143', '114311', '431111', '431111', '114311', '111143']));
  a(16, 7, frame(['111111', '111111', '887772', '887772', '111111', '111111']));
  a(17, 7, frame(['111111', '1a9111', 'a92a11', '1a91a9', '111a92', '1111a9']));
  a(18, 2, ['........', '..11....', '.1441.1.', '14554171', '13445411', '.133441.', '..1111..', '........']);  // a life
  a(19, 7, ['...11...', '..1881..', '.187781.', '18722781', '18722781', '.187781.', '..1881..', '...11...']);  // a bomb
}

// ---- Emberwing: a small fire-bird flying right --------------------------

function emberwing(cart) {
  [[-4, 3], [0, 4], [4, 3]].forEach(([wing, len], f) => {
    const cv = canvas(16, 16);
    cv.line(0, 8, 4, 8, 6).line(1, 7, 4, 7, 5).line(1, 9, 4, 9, 4).px(0, 10, 3);          // the tail flame
    cv.ball(8, 8.5, 4.2, 3, 3, 4, 5);                                                    // body
    cv.ell(12, 7, 2.2, 2.1, 4).px(12, 6, 5).px(13, 7, 8).px(14, 8, 7).px(15, 8, 7);      // head, eye, beak
    for (let i = 0; i < len; i++) cv.line(7 - i, 8, 5 - i, 8 + wing * (1 - i * 0.18), i < 2 ? 5 : 6);   // wing feathers
    put(cart, 64 + f * 2, 2, cv.outline(1));
  });
}

// ---- the storm creatures (all face left), two frames each ---------------

const CREATURES = [
  // 0 gnat: a round little gust with two buzzing wings
  (cv, f) => cv.ball(8, 9, 3.5, 3.2).eye(5, 8).line(8, 6, 11, f ? 2 : 4, 5).line(9, 6, 13, f ? 3 : 5, 5).px(11, 10, 6),
  // 1 gull: a storm bird with swept wings
  (cv, f) => cv.ball(8, 8, 4.5, 2.6).ell(4, 7, 2, 1.8, 4).eye(3, 6).px(1, 8, 6).px(0, 8, 6)
    .line(8, 7, 13, f ? 2 : 4, 4).line(9, 7, 14, f ? 3 : 5, 5).line(8, 9, 13, f ? 14 : 12, 3).line(12, 8, 15, 8, 3),
  // 2 puffer: a spiky ball of cloud that swells
  (cv, f) => {
    const r = f ? 5.6 : 4.8;
    for (let i = 0; i < 8; i++) cv.line(8, 8, 8 + Math.cos(i * 0.785) * (r + 1.6), 8 + Math.sin(i * 0.785) * (r + 1.6), 6);
    return cv.ball(8, 8, r, r).eye(4, 6).eye(8, 6).box(5, 10, 3, 1, 8);
  },
  // 3 kite: a diamond ray with a ribbon tail
  (cv, f) => {
    for (let i = 0; i < 6; i++) cv.line(1 + i, 8 - i, 1 + i, 8 + i, i < 2 ? 5 : 4);
    for (let i = 0; i < 4; i++) cv.line(7 + i, 3 + i * 1.3, 7 + i, 13 - i * 1.3, 3);
    return cv.eye(3, 7).line(10, 8, 15, f ? 6 : 10, 6).px(13, 8, 7).px(6, 4, 7).px(6, 12, 7);
  },
  // 4 jelly: a rain jelly, dome and trailing drops
  (cv, f) => cv.ell(8, 7, 5, 4.4, 3).ell(8, 6, 4.2, 3.2, 4).ell(6, 5, 1.6, 1, 5).box(3, 8, 10, 2, 0).box(3, 8, 10, 1, 3)
    .eye(5, 6).eye(9, 6).line(4, 9, 4 - f, 13, 7).line(7, 9, 7 + f, 14, 7).line(10, 9, 10 - f, 13, 7).line(12, 9, 12 + f, 12, 7),
  // 5 eel: a lightning eel, a long wavy body
  (cv, f) => {
    for (let x = 2; x < 15; x++) { const y = 8 + Math.sin(x * 0.9 + f * 3.14) * 1.6; cv.box(x, Math.round(y) - 1, 1, 3, x % 4 ? 4 : 6); }
    return cv.ell(3, 8, 2.6, 2.4, 4).eye(2, 7).px(0, 9, 6).px(15, f ? 6 : 10, 6);
  },
  // 6 urchin: a turret of hailstones with one big eye
  (cv, f) => {
    for (let i = 0; i < 12; i++) { const a = i * 0.5236 + f * 0.26; cv.line(8, 8, 8 + Math.cos(a) * 7.2, 8 + Math.sin(a) * 7.2, i % 2 ? 5 : 3); }
    return cv.ball(8, 8, 4.6, 4.6).box(5, 6, 4, 4, 2).box(5, 7, 2, 2, 9).px(6, 6, 7);
  },
  // 7 anvil: a flat-topped thundercloud with a frown
  (cv, f) => cv.box(2, 3, 13, 4, 4).box(1, 4, 15, 2, 5).ell(8, 9, 5.5, 3.6, 3).ell(8, 8.4, 4.6, 2.6, 4)
    .eye(4, 7).eye(8, 7).line(3, 6, 6, 7, 8).line(8, 7, 11, 6, 8).line(7, 12, f ? 9 : 5, 15, 6).px(7, 13, 6),
  // 8 lantern: a paper lantern on the wind. It carries a pickup and never shoots
  (cv, f) => cv.box(6, 1, 4, 1, 3).ball(8, 8, 4.2, 5.4, 7, 6, 2).line(5, 4, 5, 12, 7).line(11, 4, 11, 12, 7)
    .box(6, 14, 4, 1, 3).px(8 - f, 15, 6).px(8 + f, 0, 3),
  // 9 mine: a small hailstone with a blinking heart
  (cv, f) => cv.line(8, 2, 8, 14, 5).line(2, 8, 14, 8, 5).line(4, 4, 12, 12, 3).line(12, 4, 4, 12, 3)
    .ball(8, 8, 3.8, 3.8).box(7, 7, 2, 2, f ? 6 : 7),
];
const CREATURE_PAL = [3, 3, 4, 5, 5, 6, 4, 3, 6, 5];

function creatures(cart) {
  CREATURES.forEach((drawIt, i) => {
    for (let f = 0; f < 2; f++) {
      const n = (i < 8 ? 128 + i * 4 : 192 + (i - 8) * 4) + f * 2;
      put(cart, n, CREATURE_PAL[i], drawIt(canvas(16, 16), f).outline(1));
    }
  });
}

// ---- the three bosses, 32x32, calm (f = 0) and about to fire (f = 1) ----

const BOSSES = [
  // The Squall: a whale made of storm cloud
  (cv, f) => {
    cv.line(27, 14, 31, 7, 3).line(27, 16, 31, 12, 4).line(27, 18, 31, 24, 3).line(28, 16, 31, 18, 4);     // tail
    cv.ball(15, 16, 13, 9.5).ell(13, 21, 10, 3.6, 5).ell(20, 8, 4, 2.4, 5).ell(11, 7, 3, 2, 5);
    cv.box(5, 12, 4, 4, 2).box(5, 13, 2, 2 + f, 9).line(4, 10, 9, 11, 8);                                 // eye and brow
    if (f) cv.ell(8, 21, 4.5, 2.6, 8).box(5, 20, 7, 1, 2); else cv.line(4, 21, 12, 22, 8);                // mouth
    return cv.line(16, 4, 15, 0, 7).line(17, 4, 19, 1, 7).px(22, 22, 6).px(18, 24, 6).px(24, 19, 6);       // spout, rivets
  },
  // Old Hailclaw: a crab with ice for claws
  (cv, f) => {
    cv.line(10, 12, 7, 5, 3).line(20, 12, 23, 5, 3).box(5, 3, 4, 4, 2).box(6, 4, 2, 2, 9).box(22, 3, 4, 4, 2).box(22, 4, 2, 2, 9);
    cv.ball(16, 18, 11, 8).ell(16, 22, 8, 3, 5).line(9, 21, 23, 21, 8);
    for (let i = 0; i < 3; i++) cv.line(22 + i * 2, 24, 26 + i * 2, 30, 3).line(10 - i * 2, 24, 6 - i * 2, 30, 3);
    const o = f ? 3 : 1;                                                                                // claws open wider
    cv.ell(4, 15, 4.2, 4.2, 7).box(0, 14, 5, o, 0).ell(3, 13, 2, 1.6, 6);
    cv.ell(28, 15, 4.2, 4.2, 7).box(27, 14, 5, o, 0).ell(27, 13, 2, 1.6, 6);
    return cv.px(12, 16, 6).px(16, 14, 6).px(20, 16, 6);
  },
  // The Tempest Crown: the eye of the storm, wearing lightning
  (cv, f) => {
    for (let i = 0; i < 5; i++) cv.line(6 + i * 5, 9, 4 + i * 6, f ? 0 : 2, 6).line(6 + i * 5, 9, 8 + i * 5, 4, 6);    // the crown
    for (let i = 0; i < 10; i++) { const a = i * 0.628; cv.ell(16 + Math.cos(a) * 10.5, 18 + Math.sin(a) * 9, 4, 3.6, i % 2 ? 3 : 4); }
    cv.ell(16, 18, 9.5, 8, 3).ell(16, 18, 7.6, f ? 6.4 : 4.6, 2).ell(14, 18, 3.6, f ? 4.4 : 3.4, 7).ell(13.5, 18, 1.8, 2.2, 9);
    return cv.px(12, 16, 2).ell(22, 11, 2.4, 1.4, 5).ell(8, 12, 2, 1.2, 5);
  },
];

function bosses(cart) {
  BOSSES.forEach((drawIt, i) => {
    for (let f = 0; f < 2; f++) put(cart, 256 + i * 8 + f * 4, 12 + i, drawIt(canvas(32, 32), f).outline(1));
  });
}

// ---- the backdrop -------------------------------------------------------
//  384 far cloud (4x2 tiles)   388 near cloud (6x3)   394-397 sea (top row, then three open-water tiles)
//  398, 399 stars              480 island (6x2)       486 the lighthouse (2x4)   488 a solid cloud tile

export const BG = { FAR: 384, NEAR: 388, SEA_TOP: 394, SEA: 395, STAR: 398, ISLAND: 480, LIGHTHOUSE: 486, BANK: 488 };

function backdropTiles(cart) {
  const far = canvas(32, 16).ell(10, 10, 9, 5, 5).ell(20, 9, 10, 6, 5).ell(15, 6, 7, 4.4, 5).box(2, 12, 28, 4, 0)
    .ell(14, 5.4, 5, 2, 6).ell(22, 7, 5, 1.6, 6).ell(8, 8.6, 4, 1.2, 6);
  put(cart, BG.FAR, 1, far);
  const near = canvas(48, 24).ell(14, 14, 13, 8, 7).ell(30, 12, 15, 10, 7).ell(40, 16, 8, 6, 7).ell(22, 8, 9, 6, 7)
    .ell(21, 8, 8, 4.4, 8).ell(31, 10, 12, 6, 8).ell(13, 13, 10, 4.6, 8).ell(39, 15, 6, 3, 8)
    .ell(20, 6, 5, 1.8, 9).ell(31, 6.5, 7, 2, 9).ell(11, 10.6, 5, 1.4, 9).box(0, 20, 48, 4, 0);
  put(cart, BG.NEAR, 1, near);
  // sea: a foam line for the horizon row, then open water with a few lighter dashes
  art(cart, BG.SEA_TOP, 1, ['dddddddd', 'cdccdccc', 'bcbbcbbc', 'bbbbbbbb', 'bbcbbbbb', 'bbbbbbbb', 'bbbbbcbb', 'bbbbbbbb']);
  art(cart, BG.SEA, 1, ['bbbbbbbb', 'bbbcccbb', 'bbbbbbbb', 'aabbbbbb', 'bbbbbbaa', 'bbbbbbbb', 'bbbbbbbb', 'bbbbbbbb']);
  art(cart, BG.SEA + 1, 1, ['bbbbbbbb', 'aaabbbbb', 'bbbbbbbb', 'bbbbbbbb', 'bbbbbbbb', 'bbbaaabb', 'bbbbbbbb', 'bbbbbbbb']);
  art(cart, BG.SEA + 2, 1, ['bbbbbbbb', 'bbbbbbbb', 'bbbbbbbb', 'bbbbbbbb', 'bbbbbaaa', 'abbbbbbb', 'bbbbbbbb', 'bbdccbbb']);
  art(cart, BG.STAR, 1, ['........', '..d.....', '........', '........', '........', '......9.', '........', '........']);
  art(cart, BG.STAR + 1, 1, ['........', '........', '.....d..', '....ddd.', '.....d..', '........', '.9......', '........']);
  const isle = canvas(48, 16).ell(24, 16, 23, 9, 14).ell(14, 15, 9, 9, 14).ell(34, 14, 8, 7, 14).ell(12, 10, 5, 2, 15).ell(33, 9.6, 4, 1.6, 15);
  put(cart, BG.ISLAND, 1, isle);
  const lh = canvas(16, 32).box(6, 8, 4, 22, 15).box(5, 30, 6, 2, 14).box(6, 14, 4, 3, 14).box(6, 22, 4, 3, 14)
    .box(5, 4, 6, 4, 14).box(6, 5, 4, 2, 13).box(7, 1, 2, 3, 14);
  put(cart, BG.LIGHTHOUSE, 1, lh);
  art(cart, BG.BANK, 1, new Array(8).fill('77777777'));
}

// a small repeatable dice, so the backdrops are the same every time the project is built
function dice(seed) { let s = seed; return (n) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return Math.floor(s / 0x7fffffff * n); }; }

// stamp a w x h block of tiles onto a map layer, wrapping round the map's edges
function stamp(cart, m, layer, x, y, tile, w, h, flipY) {
  const map = cart.maps[m];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    setCell(cart, m, layer, (x + i) % map.w, y + j, tile + i + (flipY ? h - 1 - j : j) * 32, { pal: 1, flipY });
  }
}

function seaRows(cart, m, d) {
  for (let x = 0; x < 64; x++) {
    setCell(cart, m, 3, x, 15, BG.SEA_TOP);
    for (let y = 16; y < 20; y++) setCell(cart, m, 3, x, y, BG.SEA + d(3));
  }
}

function backdrops(cart) {
  // Every map is 64 x 20 tiles: two and a bit screens wide, drawn with { wrap: true } so it never ends.
  const dusk = firstMap(cart, 'dusk', 64, 20), canyon = addMap(cart, 'canyon', 64, 20), eye = addMap(cart, 'eye', 64, 20);
  let d = dice(7);
  for (let x = 0; x < 64; x += 7 + d(5)) stamp(cart, dusk, 0, x, 2 + d(5), BG.FAR, 4, 2);          // far clouds
  for (let x = 4; x < 60; x += 14 + d(8)) stamp(cart, dusk, 1, x, 13, BG.ISLAND, 6, 2);            // islands on the horizon
  for (let x = 0; x < 60; x += 16 + d(10)) stamp(cart, dusk, 2, x, d(2), BG.NEAR, 6, 3);           // near clouds
  seaRows(cart, dusk, d);

  d = dice(21);
  for (let x = 0; x < 64; x += 5 + d(4)) stamp(cart, canyon, 0, x, 5 + d(9), BG.FAR, 4, 2);        // far clouds everywhere
  for (let x = 0; x < 64; x += 3 + d(3)) stamp(cart, canyon, 2, x, 2, BG.NEAR, 6, 3, true);        // a ceiling of cloud...
  for (let x = 0; x < 64; x += 3 + d(3)) stamp(cart, canyon, 3, x, 15, BG.NEAR, 6, 3);             // ...and a floor
  // the solid bank behind them goes on last, over the ragged inner third of every cloud
  for (let x = 0; x < 64; x++) for (let k = 0; k < 3; k++) { setCell(cart, canyon, 2, x, k, BG.BANK); setCell(cart, canyon, 3, x, 17 + k, BG.BANK); }

  d = dice(99);
  for (let i = 0; i < 90; i++) setCell(cart, eye, 0, d(64), d(13), BG.STAR + d(2));               // stars
  for (let x = 0; x < 64; x += 6 + d(4)) stamp(cart, eye, 1, x, 11 + d(2), BG.FAR, 4, 2);          // the storm wall, far off
  seaRows(cart, eye, d);
}

/** Put all the colours, pictures and backdrops of the game into the project. */
export function addArt(cart) {
  for (const [p, hexes] of Object.entries(PALETTES)) palette(cart, +p, hexes);
  smallThings(cart);
  emberwing(cart);
  creatures(cart);
  bosses(cart);
  backdropTiles(cart);
  backdrops(cart);
}
