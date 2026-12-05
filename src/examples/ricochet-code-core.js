// =====================================================================
//  ricochet-code-core.js: the game code of "Winterspark", part 1
// ---------------------------------------------------------------------
//  The files every other file leans on: main, state, rng, input, clock,
//  physics, grid and levels. Each constant below is one file of the
//  finished project, kept as text (String.raw keeps every character as
//  typed). Inside the text there are no backticks and no dollar-braces,
//  so it can sit in a JavaScript template string exactly as the player
//  sees it in the CODE tab.
// =====================================================================

export const MAIN = String.raw`
// main.js: Winterspark starts here.
//
// A brick-breaker. Keep an ember alive on a copper warming pan and thaw
// a frozen garden, 24 beds in four zones, with two things that fight back.
//
// The game is many small files. Follow the imports to find your way:
//
//   state.js        the shared objects: this game, the field, tile and colour numbers
//   rng.js          seeded random numbers, so a bed plays the same way twice
//   input.js        mouse, keyboard and gamepad folded into one "pad"
//   clock.js        the fixed time step, slow motion and hit-stop
//   physics.js      the maths: reflect, closest point, the swept test
//   grid.js         the spatial grid: which bricks are near this ball?
//   levels.js       reads the beds from data/levels-*.json
//   bricks.js       the bricks: making, hitting, drifting, growing back, unlocking
//   explode.js      firepot chain reactions (a flood fill)
//   collide.js      "what does this ball hit first?"
//   steer.js        the pan's bounce, spin, constant speed, no boring loops
//   balls.js        the embers: one tick of movement, trails, multi-ball
//   paddle.js       the warming pan, and its sparks
//   powerups.js     capsules: falling, catching, timers
//   boss.js         the two bosses and their icicles
//   world.js        runs all of the above for one tick, and draws them
//   fx.js           game feel: combo notes, shake, floating numbers
//   debug.js        the see-the-physics overlay (SELECT while playing)
//   hud.js          score, embers left, capsule timers
//   scenes/         title, howto, play, over (lost or won)
//   lab/            the physics lab: four pages you can play with
//   data/*.json     bricks, capsules, bosses and the beds

import { scenes, loadMeta } from './state.js';
import { readInput } from './input.js';
import './scenes/title.js';
import './scenes/howto.js';
import './scenes/play.js';
import './scenes/over.js';
import './lab/lab.js';

function init() {
  font('small');
  loadMeta();
  scene(scenes.title);
}

// main's update() runs before the scene's, so every scene finds the pad already read
function update() {
  readInput();
}
`;

export const STATE = String.raw`
// state.js: the objects every other file needs to agree on.
//
// A file that imports a plain "export let score" gets a COPY that goes
// stale, so everything shared lives inside objects: every file that
// imports "game" sees the same, live game.

// The bed: where embers can be. The hedge is 16 pixels thick each side.
export const FIELD = { L: 16, R: 224, T: 10, B: 160 };

// The brick grid: 13 columns of 16x8 bricks, starting just under the top.
export const GRID = { X: 16, Y: 18, CW: 16, CH: 8, COLS: 13, ROWS: 12 };

// Where pictures sit on the tile sheet (see the ART tab).
export const T = { EMBER: 9, ICICLE: 11, BOLT: 12, PAN_L: 32, PAN_M: 33, PAN_R: 34, ICE: 64, SPROUT: 86, SPROUT_B: 88 };

// Colour numbers are palette x 16 + slot. These are the ones used by name.
export const C = {
  INK: 1, CREAM: 2, GREY: 3, RED: 4, ORANGE: 5, YELLOW: 6, GREEN: 7, TEAL: 8, SKY: 9, BLUE: 10, PURPLE: 11, PINK: 12, DARK: 15,
  NIGHT: 17,                    // the garden palette's darkest slot: it changes with the zone
  FROST: 23,
  EMBER: [50, 51, 52, 53, 54],  // palette 3: cream, yellow, orange, red, dark red
  WHITE: 34,
};
export const PAL = { GARDEN: 1, ICE: 2, WARM: 3, FLASH: 7, ZONE: 8 };

export const START_LIVES = 3, MAX_LIVES = 5;

// This game: the score and what is going on right now.
export const game = {
  level: 0,            // which bed, counting from 0
  score: 0, lives: START_LIVES,
  combo: 0,            // bricks broken since an ember last touched the pan
  bestCombo: 0,
  state: 'serve',      // serve, play, lost, clear (see scenes/play.js)
  t: 0,                // frames spent in this state
  lab: false,          // the physics lab borrows the whole game: no lives, no score
};

export const meta = { best: 0, reached: 0, wins: 0 };   // kept between visits
export const scenes = {};   // the scenes put themselves in here (so they need not import each other)

// 1 for the first three bricks of a combo, then one more for every three, up to 8
export function multiplier() {
  return min(8, 1 + flr(game.combo / 3));
}

export function loadMeta() {
  const saved = load('winterspark', null);
  if (saved) Object.assign(meta, saved);
}

export function saveMeta() {
  meta.best = max(meta.best, game.score);
  save('winterspark', meta);
}
`;

export const RNG = String.raw`
// rng.js: random numbers you can ask for again.
//
// rnd() is different every time, which is fine for which way a bit of
// ice flies. But WHICH brick drops a capsule is part of the game, and a
// game you want to test has to do the same thing twice. A seeded
// generator is a little sum that turns one number into the next: start
// it from the same seed and the same numbers come out in the same order.
// (The sum is called mulberry32. The odd-looking steps stir the bits.)

let s = 1;

export function seed(n) {
  s = n >>> 0;
}

// a number from 0 up to (not including) 1
export function roll() {
  s = (s + 0x6D2B79F5) >>> 0;
  let x = s;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

// Pick from a list where each thing has a "weight": a weight of 4 comes up
// four times as often as a weight of 1.
export function weighted(list) {
  let total = 0;
  for (const it of list) total += it.weight;
  let r = roll() * total;
  for (const it of list) {
    r -= it.weight;
    if (r < 0) return it;
  }
  return list[list.length - 1];
}
`;

export const INPUT = String.raw`
// input.js: three ways to play, one "pad" for the rest of the game.
//
//                  mouse                 keyboard / gamepad
//   move the pan   move (it IS the pan)  left and right, with a run-up
//   launch, fire   left button           {A}
//   pause          right button          {START}
//   see physics                          {SELECT}
//
// Whoever was used last is in charge: move the mouse and the pan sits
// under the pointer; press an arrow and it goes back to the buttons.
// Everything else asks the pad, never btn() or mouse() directly, so
// there is one place that decides what "launch" means.

export const pad = {
  mouse: false,        // is the mouse in charge right now?
  mx: 120, my: 80,     // where the pointer is
  dir: 0,              // left and right as -1, 0 or 1
  fire: false,         // held: A or the left button
  go: false,           // pressed this frame: A or a click
  click: false,        // a click (menus want to know it was the mouse)
  back: false, pause: false, select: false,
  up: false, down: false, left: false, right: false, l: false, r: false,   // pressed this frame (menus)
};

let lastX = -1, lastY = -1;

export function readInput() {
  const m = mouse();
  if (m.inside && (m.x !== lastX || m.y !== lastY || mbtn())) pad.mouse = true;
  if (btn('left') || btn('right') || btn('up') || btn('down') || btn('a')) pad.mouse = false;
  lastX = m.x;
  lastY = m.y;
  pad.mx = m.x;
  pad.my = m.y;

  pad.dir = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0);
  pad.click = mbtnp();
  pad.fire = btn('a') || mbtn();
  pad.go = btnp('a') || pad.click;
  pad.back = btnp('b');
  pad.pause = btnp('start') || mbtnp('right');
  pad.select = btnp('select');
  pad.up = btnp('up');
  pad.down = btnp('down');
  pad.left = btnp('left');
  pad.right = btnp('right');
  pad.l = btnp('l');
  pad.r = btnp('r');
}

// The right words for whoever is playing: "CLICK" for a mouse, the A key or button otherwise.
export function word(mouseWord, padWord) {
  return pad.mouse ? mouseWord : padWord;
}
`;

export const CLOCK = String.raw`
// clock.js: the fixed time step.
//
// The world (embers, bricks, capsules, bosses) moves in TICKS. A tick
// is always the same size, so the physics gives the same answer on
// every machine. What changes is how many ticks happen per frame:
//
//   scale 1     one tick every frame            normal play
//   scale 0.5   one tick every other frame      the "still air" capsule
//   freeze      no ticks at all for a while     hit-stop on the last brick
//
// "acc" is the accumulator: time that has been asked for but not yet
// simulated. Each frame adds "scale" to it, and a tick is taken for as
// long as there is time owing. The pan is NOT part of this: it reads the
// player every frame, so slow motion slows the world but never the hands.

export const clock = {
  acc: 0,          // -1 to 0 after a frame: how far PAST the picture the world has got
  scale: 1,        // ticks per frame (the capsule sets this)
  gear: 1,         // one more multiplier, for the physics lab's slow-motion dial
  freeze: 0,       // frames of hit-stop left
  alpha: 1,        // 0 to 1: how far the picture is from the tick before last to the last
  ticks: 0,        // ticks since the bed began
};

export function resetClock() {
  clock.acc = 0;
  clock.scale = 1;
  clock.gear = 1;
  clock.freeze = 0;
  clock.alpha = 1;
  clock.ticks = 0;
}

// Call once a frame. "tick" is the function that moves the world one step.
export function advance(tick) {
  if (clock.freeze > 0) {          // hit-stop: the world holds its breath
    clock.freeze--;
    return;
  }
  clock.acc += clock.scale * clock.gear;
  let n = 0;
  while (clock.acc > 0 && n < 4) { // never more than 4 in one frame, whatever happens
    tick();
    clock.ticks++;
    clock.acc -= 1;
    n++;
  }
  // The world is now a little AHEAD of the picture. alpha says where the picture
  // sits between the last two ticks, so things can be drawn part of the way.
  clock.alpha = clamp(1 + clock.acc, 0, 1);
}

// Draw-time helper: where between "before" and "now" is the picture?
export function between(before, now) {
  return before + (now - before) * clock.alpha;
}
`;

export const PHYSICS = String.raw`
// physics.js: the three pieces of maths the whole game stands on.
//
// Nothing in here knows about embers, bricks or pans: it is all "a
// circle", "a box" and "a velocity", so the game and the physics lab
// can both use it. A box is any object with x, y, w, h (top-left
// corner and size). Answers are written into an "out" object you pass
// in, so nothing new is made 60 times a second.

// ---- 1. reflection: v' = v - 2(v.n)n ----
// b has vx, vy. (nx, ny) is the surface's normal: an arrow of length 1
// pointing straight out of the surface.
export function reflect(b, nx, ny) {
  const into = b.vx * nx + b.vy * ny;    // v.n: how fast it moves along the normal (negative = into the surface)
  b.vx -= 2 * into * nx;                 // take that part away twice: once to stop, once to send it back
  b.vy -= 2 * into * ny;
}

// ---- 2. circle against box: the closest point ----
// Is a circle at (cx, cy) with radius r touching the box? If so, out gets:
//   px, py   the point of the box nearest the circle's middle
//   nx, ny   the way to push the circle to get it out (the normal)
//   depth    how far to push
//   corner   was the nearest point a corner?    inside   was the middle INSIDE the box?
export function circleBox(cx, cy, r, box, out) {
  const px = clamp(cx, box.x, box.x + box.w);   // clamping each number on its own
  const py = clamp(cy, box.y, box.y + box.h);   // IS "the nearest point of the box"
  const dx = cx - px, dy = cy - py;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return false;
  out.px = px;
  out.py = py;
  if (d2 > 0.000001) {
    const d = sqrt(d2);
    out.nx = dx / d;
    out.ny = dy / d;
    out.depth = r - d;
    out.corner = dx !== 0 && dy !== 0;     // clamped both ways: the nearest point is a corner
    out.inside = false;
    return true;
  }
  // The middle is inside the box, so "nearest point" is the middle itself and
  // gives no direction. Leave by the nearest side instead.
  const toL = cx - box.x, toR = box.x + box.w - cx, toT = cy - box.y, toB = box.y + box.h - cy;
  const m = min(toL, toR, toT, toB);
  out.nx = m === toL ? -1 : m === toR ? 1 : 0;
  out.ny = out.nx !== 0 ? 0 : m === toT ? -1 : 1;
  out.depth = m + r;
  out.corner = false;
  out.inside = true;
  return true;
}

// ---- 3. the swept test: a ray against the box grown by the radius ----
// A circle of radius r starts at (x0, y0) and wants to move by (dx, dy).
// Where does it FIRST touch the box? out.t is how far along the move
// (0 = at the start, 1 = at the end), out.nx, out.ny the normal there.
//
// The trick: a circle touching a box is the same as its MIDDLE touching
// a box that is r bigger on every side (with rounded corners). So the
// circle becomes a point, and its path a line.
export function sweepBox(x0, y0, dx, dy, r, box, out) {
  const lx = box.x - r, hx = box.x + box.w + r;
  const ly = box.y - r, hy = box.y + box.h + r;
  // when does the line enter and leave the left-right stripe, and the top-bottom stripe?
  let inX = -Infinity, outX = Infinity, inY = -Infinity, outY = Infinity;
  if (dx !== 0) {
    const a = (lx - x0) / dx, b = (hx - x0) / dx;
    inX = min(a, b);
    outX = max(a, b);
  } else if (x0 <= lx || x0 >= hx) return false;
  if (dy !== 0) {
    const a = (ly - y0) / dy, b = (hy - y0) / dy;
    inY = min(a, b);
    outY = max(a, b);
  } else if (y0 <= ly || y0 >= hy) return false;
  const enter = max(inX, inY);            // inside the box once inside BOTH stripes
  const exit = min(outX, outY);           // outside again on leaving EITHER
  if (enter > exit || exit < 0 || enter > 1) return false;

  // WHICH side? The stripe it entered last is the side it hit.
  let t = enter, nx = 0, ny = 0;
  if (inX > inY) nx = dx > 0 ? -1 : 1;
  else ny = dy > 0 ? -1 : 1;

  // The corner case. The grown box has square corners, but a circle rolls round a
  // corner. If the touch is past the end of both sides, test the corner as a circle.
  const hitX = x0 + dx * max(t, 0), hitY = y0 + dy * max(t, 0);
  const cx = hitX < box.x ? box.x : hitX > box.x + box.w ? box.x + box.w : null;
  const cy = hitY < box.y ? box.y : hitY > box.y + box.h ? box.y + box.h : null;
  if (cx !== null && cy !== null) {
    // a ray against a circle of radius r at the corner: solve |start + t*move - corner| = r
    const mx = x0 - cx, my = y0 - cy;
    const a = dx * dx + dy * dy, b = mx * dx + my * dy, c = mx * mx + my * my - r * r;
    const disc = b * b - a * c;
    if (disc < 0) return false;           // the line slips past the corner
    t = (-b - sqrt(disc)) / a;
    if (t < 0 || t > 1) return false;
    nx = (x0 + dx * t - cx) / r;          // the normal points from the corner to the ball
    ny = (y0 + dy * t - cy) / r;
    out.corner = true;
  } else {
    if (t < 0) return false;              // already overlapping a flat side: rescue() in balls.js deals with it
    out.corner = false;
  }
  out.t = t;
  out.nx = nx;
  out.ny = ny;
  return true;
}
`;

export const GRID_FILE = String.raw`
// grid.js: the spatial grid.
//
// A bed can hold 150 bricks, and with twelve embers that is 1800 tests
// a tick if every ember asks every brick. Almost all of them are wasted:
// a brick on the far side of the screen cannot be hit this tick.
//
// So the bed is cut into cells (one brick wide, one brick tall) and each
// cell keeps a list of the bricks touching it: its "bucket". An ember
// only looks in the buckets its path crosses, usually two to six of
// them. A brick that never moves sits in one bucket for ever; a drifting
// floe is taken out and put back as it goes.

import { GRID } from './state.js';

const buckets = [];
for (let i = 0; i < GRID.COLS * GRID.ROWS; i++) buckets.push([]);
const NOTHING = [];
let stamp = 0;      // goes up by one per question, so a brick in two buckets is only answered once

export const gridStats = { asked: 0, found: 0, c0: 0, r0: 0, c1: 0, r1: 0 };   // for the debug overlay

const col = (x) => clamp(flr((x - GRID.X) / GRID.CW), 0, GRID.COLS - 1);
const row = (y) => clamp(flr((y - GRID.Y) / GRID.CH), 0, GRID.ROWS - 1);

export function gridClear() {
  for (const b of buckets) b.length = 0;
}

// Put a brick in every bucket its box touches (one for a still brick, two for a floe between cells).
export function gridAdd(b) {
  b.cells = [];
  const c0 = col(b.x), c1 = col(b.x + b.w - 0.01), r0 = row(b.y), r1 = row(b.y + b.h - 0.01);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const i = r * GRID.COLS + c;
    buckets[i].push(b);
    b.cells.push(i);
  }
}

export function gridRemove(b) {
  for (const i of b.cells) {
    const k = buckets[i].indexOf(b);
    if (k >= 0) buckets[i].splice(k, 1);
  }
  b.cells = [];
}

// Every brick whose bucket touches this rectangle, added to "out" (each brick once).
export function gridQuery(x0, y0, x1, y1, out) {
  if (x1 < GRID.X || y1 < GRID.Y || x0 > GRID.X + GRID.COLS * GRID.CW || y0 > GRID.Y + GRID.ROWS * GRID.CH) return out;
  stamp++;
  const c0 = col(x0), c1 = col(x1), r0 = row(y0), r1 = row(y1);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    for (const b of buckets[r * GRID.COLS + c]) {
      if (b.stamp === stamp) continue;
      b.stamp = stamp;
      out.push(b);
    }
  }
  gridStats.asked++;
  gridStats.found += out.length;
  gridStats.c0 = c0; gridStats.r0 = r0; gridStats.c1 = c1; gridStats.r1 = r1;
  return out;
}

// The bucket of one cell by column and row (the firepots use this to find their neighbours).
export function cellAt(c, r) {
  if (c < 0 || r < 0 || c >= GRID.COLS || r >= GRID.ROWS) return NOTHING;
  return buckets[r * GRID.COLS + c];
}
`;

export const LEVELS = String.raw`
// levels.js: the beds, read from the data files.
//
// Each data/levels-*.json file is one zone: { zone, levels: [ ... ] }.
// A level is a name, a tip, and "rows": the bed drawn in text, one
// character per brick (the characters are in data/bricks.json).
//
// TO ADD A BED: open one of the levels files in the CODE tab, copy a
// level, and change its rows. Every row is 13 characters. That is all:
// the title screen, the bed counter and the ending count the beds here.

import gate from './data/levels-1-gate.json';
import orchard from './data/levels-2-orchard.json';
import pond from './data/levels-3-pond.json';
import glasshouse from './data/levels-4-glasshouse.json';
import lab from './data/lab.json';

export const zones = [gate, orchard, pond, glasshouse];
export const levels = [];
zones.forEach((z, zi) => {
  for (const l of z.levels) levels.push({ ...l, zone: zi, zoneName: z.zone });
});
export const labLevel = { ...lab, zone: 0, zoneName: 'LAB' };

// How fast embers fly on bed n (counting from 0), in pixels per tick. A level may say
// its own "speed"; otherwise it creeps up a little every bed and steps down at each
// new zone, because a new zone brings a new kind of brick to learn.
export function levelSpeed(n) {
  const l = levels[n];
  if (l && l.speed) return l.speed;
  return 1.75 + n * 0.035 - flr(n / 6) * 0.06;
}
`;
