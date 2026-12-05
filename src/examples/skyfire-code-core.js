// =====================================================================
//  skyfire-code-core.js: the game code of "Emberwing", part 1
// ---------------------------------------------------------------------
//  The files every other file leans on: main, state, rng, pool, input,
//  fx, scoring and rank. Each constant below is one file of the finished
//  project, kept as text (String.raw keeps every character as typed).
//  Inside the text there are no backticks and no dollar-braces, so it
//  can sit in a JavaScript template string exactly as the player sees it.
// =====================================================================

export const MAIN = String.raw`
// main.js: Emberwing starts here.
//
// A small fire-bird flies into a storm to relight the lighthouse.
// Three stages scroll past from right to left; each has a mid-boss and
// a boss. It is a "shoot-'em-up" (shmup for short): you move, you
// fire, and you thread a tiny hitbox through hundreds of bullets.
//
// The game is many small files. Follow the imports to find your way:
//
//   state.js      the shared objects: this game, the bird, tile numbers, limits
//   rng.js        seeded random numbers, so a run plays the same every time
//   pool.js       the object pool: hundreds of things with no "new" during play
//   input.js      keyboard, gamepad and mouse folded into one "pad"
//   fx.js         particles, rings, score pops, hit-stop, slow motion, sounds
//   scoring.js    points, grazing, the multiplier chain, extra lives
//   rank.js       the difficulty that quietly follows how well you play
//   patterns.js   bullet patterns, each a small function of angles
//   emitters.js   reads a "fire" entry of the data and calls a pattern on time
//   bullets.js    the enemy bullets: moving, curving, hitting, grazing
//   paths.js      where an enemy is at time t: lines, waves, curves, swoops
//   enemies.js    every creature: follow a path, fire, get hurt, pop
//   boss.js       bosses as a list of phases
//   level.js      the stage timeline: at time T spawn formation F on path P
//   shots.js      your own shots; the four weapons come from data
//   player.js     Emberwing: moving, focus, the bomb, being hit
//   items.js      pickups: power, weapons, bombs, medals
//   sky.js        the scrolling backdrop: layers, bands, per-line sea
//   hud.js        score, lives, bombs, the chain, the boss bar
//   table.js      the high-score table and its save data
//   scenes/       title, howto, play, entry (initials), win
//   data/*.json   enemies, weapons, paths, formations, bosses, stages, moods

import { scenes } from './state.js';
import { loadTable } from './table.js';
import './scenes/title.js';
import './scenes/howto.js';
import './scenes/play.js';
import './scenes/entry.js';
import './scenes/win.js';

function init() {
  font('small');
  loadTable();
  scene(scenes.title);
}
`;

export const STATE = String.raw`
// state.js: the objects every other file needs to agree on.
//
// A file that imports a plain "export let score" gets a COPY that goes
// stale, so everything shared lives inside objects: every file that
// imports G sees the same, live game.

// Where each picture sits on the tile sheet (see the ART tab).
export const T = {
  DOT: 1, BULLET: 2, SHOT: 6, ITEM: 10, WEAPON: 14, LIFE: 18, BOMB: 19,
  SHIP: 64, ENEMY: 128, ENEMY2: 192, BOSS: 256, LIGHTHOUSE: 486,
};

// What each palette is for.
export const PAL = { UI: 0, SKY: 1, SHIP: 2, WARM: 7, PINK: 8, VIOLET: 9, WHITE: 10, TELL: 11 };

// Colour numbers are palette x 16 + slot. These are the ones used by name.
export const C = {
  INK: 1, CREAM: 2, GREY: 3, RED: 4, ORANGE: 5, YELLOW: 6, GREEN: 7, TEAL: 8, SKY: 9, BLUE: 10, PURPLE: 11, PINK: 12, DARK: 15,
  BG: 16,          // palette 1, the backdrop: add a slot (1-3 sky, 4 glow, 13 foam)
  WARM: 112,       // palette 7: add a slot (2 white, 3-6 fire, 7-8 blue, 9-10 green)
  EB: 128,         // palette 8: enemy pinks
};

// THE BUDGET. Every pool is made once, this big, before play starts. These
// numbers are the most the game will ever show; the tutorial explains how
// they were measured and chosen. (Press SELECT in play to watch them.)
export const LIMIT = { BULLETS: 400, SHOTS: 96, ENEMIES: 48, PARTS: 300, ITEMS: 24 };

// The numbers that tune how the bird feels.
export const TUNE = {
  SPEED: 2.2,        // pixels a frame at full speed
  FOCUS: 1.0,        // ...and while the focus button is held
  HIT_R: 1.5,        // the hitbox: a circle this many pixels in radius (the picture is 16 wide!)
  GRAZE_R: 11,       // a bullet this close that misses is a "graze"
  INVULN: 150,       // frames of safety after a hit or a bomb
  LIVES: 3, BOMBS: 3, CONTINUES: 2,
  EXTEND: 100000,    // points for the first extra life (it doubles each time)
};

export const G = {};        // this game: score, lives, stage, clock... (see newGame)
export const ship = { x: 40, y: 80, inv: 0, dead: 0, fireT: 0, weapon: 0, level: 0, glide: 0, focus: 0 };
export const scenes = {};   // the scenes put themselves in here (so they need not import each other)

export function newGame() {
  Object.assign(G, {
    fresh: false, stage: 0, time: 0, hold: false, frames: 0,
    score: 0, lives: TUNE.LIVES, bombs: TUNE.BOMBS, continues: TUNE.CONTINUES, extendAt: TUNE.EXTEND,
    chain: 0, chainIdle: 0, grazes: 0, medal: 100, kills: 0,
    rank: 0, bulletSpeed: 1, fireRate: 1,
    state: 'play', stateT: 0,      // play, clear, continue, over
    boss: null, bombT: 0, paused: false, debug: false, won: false,
    banner: '', bannerT: 0,
  });
  ship.weapon = 0;
  ship.level = 0;
}
`;

export const RNG = String.raw`
// rng.js: random numbers you can ask for again.
//
// rnd() is different every time, which would make the game impossible
// to test: a crash on frame 9000 might never happen twice. This is a
// SEEDED generator (the method is called xorshift): a little sum that
// turns one number into the next. Start it from the same seed and it
// gives the same numbers in the same order, so the same buttons always
// play out the same game.

let s = 1;

export function seed(n) { s = (n >>> 0) || 1; }

// a number from 0 up to (not including) 1
export function rand() {
  s ^= s << 13; s >>>= 0;
  s ^= s >>> 17;
  s ^= s << 5; s >>>= 0;
  return s / 4294967296;
}

export function randi(n) { return flr(rand() * n); }           // a whole number 0 to n - 1
export function spread(n) { return (rand() - 0.5) * n; }       // from -n/2 to +n/2
`;

export const POOL = String.raw`
// pool.js: the object pool.
//
// THE PROBLEM. A busy moment has 300 bullets, and bullets come and go
// all the time. The obvious code makes each one when it is fired,
//
//     bullets.push({ x, y, vx, vy });
//
// and drops it when it leaves. Every dropped object becomes rubbish
// that JavaScript must find and sweep up later (the "garbage
// collector"). It chooses its own moment, and while it sweeps, the game
// waits: a frame comes late and the screen stutters, usually in the
// middle of the busiest fight.
//
// THE FIX. Make every bullet the game will ever need ONCE, before play
// starts, and then only ever reuse them:
//
//     items   [ live, live, live, live, spare, spare, spare, spare ]
//                                       ^ live = 4
//
// The first "live" items are in use; the rest are waiting.
//   spawn()   hands out items[live] and moves the mark right
//   kill(i)   swaps item i with the LAST live one and moves the mark left
// Both are a couple of steps however full the pool is, and nothing is
// ever made or thrown away. The price: the order changes when something
// dies, and the pool has a hard top (which is also the budget).

export function makePool(size, make) {
  const items = [];
  for (let i = 0; i < size; i++) items.push(make());
  const pool = {
    items, size,
    live: 0,        // how many are in use: always items[0] to items[live - 1]
    peak: 0,        // the most there have ever been (for the budget screen)
    dropped: 0,     // how many times spawn() had nothing left to give
    spawn() {
      if (pool.live >= size) { pool.dropped++; return null; }
      const o = items[pool.live++];
      if (pool.live > pool.peak) pool.peak = pool.live;
      return o;
    },
    // Loop BACKWARDS when you may kill: the item swapped into slot i has
    // already had its turn.   for (let i = pool.live - 1; i >= 0; i--) ...
    kill(i) {
      const last = --pool.live, o = items[i];
      items[i] = items[last];
      items[last] = o;
    },
    clear() { pool.live = 0; },
  };
  return pool;
}
`;

export const INPUT = String.raw`
// input.js: three ways to play, one "pad" for the rest of the game.
//
//                 keyboard / gamepad        mouse
//   move          {DPAD}                    the bird follows the pointer
//   fire          hold {A}                  always firing
//   focus (slow)  hold {B}                  hold the left button
//   bomb          {L} or {R}                right button
//   pause         {START}                   (still {START})
//
// Nothing else in the game calls btn(): it reads "pad". That is what
// lets the mouse join in without the bird's code knowing about it.

export const pad = {
  x: 0, y: 0,            // which way to move, as a direction no longer than 1
  fire: false, focus: false, bomb: false, pause: false, debug: false,
  ok: false, back: false, up: false, down: false,     // for menus
  mouse: false, mx: 0, my: 0,
};

let lastX = -1, lastY = -1;

export function readPad() {
  // The mouse takes over when it moves on the screen; the D-pad takes it back.
  const m = mouse();
  if (m.inside && lastX >= 0 && (abs(m.x - lastX) + abs(m.y - lastY) > 2 || mbtnp(0))) pad.mouse = true;
  lastX = m.inside ? m.x : -1;
  lastY = m.y;
  if (btn('left') || btn('right') || btn('up') || btn('down')) pad.mouse = false;
  pad.mx = m.x;
  pad.my = m.y;

  pad.x = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0);
  pad.y = (btn('down') ? 1 : 0) - (btn('up') ? 1 : 0);
  // A diagonal of (1, 1) is 1.41 long, so the bird would fly 41% faster
  // that way. Scaling both by 0.7071 (one over the square root of 2)
  // makes every direction the same length.
  if (pad.x !== 0 && pad.y !== 0) { pad.x *= 0.7071; pad.y *= 0.7071; }

  pad.fire = btn('a') || pad.mouse;
  pad.focus = btn('b') || (pad.mouse && mbtn(0));
  pad.bomb = btnp('l') || btnp('r') || (pad.mouse && mbtnp(1));
  pad.pause = btnp('start');
  pad.debug = btnp('select');
  pad.ok = btnp('a') || btnp('start') || mbtnp(0);
  pad.back = btnp('b');
  pad.up = btnp('up');
  pad.down = btnp('down');
}
`;

export const FX = String.raw`
// fx.js: game feel. Particles, rings, score pops, hit-stop, slow motion
// and a sound helper. The console has burst() for particles, but it
// makes a new object for every spark; in a game with this many sparks
// we use our own pool instead (see pool.js for why).

import { makePool } from './pool.js';
import { LIMIT, C } from './state.js';
import { rand } from './rng.js';

export const fx = {
  stop: 0,      // HIT-STOP: frames the whole world stands still (a big kill "lands")
  slow: 0,      // SLOW MOTION: frames during which the world moves one frame in three
  flash: 0,     // a white flash that fades (the bomb, a boss going down)
  booms: 0, bx: 0, by: 0, br: 0,     // a string of explosions around a dying boss
};

// Colour ramps: a particle walks along one of these as it ages.
const RAMPS = [
  [C.WARM + 2, C.WARM + 3, C.WARM + 4, C.WARM + 5, C.WARM + 6],     // 0 fire
  [C.EB + 2, C.EB + 3, C.EB + 4, C.EB + 5],                         // 1 pink (a cancelled bullet)
  [C.CREAM, C.GREY, C.GREY, C.DARK],                                // 2 smoke
  [C.CREAM, C.WARM + 7, C.WARM + 8, C.BLUE],                        // 3 cool sparks (a graze)
];

const parts = makePool(LIMIT.PARTS, () => ({ x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, ramp: 0, size: 1 }));
const rings = makePool(8, () => ({ x: 0, y: 0, r: 0, grow: 0, age: 0, life: 1, c: 0 }));
const pops = makePool(16, () => ({ x: 0, y: 0, n: 0, age: 0 }));
export const pools = { parts };

// n particles flying out in every direction from (x, y)
export function puff(x, y, n, ramp, speed, life, size) {
  for (let i = 0; i < n; i++) {
    const p = parts.spawn();
    if (!p) return;                       // the pool is full: sparks are the first thing to go without
    const a = rand() * PI * 2, v = speed * (0.3 + rand() * 0.7);
    p.x = x; p.y = y;
    p.vx = cos(a) * v; p.vy = sin(a) * v;
    p.age = 0; p.life = flr(life * (0.6 + rand() * 0.4));
    p.ramp = ramp; p.size = size || 1;
  }
}

export function ring(x, y, r, grow, life, c) {
  const o = rings.spawn();
  if (!o) return;
  o.x = x; o.y = y; o.r = r; o.grow = grow; o.age = 0; o.life = life; o.c = c;
}

// a number that floats up from a kill
export function pop(x, y, n) {
  const o = pops.spawn();
  if (!o) return;
  o.x = x; o.y = y; o.n = n; o.age = 0;
}

// Should the world move this frame? Called once at the top of the play update.
export function worldRuns() {
  if (fx.stop > 0) { fx.stop--; return false; }
  if (fx.slow > 0) { fx.slow--; return fx.slow % 3 === 0; }
  return true;
}

export function updateFx() {
  for (let i = parts.live - 1; i >= 0; i--) {
    const p = parts.items[i];
    p.x += p.vx; p.y += p.vy;
    p.vx *= 0.95; p.vy *= 0.95;          // drag: sparks leap out and then hang
    if (++p.age >= p.life) parts.kill(i);
  }
  for (let i = rings.live - 1; i >= 0; i--) {
    const o = rings.items[i];
    o.r += o.grow;
    if (++o.age >= o.life) rings.kill(i);
  }
  for (let i = pops.live - 1; i >= 0; i--) {
    const o = pops.items[i];
    o.y -= 0.4;
    if (++o.age >= 40) pops.kill(i);
  }
  if (fx.flash > 0) fx.flash = max(0, fx.flash - 0.06);
  if (fx.booms > 0 && --fx.booms % 5 === 0) {
    const x = fx.bx + (rand() - 0.5) * fx.br * 2, y = fx.by + (rand() - 0.5) * fx.br * 2;
    puff(x, y, 10, 0, 2, 24, 2);
    ring(x, y, 2, 1.2, 12, C.WARM + 4);
    snd('pop', 4);
  }
}

export function drawFx() {
  for (let i = 0; i < rings.live; i++) { const o = rings.items[i]; circ(o.x, o.y, o.r, o.c); }
  for (let i = 0; i < parts.live; i++) {
    const p = parts.items[i], ramp = RAMPS[p.ramp];
    const c = ramp[flr(p.age / p.life * ramp.length)];
    if (p.size > 1 && p.age < p.life / 2) rectfill(p.x - 1, p.y - 1, 2, 2, c);
    else pset(p.x, p.y, c);
  }
}

export function drawPops() {
  for (let i = 0; i < pops.live; i++) {
    const o = pops.items[i];
    print(o.n, o.x - 6, o.y, o.age < 6 ? C.CREAM : C.YELLOW, { shadow: C.INK });
  }
}

export function clearFx() { parts.clear(); rings.clear(); pops.clear(); fx.stop = fx.slow = fx.flash = fx.booms = 0; }

// ---- sounds: each kind on its own channel, and never too often ----

const CH = { shot: 7, hit: 6, graze: 6, blip: 6, cancel: 6, pop: 5, boom: 5, hurt: 5, bomb: 5, phase: 5, roar: 5 };
const last = {};

// Play a sound unless the same one played within the last "gap" frames. Forty
// creatures popping in one frame should be one pop, not forty fighting for a channel.
export function snd(name, gap) {
  const now = frame();
  if (now - (last[name] || -99) < (gap || 2)) return;
  last[name] = now;
  sfx(name, CH[name] || 4);
}
`;

export const SCORING = String.raw`
// scoring.js: points, grazing and the multiplier chain.
//
// Dodging alone gets dull, so the game pays you for taking risks:
//
//   GRAZE   a bullet that passes within GRAZE_R pixels without hitting
//           gives a few points and feeds the chain.
//   CHAIN   a meter from 0 to 100. Kills and grazes fill it; it drains
//           when you do neither for a second. Every 12.5 on the meter
//           is +1 to the MULTIPLIER (x1 to x9), and every kill is
//           worth its points times the multiplier.
//
// So the best scores come from flying close and never letting up,
// which is exactly the exciting way to play.

import { G, TUNE, C } from './state.js';
import { pop, puff, snd } from './fx.js';

const CHAIN_KILL = 5, CHAIN_GRAZE = 3, CHAIN_REST = 70, CHAIN_DRAIN = 0.2;

export function mult() { return 1 + flr(G.chain / 12.5); }

export function addScore(n) {
  G.score += n;
  if (G.score >= G.extendAt) {         // an extra life, at 100,000 and then at double each time
    G.extendAt *= 2;
    G.lives++;
    G.banner = 'EXTRA LIFE';
    G.bannerT = 120;
    snd('extend', 30);
  }
}

export function chainUp(amount) {
  G.chain = min(100, G.chain + amount);
  G.chainIdle = 0;
}

// once a frame: after a short rest the meter drains
export function tickChain() {
  if (++G.chainIdle > CHAIN_REST && G.chain > 0) G.chain = max(0, G.chain - CHAIN_DRAIN);
}

export function killScore(base, x, y, big) {
  const pts = base * mult();
  addScore(pts);
  chainUp(big ? CHAIN_KILL * 3 : CHAIN_KILL);
  G.kills++;
  if (big || mult() > 1) pop(x, y - 6, pts);
}

export function graze(x, y) {
  G.grazes++;
  addScore(10 * mult());
  chainUp(CHAIN_GRAZE);
  puff(x, y, 2, 3, 1.5, 12);
  snd('graze', 3);
}
`;

export const RANK = String.raw`
// rank.js: difficulty that follows the player ("rank", or dynamic
// difficulty).
//
// One fixed difficulty is too hard for a newcomer and too soft for an
// expert. So the game keeps one number, rank, from 0 to 1:
//
//   it creeps UP   while you survive, and when you pick up power you
//                  cannot use
//   it drops       when you lose a life (a lot) or use a bomb (a little)
//
// Rank changes only two things, both gentle: how fast enemy bullets fly
// and how long creatures wait between volleys. Each stage also has a
// floor (data/stages.json), so stage 3 is never as soft as stage 1.

import { G } from './state.js';

const CLIMB = 0.00010;        // per frame: about +0.36 a minute
const SPEED_GAIN = 0.4;       // at rank 1 bullets are 40% faster
const RATE_GAIN = 0.35;       // at rank 1 creatures wait 35% less

export function updateRank(floor) {
  G.rank = clamp(G.rank + CLIMB, floor, 1);
  G.bulletSpeed = 1 + G.rank * SPEED_GAIN;
  G.fireRate = 1 - G.rank * RATE_GAIN;
}

export function nudgeRank(by) { G.rank = clamp(G.rank + by, 0, 1); }
`;
