// =====================================================================
//  skyfire-data.js: the data files of "Emberwing"
// ---------------------------------------------------------------------
//  Everything the game IS, as opposed to how it runs: the creatures,
//  the weapons, the paths, the formations, the bosses, the look of each
//  stage, and the three stage timelines. skyfire.js turns each of these
//  into a .json file of the project, so a player can retune or extend
//  the game in the CODE tab without touching a line of code.
// =====================================================================

// ---- creatures: data/enemies.json -------------------------------------
// The ORDER matters: the nth creature uses the nth picture (skyfire-art.js).
//   hp, r (hit radius in pixels), score, pal, nose (how far left of centre bullets appear)
//   fire: a list of emitters (see emitters.js). kind: 0 pellet, 1 orb, 2 diamond, 3 big orb. pal 1 = violet.
export const ENEMIES = [
  { id: 'gnat', name: 'Gust gnat', pal: 3, hp: 2, r: 6, score: 100, fire: [] },
  { id: 'gull', name: 'Storm gull', pal: 3, hp: 6, r: 7, score: 300, fire: [{ p: 'fan', n: 1, spd: 1.5, kind: 1, every: 110, first: 45 }] },
  { id: 'puffer', name: 'Puffer', pal: 4, hp: 16, r: 7, score: 500, fire: [{ p: 'ring', n: 12, spd: 1.0, twist: 0.3, kind: 1, every: 130, first: 70, tell: 24 }] },
  { id: 'kite', name: 'Kite ray', pal: 5, hp: 8, r: 7, score: 400, fire: [{ p: 'fan', n: 3, width: 0.6, spd: 1.4, kind: 2, pal: 1, every: 120, first: 50 }] },
  { id: 'jelly', name: 'Rain jelly', pal: 5, hp: 10, r: 7, score: 400, fire: [{ p: 'stream', aim: false, spd: 1.3, amp: 12, freq: 0.12, kind: 0, pal: 1, burst: 7, gap: 7, every: 150, first: 40 }] },
  { id: 'eel', name: 'Spark eel', pal: 6, hp: 6, r: 6, score: 500, fire: [{ p: 'hook', n: 5, spd: 1.3, turn: 0.035, frames: 50, twist: 0.6, kind: 2, every: 80, first: 30 }] },
  { id: 'urchin', name: 'Hail urchin', pal: 4, hp: 28, r: 8, score: 800, fire: [{ p: 'spiral', arms: 4, step: 0.33, spd: 1.2, kind: 0, burst: 12, gap: 6, every: 170, first: 60, tell: 24 }] },
  { id: 'anvil', name: 'Anvil cloud', pal: 3, hp: 44, r: 8, score: 1200, fire: [
    { p: 'wall', gap: 44, spd: 1.1, kind: 1, pal: 1, every: 210, first: 90, tell: 50 },
    { p: 'fan', n: 2, width: 0.3, spd: 1.6, kind: 2, every: 120, first: 150 }] },
  { id: 'lantern', name: 'Lost lantern', pal: 6, hp: 6, r: 8, score: 200, fire: [] },
  { id: 'mine', name: 'Hail mine', pal: 5, hp: 5, r: 6, score: 300, fuse: true, fire: [{ p: 'rush', n: 6, width: 5.2, spd: 0.3, acc: 0.03, top: 2.2, kind: 0, every: 150, first: 150, tell: 40 }] },
];

// ---- weapons: data/weapons.json ----------------------------------------
// Four weapons, four levels each. every = frames between volleys.
// A shot: dy (pixels above or below the beak), ang (degrees, 0 = straight ahead), spd, dmg,
// kind (which picture: 0 spark, 1 pellet, 2 lance, 3 seeker), pierce, home (radians a frame).
const sp = (dy, dmg) => ({ dy, ang: 0, spd: 7, dmg, kind: 0 });
const pe = (ang, dmg) => ({ ang, spd: 6, dmg, kind: 1 });
const la = (dy, dmg) => ({ dy, ang: 0, spd: 9, dmg, kind: 2, pierce: true });
const se = (ang, dmg) => ({ ang, spd: 3.6, dmg, kind: 3, home: 0.09 });
export const WEAPONS = [
  { id: 'spark', name: 'SPARK', levels: [
    { every: 6, shots: [sp(0, 2)] },
    { every: 6, shots: [sp(-3, 1.5), sp(3, 1.5)] },
    { every: 6, shots: [sp(-5, 1.5), sp(0, 1.5), sp(5, 1.5)] },
    { every: 5, shots: [sp(-6, 1.5), sp(0, 2), sp(6, 1.5)] }] },
  { id: 'fan', name: 'FAN', levels: [
    { every: 7, shots: [pe(-12, 1), pe(0, 1), pe(12, 1)] },
    { every: 7, shots: [pe(-14, 1.3), pe(0, 1.3), pe(14, 1.3)] },
    { every: 7, shots: [pe(-26, 1.1), pe(-13, 1.1), pe(0, 1.1), pe(13, 1.1), pe(26, 1.1)] },
    { every: 6, shots: [pe(-30, 1.3), pe(-15, 1.3), pe(0, 1.3), pe(15, 1.3), pe(30, 1.3)] }] },
  { id: 'lance', name: 'LANCE', levels: [
    { every: 12, shots: [la(0, 3.5)] },
    { every: 10, shots: [la(0, 4)] },
    { every: 9, shots: [la(0, 4.5), sp(-5, 0.7), sp(5, 0.7)] },
    { every: 9, shots: [la(-4, 3.5), la(4, 3.5)] }] },
  { id: 'seekers', name: 'SEEKERS', levels: [
    { every: 14, shots: [sp(0, 1), se(-50, 1.6), se(50, 1.6)] },
    { every: 12, shots: [sp(0, 1.2), se(-50, 1.8), se(50, 1.8)] },
    { every: 12, shots: [sp(0, 1.2), se(-70, 1.6), se(-30, 1.6), se(30, 1.6), se(70, 1.6)] },
    { every: 10, shots: [sp(0, 1.5), se(-70, 1.7), se(-30, 1.7), se(30, 1.7), se(70, 1.7)] }] },
];

// ---- paths: data/paths.json ----------------------------------------------
// kind line/sine: vx, vy in pixels a frame (they start just off the right edge at the timeline's y).
// bezier: four [x, y] points and how many frames the trip takes. spline: points to pass through, "per" frames each.
// perch: fly in to x over "in" frames, hover "hold" frames, then leave (positive = back to the right).
export const PATHS = {
  straight: { kind: 'line', vx: -1.3 },
  fast: { kind: 'line', vx: -2.6 },
  slow: { kind: 'line', vx: -0.6 },
  drift: { kind: 'line', vx: -0.5 },
  dive: { kind: 'line', vx: -1.5, vy: 0.45 },
  wave: { kind: 'sine', vx: -1.1, amp: 22, freq: 0.06 },
  bigwave: { kind: 'sine', vx: -0.8, amp: 40, freq: 0.035 },
  swoop: { kind: 'bezier', frames: 250, pts: [[252, 20], [40, 0], [20, 170], [252, 135]] },
  hook: { kind: 'bezier', frames: 210, pts: [[252, 0], [110, 0], [110, 70], [252, 80]] },
  cross: { kind: 'bezier', frames: 230, pts: [[252, 10], [150, 10], [100, 150], [-30, 150]] },
  loop: { kind: 'spline', per: 42, pts: [[252, 40], [180, 40], [130, 80], [170, 120], [210, 80], [170, 40], [100, 50], [-30, 70]] },
  zigzag: { kind: 'spline', per: 50, pts: [[252, 30], [200, 30], [160, 120], [120, 30], [80, 120], [-30, 100]] },
  perch: { kind: 'perch', x: 200, in: 50, hold: 280, leave: 1 },
  perchNear: { kind: 'perch', x: 168, in: 60, hold: 240, leave: 1 },
  perchPass: { kind: 'perch', x: 190, in: 50, hold: 200, leave: -1 },
};

// ---- formations: data/formations.json -----------------------------------
// Each member is [frames late, pixels down]. A "snake" is the same path a few frames apart.
const snake = (n, gap) => Array.from({ length: n }, (_, i) => [i * gap, 0]);
export const FORMATIONS = {
  single: [[0, 0]],
  pair: [[0, -20], [0, 20]],
  trio: [[0, -28], [0, 0], [0, 28]],
  snake4: snake(4, 14),
  snake5: snake(5, 13),
  snake7: snake(7, 12),
  vee5: [[0, 0], [9, -16], [9, 16], [18, -32], [18, 32]],
  stair4: [[0, -36], [14, -12], [28, 12], [42, 36]],
  wall5: [[0, -52], [0, -26], [0, 0], [0, 26], [0, 52]],
};

// ---- bosses: data/bosses.json ----------------------------------------------
// like: borrow a creature's picture at double size (the mid-bosses). art: its own 32x32 picture.
// phases: each has hp, move { kind: bob/eight/chase, ... } and a fire list. drops: pickups it leaves.
export const BOSSES = [
  { id: 'grandpuffer', name: 'GRAND PUFFER', mid: true, like: 'puffer', pal: 4, r: 13, nose: 10, score: 3000, drops: 'PM', phases: [
    { hp: 200, move: { kind: 'bob', x: 196, amp: 40, speed: 0.018 }, fire: [
      { p: 'ring', n: 21, spd: 0.85, twist: 0.26, kind: 1, every: 110, first: 60, tell: 30 },
      { p: 'fan', n: 3, width: 0.5, spd: 1.5, kind: 2, pal: 1, every: 85, first: 110, tell: 20 }] }] },
  { id: 'squall', name: 'THE SQUALL', art: 0, pal: 12, r: 14, nose: 12, score: 5000, drops: 'PMMM', phases: [
    { hp: 300, move: { kind: 'bob', x: 196, amp: 34, speed: 0.02 }, fire: [
      { p: 'fan', n: 7, width: 1.3, spd: 1.4, kind: 1, every: 95, first: 50, tell: 30 },
      { p: 'ring', n: 27, spd: 0.77, twist: 0.22, kind: 0, pal: 1, every: 170, first: 130, tell: 36 }] },
    { hp: 320, move: { kind: 'eight', x: 186, ax: 22, ay: 42, speed: 0.016 }, fire: [
      { p: 'spiral', arms: 4, step: 0.3, spd: 0.94, kind: 0, pal: 1, burst: 26, gap: 4, every: 190, first: 50, tell: 40 },
      { p: 'fan', n: 1, spd: 1.9, kind: 3, burst: 3, gap: 12, every: 120, first: 150, tell: 26 }] }] },
  { id: 'thunderhead', name: 'THUNDERHEAD', mid: true, like: 'anvil', pal: 3, r: 14, nose: 12, score: 4000, drops: 'WM', phases: [
    { hp: 260, move: { kind: 'bob', x: 198, amp: 30, speed: 0.015 }, fire: [
      { p: 'wall', gap: 42, spd: 1.1, kind: 1, pal: 1, every: 170, first: 70, tell: 50 },
      { p: 'stream', spd: 1.5, amp: 10, freq: 0.14, kind: 0, burst: 10, gap: 7, every: 150, first: 140, tell: 24 }] }] },
  { id: 'hailclaw', name: 'OLD HAILCLAW', art: 1, pal: 13, r: 14, nose: 14, score: 6000, drops: 'PBMMM', phases: [
    { hp: 300, move: { kind: 'bob', x: 196, amp: 38, speed: 0.022 }, fire: [
      { p: 'rush', n: 7, width: 1.3, spd: 0.4, acc: 0.03, top: 2.4, kind: 2, every: 100, first: 50, tell: 30 },
      { p: 'wall', gap: 44, spd: 1.0, kind: 1, pal: 1, every: 230, first: 160, tell: 50 }] },
    { hp: 300, move: { kind: 'chase', x: 198, speed: 0.03, glide: 0.02 }, fire: [
      { p: 'hook', n: 21, spd: 1.02, turn: 0.022, frames: 70, twist: 0.3, kind: 1, pal: 1, every: 120, first: 50, tell: 34 },
      { p: 'fan', n: 3, width: 0.5, spd: 1.7, kind: 2, burst: 3, gap: 12, every: 140, first: 110, tell: 26 }] },
    { hp: 300, move: { kind: 'eight', x: 184, ax: 26, ay: 40, speed: 0.02 }, fire: [
      { p: 'spiral', arms: 6, step: 0.21, spd: 0.94, kind: 0, burst: 24, gap: 5, every: 170, first: 40, tell: 40 },
      { p: 'rush', n: 3, width: 0.4, spd: 0.5, acc: 0.04, top: 2.6, kind: 3, pal: 1, every: 110, first: 120, tell: 26 }] }] },
  { id: 'hailstar', name: 'HAIL STAR', mid: true, like: 'urchin', pal: 5, r: 14, nose: 8, score: 5000, drops: 'PM', phases: [
    { hp: 300, move: { kind: 'eight', x: 190, ax: 16, ay: 36, speed: 0.014 }, fire: [
      { p: 'spiral', arms: 5, step: 0.19, spd: 1.02, kind: 0, burst: 30, gap: 4, every: 210, first: 50, tell: 36 },
      { p: 'ring', n: 30, spd: 0.85, twist: 0.2, kind: 1, pal: 1, every: 150, first: 130, tell: 30 }] }] },
  { id: 'crown', name: 'THE TEMPEST CROWN', art: 2, pal: 14, r: 14, nose: 10, score: 8000, drops: 'MMMM', phases: [
    { hp: 260, move: { kind: 'bob', x: 196, amp: 30, speed: 0.02 }, fire: [
      { p: 'ring', n: 30, spd: 0.85, twist: 0.2, kind: 1, every: 64, first: 50, tell: 30 },
      { p: 'stream', spd: 1.5, amp: 12, freq: 0.13, kind: 0, pal: 1, burst: 8, gap: 6, every: 140, first: 110, tell: 24 }] },
    { hp: 260, move: { kind: 'eight', x: 186, ax: 24, ay: 40, speed: 0.018 }, fire: [
      { p: 'hook', n: 18, spd: 1.02, turn: 0.025, frames: 60, twist: 0.35, kind: 2, every: 110, first: 40, tell: 30 },
      { p: 'hook', n: 18, spd: 1.02, turn: -0.025, frames: 60, twist: 0.35, kind: 2, pal: 1, every: 110, first: 95, tell: 30 },
      { p: 'wall', gap: 46, spd: 1.0, kind: 1, pal: 1, every: 260, first: 200, tell: 50 }] },
    { hp: 260, move: { kind: 'chase', x: 198, speed: 0.03, glide: 0.015 }, fire: [
      { p: 'spiral', arms: 7, step: 0.17, spd: 0.94, kind: 0, pal: 1, burst: 24, gap: 6, every: 200, first: 40, tell: 40 },
      { p: 'rush', n: 5, width: 0.8, spd: 0.4, acc: 0.035, top: 2.5, kind: 2, every: 115, first: 120, tell: 28 }] },
    { hp: 260, move: { kind: 'eight', x: 180, ax: 30, ay: 44, speed: 0.024 }, fire: [
      { p: 'spiral', arms: 4, step: 0.4, spd: 1.0, kind: 0, burst: 50, gap: 3, every: 200, first: 30, tell: 40 },
      { p: 'ring', n: 27, spd: 0.77, twist: 0.26, kind: 1, pal: 1, every: 100, first: 80, tell: 30 },
      { p: 'fan', n: 1, spd: 2.0, kind: 3, burst: 2, gap: 14, every: 130, first: 150, tell: 26 }] }] },
];

// ---- the look and feel of each stage: data/stages.json -------------------------
// pal: the 15 backdrop colours (slots 1-15 of palette 1). bands: which map layer to draw in which
// rows of the screen and how fast it scrolls. floor: the least the difficulty rank can be here.
export const STAGES = [
  { name: 'HARBOUR DUSK', map: 'dusk', music: 'dusk', floor: 0, speed: 1,
    pal: ['#2b2a5c', '#6a4a86', '#c8647a', '#ffb070', '#8a5a8c', '#c48aa0', '#5a3a6a', '#a8648c', '#ffc8a8', '#1c2a5a', '#2c4a86', '#4a78b0', '#ffe8c0', '#241c3c', '#40305a'],
    bands: [
      { layer: 0, y: 16, h: 56, speed: 0.12 },
      { layer: 1, y: 104, h: 16, speed: 0.22 },
      { layer: 3, y: 120, h: 40, speed: 0.3, sea: true },
      { layer: 2, y: 0, h: 32, speed: 0.8 }] },
  { name: 'CLOUD CANYON', map: 'canyon', music: 'canyon', floor: 0.15, speed: 1.3,
    pal: ['#3a5a80', '#5a86a8', '#8ab4c8', '#c0e0e0', '#6f93ad', '#9cbccc', '#34506c', '#56789a', '#b4d4e0', '#2a4060', '#3c5c84', '#6088b0', '#ffffff', '#2a3c58', '#44607c'],
    bands: [
      { layer: 0, y: 40, h: 96, speed: 0.15 },
      { layer: 2, y: 0, h: 40, speed: 0.9, drift: true },
      { layer: 3, y: 120, h: 40, speed: 1.1, drift: true }] },
  { name: 'EYE OF THE STORM', map: 'eye', music: 'eye', floor: 0.3, speed: 1.6,
    pal: ['#0a0c24', '#141a40', '#24285a', '#4a3a70', '#1c2040', '#2c3460', '#101430', '#202850', '#3c4880', '#060a20', '#0c1638', '#1c2c5c', '#e8f0ff', '#04060c', '#0c1020'],
    bolt: ['#5a5c8c', '#7478a8', '#9498c8'],
    bands: [
      { layer: 0, y: 0, h: 104, speed: 0.04 },
      { layer: 1, y: 88, h: 32, speed: 0.2 },
      { layer: 3, y: 120, h: 40, speed: 0.4, sea: true }] },
];

// ---- the three timelines: data/stage1.json, stage2.json, stage3.json ----------
// s(t, creature, formation, path, y, extras): "at t seconds, this formation of this creature on this path".
const s = (t, spawn, form, path, y, extra) => ({ t, spawn, form, path, y, ...extra });
const say = (t, text) => ({ t, say: text });
const boss = (t, id) => ({ t, boss: id });
const FLIP = { flip: true };

export const STAGE1 = [
  // the first ten seconds: nothing shoots. Learn to move and fire.
  s(3, 'gnat', 'snake5', 'straight', 40), s(6, 'gnat', 'snake5', 'straight', 120), s(9, 'gnat', 'snake5', 'wave', 80),
  s(12, 'lantern', 'single', 'drift', 60, { drop: 'P' }),
  // the first bullets: one gull at a time, one aimed shot each
  s(14, 'gull', 'single', 'straight', 50), s(16, 'gull', 'single', 'straight', 110),
  s(18, 'gnat', 'vee5', 'straight', 80), s(21, 'gull', 'single', 'swoop', 0), s(23, 'gull', 'single', 'swoop', 0, FLIP),
  s(25, 'kite', 'pair', 'wave', 80), s(28, 'gnat', 'snake7', 'wave', 50), s(29, 'gnat', 'snake7', 'wave', 110),
  s(32, 'lantern', 'single', 'drift', 100, { drop: 'W' }),
  s(34, 'puffer', 'single', 'perch', 80), s(37, 'gull', 'stair4', 'straight', 80), s(40, 'mine', 'trio', 'slow', 80),
  s(43, 'gnat', 'snake5', 'loop', 0),
  say(46, 'SOMETHING BIG'), boss(48, 'grandpuffer'),
  s(50, 'lantern', 'single', 'drift', 70, { drop: 'P' }),
  s(52, 'gnat', 'snake7', 'loop', 0), s(55, 'kite', 'trio', 'wave', 80), s(58, 'jelly', 'pair', 'bigwave', 80),
  s(61, 'gull', 'single', 'swoop', 0), s(61.5, 'gull', 'single', 'swoop', 0, FLIP), s(62, 'gnat', 'snake5', 'straight', 80),
  s(65, 'puffer', 'pair', 'perch', 80), s(69, 'eel', 'snake4', 'fast', 30), s(70, 'eel', 'snake4', 'fast', 130),
  s(72, 'lantern', 'single', 'drift', 90, { drop: 'B' }),
  s(74, 'gnat', 'wall5', 'straight', 80), s(76, 'kite', 'pair', 'wave', 80),
  say(80, 'WARNING'), boss(83, 'squall'),
];

export const STAGE2 = [
  s(3, 'gnat', 'snake7', 'zigzag', 0), s(5, 'gnat', 'snake7', 'zigzag', 0, FLIP),
  s(8, 'kite', 'trio', 'wave', 80), s(11, 'jelly', 'pair', 'bigwave', 80),
  s(13, 'lantern', 'single', 'drift', 60, { drop: 'P' }),
  s(15, 'eel', 'snake4', 'fast', 50), s(16, 'eel', 'snake4', 'fast', 110), s(18, 'urchin', 'single', 'perch', 80),
  s(21, 'gull', 'stair4', 'dive', 30), s(23, 'gull', 'stair4', 'dive', 30, FLIP),
  s(26, 'mine', 'wall5', 'slow', 80), s(28, 'gnat', 'snake7', 'loop', 0),
  s(31, 'puffer', 'pair', 'perchNear', 80), s(33, 'lantern', 'single', 'drift', 110, { drop: 'W' }),
  s(36, 'kite', 'vee5', 'straight', 80), s(39, 'jelly', 'trio', 'bigwave', 80), s(42, 'gull', 'pair', 'cross', 0), s(43, 'gull', 'pair', 'cross', 0, FLIP),
  say(46, 'THE AIR GOES STILL'), boss(48, 'thunderhead'),
  s(50, 'lantern', 'single', 'drift', 80, { drop: 'P' }),
  s(52, 'anvil', 'single', 'perch', 80), s(54, 'gnat', 'snake7', 'wave', 40), s(55, 'gnat', 'snake7', 'wave', 120),
  s(59, 'urchin', 'pair', 'perch', 80), s(62, 'eel', 'snake4', 'fast', 80), s(64, 'kite', 'trio', 'wave', 80),
  s(67, 'gull', 'single', 'swoop', 0), s(67.5, 'gull', 'single', 'swoop', 0, FLIP), s(68, 'mine', 'trio', 'slow', 80),
  s(71, 'lantern', 'single', 'drift', 50, { drop: 'B' }), s(72, 'jelly', 'pair', 'bigwave', 80),
  s(75, 'puffer', 'trio', 'perchPass', 80), s(79, 'gnat', 'wall5', 'fast', 80), s(80, 'gnat', 'wall5', 'fast', 80),
  say(84, 'WARNING'), boss(87, 'hailclaw'),
];

export const STAGE3 = [
  s(3, 'eel', 'snake4', 'fast', 40), s(4, 'eel', 'snake4', 'fast', 120), s(6, 'gnat', 'snake7', 'loop', 0), s(7, 'gnat', 'snake7', 'loop', 0, FLIP),
  s(10, 'urchin', 'pair', 'perch', 80), s(12, 'lantern', 'single', 'drift', 80, { drop: 'P' }),
  s(14, 'kite', 'vee5', 'straight', 80), s(17, 'anvil', 'single', 'perch', 50), s(19, 'jelly', 'trio', 'bigwave', 80),
  s(22, 'gull', 'stair4', 'cross', 0), s(24, 'gull', 'stair4', 'cross', 0, FLIP), s(26, 'mine', 'wall5', 'slow', 80),
  s(29, 'puffer', 'trio', 'perchNear', 80), s(31, 'lantern', 'single', 'drift', 40, { drop: 'W' }),
  s(34, 'eel', 'snake4', 'zigzag', 0), s(35, 'eel', 'snake4', 'zigzag', 0, FLIP), s(38, 'kite', 'trio', 'wave', 50), s(39, 'kite', 'trio', 'wave', 110),
  s(42, 'gnat', 'wall5', 'fast', 80), s(43, 'gnat', 'wall5', 'fast', 80),
  say(46, 'HAIL ON THE WIND'), boss(48, 'hailstar'),
  s(50, 'lantern', 'single', 'drift', 100, { drop: 'P' }),
  s(52, 'anvil', 'pair', 'perch', 80), s(56, 'gnat', 'snake7', 'zigzag', 0), s(57, 'jelly', 'pair', 'bigwave', 80),
  s(60, 'urchin', 'single', 'perchNear', 80), s(61, 'gull', 'single', 'swoop', 0), s(61.5, 'gull', 'single', 'swoop', 0, FLIP),
  s(64, 'mine', 'wall5', 'slow', 80), s(66, 'eel', 'snake4', 'fast', 60), s(67, 'eel', 'snake4', 'fast', 100),
  s(70, 'lantern', 'single', 'drift', 70, { drop: 'B' }), s(71, 'kite', 'vee5', 'straight', 80),
  s(74, 'puffer', 'pair', 'perchPass', 80), s(76, 'urchin', 'pair', 'perch', 80), s(80, 'gnat', 'snake7', 'loop', 0),
  s(82, 'lantern', 'single', 'drift', 110, { drop: 'L' }),
  say(86, 'THE EYE OPENS'), boss(89, 'crown'),
];
