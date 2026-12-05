// =====================================================================
//  ricochet-code-play.js: the game code of "Winterspark", part 2
// ---------------------------------------------------------------------
//  Everything that lives on the bed: bricks, firepot chains, the
//  "what do I hit first?" question, the pan's bounce, the embers, the
//  pan itself, capsules, the bosses, and world.js which runs them all.
//  Each constant is one file of the project, kept as text (no backticks
//  and no dollar-braces inside).
// =====================================================================

export const BRICKS_FILE = String.raw`
// bricks.js: every brick on the bed.
//
// What a brick IS comes from data/bricks.json: its character in the
// level text, how many hits it takes, its pictures, and a few words
// that switch behaviour on (solid, explosive, move, regen, key, locked,
// gift). This file gives those words their meaning. A new kind of brick
// that only mixes existing words needs no code at all.

import kinds from './data/bricks.json';
import { GRID, FIELD, T, PAL, game, multiplier } from './state.js';
import { gridClear, gridAdd, gridRemove, gridQuery } from './grid.js';
import { circleBox } from './physics.js';
import { lightFuse } from './explode.js';
import { maybeDrop } from './powerups.js';
import { balls } from './balls.js';
import { boss } from './boss.js';
import { brickBroken, clink, lastBrick, popup } from './fx.js';

const byChar = {};
for (const k of kinds) byChar[k.ch] = k;

export const bricks = { list: [], left: 0, keys: 0 };   // left: how many still HAVE to be broken

const SPROUT_AT = 90;     // a vine shows shoots this many ticks before it is back
const near = [], touch = {};

export function loadBricks(rows) {
  bricks.list.length = 0;
  gridClear();
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (byChar[row[c]]) addBrick(row[c], c, r);
  });
}

export function addBrick(ch, c, r) {
  const def = byChar[ch];
  const b = {
    brick: true, def, col: c, row: r,
    x: GRID.X + c * GRID.CW, y: GRID.Y + r * GRID.CH, w: GRID.CW, h: GRID.CH,
    hp: def.hp, alive: true, locked: !!def.locked,
    vx: def.move ? (r % 2 ? -def.move : def.move) : 0,     // floes on odd rows start the other way
    flash: 0, wait: 0, grow: 0, lit: false, step: 0, cells: [], stamp: 0,
  };
  bricks.list.push(b);
  gridAdd(b);
  recount();
  return b;
}

function recount() {
  bricks.left = 0;
  bricks.keys = 0;
  for (const b of bricks.list) {
    if (!b.alive) continue;
    if (b.def.need) bricks.left++;
    if (b.def.key) bricks.keys++;
  }
}

// Hit a brick. Returns true if that broke it.
export function damage(b, amount, ball) {
  if (!b.alive) return false;
  b.flash = 5;
  if (b.def.solid || b.locked) { clink(b); return false; }
  if (ball) ball.stale = 0;                 // it is getting somewhere: see lively() in steer.js
  b.hp -= amount;
  if (b.hp > 0) { sfx('crack', 6); return false; }
  destroy(b, ball);
  return true;
}

function destroy(b, ball) {
  b.alive = false;
  gridRemove(b);
  game.combo++;
  game.bestCombo = max(game.bestCombo, game.combo);
  const points = b.def.score * multiplier();
  game.score += points;
  brickBroken(b, points, ball ? ball.speed : 0);
  if (b.def.regen) b.wait = b.def.regen * 60;
  if (b.def.explosive && !b.lit) lightFuse(b);
  maybeDrop(b, b.def.gift);
  recount();
  if (b.def.key && bricks.keys === 0) unlock();
  if (b.def.need && bricks.left === 0 && !boss.alive) lastBrick(b);
}

// The last key is gone: every lock becomes ordinary ice.
function unlock() {
  let any = false;
  for (const b of bricks.list) {
    if (!b.alive || !b.locked) continue;
    b.locked = false;
    b.flash = 14;
    burst(b.x + 8, b.y + 4, [69, 70, 71], 4, { speed: 0.8, life: 20 });
    any = true;
  }
  if (any) { sfx('unlock', 7); popup(120, 70, 'UNLOCKED', 6); }
}

export function tickBricks() {
  for (const b of bricks.list) {
    if (b.flash > 0) b.flash--;
    if (!b.alive) {
      if (b.wait > 0 && --b.wait === 0) regrow(b);
      continue;
    }
    if (b.grow > 0) b.grow--;
    if (b.vx !== 0) drift(b);
  }
}

// A vine comes back, unless an ember is sitting where it wants to grow.
function regrow(b) {
  for (const ball of balls) {
    if (circleBox(ball.x, ball.y, 5, b, touch)) { b.wait = 12; return; }   // try again in a moment
  }
  b.alive = true;
  b.hp = b.def.hp;
  b.grow = 10;
  gridAdd(b);
  recount();
  sfx('regrow', 6);
}

// A floe slides along its row and turns round at the hedge or at another brick.
function drift(b) {
  const nx = b.x + b.vx;
  let blocked = nx < FIELD.L || nx + b.w > FIELD.R;
  near.length = 0;
  gridQuery(nx, b.y + 1, nx + b.w, b.y + b.h - 1, near);
  for (const o of near) if (o !== b && nx < o.x + o.w && nx + b.w > o.x) blocked = true;
  if (blocked) { b.vx = -b.vx; return; }
  gridRemove(b);        // the grid must always know where a brick is NOW
  b.x = nx;
  gridAdd(b);
}

export function drawBricks() {
  for (const b of bricks.list) {
    if (!b.alive) {
      if (b.wait > 0 && b.wait < SPROUT_AT) spr(b.wait < 40 ? T.SPROUT_B : T.SPROUT, b.x, b.y, { w: 2 });
      continue;
    }
    const d = b.def;
    let tile = d.tiles[min(b.hp, d.tiles.length) - 1];
    if (d.anim) tile = anim(d.anim);
    if (d.open && !b.locked) tile = d.open;
    if (b.grow > 5) tile = T.SPROUT_B;
    // a hit brick flashes white for a few ticks; a lit firepot blinks until it goes off
    const white = b.flash > 0 || (b.lit && frame() % 6 < 3);
    spr(tile, flr(b.x), b.y, white ? { w: 2, pal: PAL.FLASH } : { w: 2 });
    hitbox(b.x, b.y, b.w, b.h, 9);
  }
}
`;

export const EXPLODE = String.raw`
// explode.js: firepot chain reactions.
//
// When a firepot breaks, every firepot touching it goes too, and every
// one touching those, and so on. Finding "everything connected to this
// one" is a FLOOD FILL: start with one cell in a queue; take a cell
// out, look at its neighbours, and put the ones that qualify (and have
// not been seen) on the end of the queue; stop when the queue is empty.
//
// The fill is done all at once, on the tick the first pot breaks. But
// each pot remembers how many steps from the start it was, and its
// blast waits that many beats. So the player SEES the fire run along
// the row, though the game knew the whole chain from the first moment.

import { gridQuery, cellAt } from './grid.js';
import { damage } from './bricks.js';
import { blastFx } from './fx.js';

const BEAT = 5;           // ticks between one pot going off and the next. 0 = all at once
const BLAST = 2;          // hits taken off everything next to a blast

export const fuses = [];  // pots waiting to go off: { b, t }
const near = [];

export function clearFuses() {
  fuses.length = 0;
}

// Flood fill outward from "start" through touching firepots (corners count).
export function lightFuse(start) {
  const queue = [start];
  start.lit = true;               // "lit" is the seen-it mark: without it two pots would queue each other for ever
  start.step = 0;
  for (let i = 0; i < queue.length; i++) {     // the queue grows while we walk it
    const b = queue[i];
    fuses.push({ b, t: 1 + b.step * BEAT });
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      for (const n of cellAt(b.col + dc, b.row + dr)) {
        if (!n.alive || !n.def.explosive || n.lit) continue;
        n.lit = true;
        n.step = b.step + 1;
        queue.push(n);
      }
    }
  }
}

export function tickFuses() {
  for (let i = fuses.length - 1; i >= 0; i--) {
    if (--fuses[i].t > 0) continue;
    const b = fuses[i].b;
    fuses.splice(i, 1);
    blast(b);
  }
}

function blast(b) {
  if (b.alive) damage(b, 99, null);          // the pot itself (the first one is already gone)
  blastFx(b);
  // everything in the eight cells round it takes the blast
  near.length = 0;
  gridQuery(b.x - 8, b.y - 4, b.x + b.w + 8, b.y + b.h + 4, near);
  for (const n of near) {
    if (n.def.explosive) { if (!n.lit) lightFuse(n); continue; }   // (a pot the fill missed: light it now)
    damage(n, BLAST, null);
  }
}
`;

export const COLLIDE = String.raw`
// collide.js: "what does this ember hit first?"
//
// Everything an ember can bounce off is a box: the three hedges (two
// sides and the top), the pan, a boss, and the bricks. firstHit() runs
// the swept test from physics.js against the ones that could matter and
// keeps the earliest touch. Bricks come from the spatial grid, so only
// the few near the ember's path are tested.

import { FIELD } from './state.js';
import { sweepBox } from './physics.js';
import { gridQuery, gridStats } from './grid.js';
import { paddle } from './paddle.js';
import { boss } from './boss.js';

export const BALL_R = 3;

// The hedges are boxes far bigger than the screen, so nothing can get round them.
const WALLS = [
  { x: FIELD.L - 80, y: -80, w: 80, h: 400, wall: true },
  { x: FIELD.R, y: -80, w: 80, h: 400, wall: true },
  { x: -80, y: FIELD.T - 80, w: 400, h: 80, wall: true },
];

const near = [], one = {};
export const hit = { t: 0, nx: 0, ny: 0, corner: false, what: null };
export const seen = { tested: 0, quiet: false, c0: 0, r0: 0, c1: 0, r1: 0 };    // for the debug overlay: bricks looked at this tick, and where

// Every solid that a circle travelling inside this rectangle might touch.
export function solidsIn(x0, y0, x1, y1) {
  near.length = 0;
  gridQuery(x0 - BALL_R, y0 - BALL_R, x1 + BALL_R, y1 + BALL_R, near);
  if (!seen.quiet) {              // (castPath's look-ahead searches do not count)
    seen.tested += near.length;
    seen.c0 = gridStats.c0; seen.r0 = gridStats.r0; seen.c1 = gridStats.c1; seen.r1 = gridStats.r1;
  }
  for (const w of WALLS) near.push(w);
  near.push(paddle);
  if (boss.alive) near.push(boss);
  return near;
}

// An ember at (x, y) wants to move by (dx, dy). The first thing in the way, or null.
// The answer is the shared "hit" object: t (0 to 1 along the move), the normal, and what it was.
export function firstHit(x, y, dx, dy) {
  solidsIn(min(x, x + dx), min(y, y + dy), max(x, x + dx), max(y, y + dy));
  let found = false;
  hit.t = 2;
  for (const s of near) {
    if (!sweepBox(x, y, dx, dy, BALL_R, s, one) || one.t >= hit.t) continue;
    hit.t = one.t;
    hit.nx = one.nx;
    hit.ny = one.ny;
    hit.corner = one.corner;
    hit.what = s;
    found = true;
  }
  return found ? hit : null;
}

// Where would an ember go from here? Follows the path through a few bounces and
// returns the corner points as a flat list [x0, y0, x1, y1, ...]. Only the debug
// overlay and the physics lab use it: the game itself never looks ahead.
export function castPath(x, y, vx, vy, bounces, out) {
  out.length = 0;
  out.push(x, y);
  seen.quiet = true;
  for (let i = 0; i <= bounces; i++) {
    const len = sqrt(vx * vx + vy * vy) || 1;
    const dx = vx / len * 320, dy = vy / len * 320;       // a move long enough to cross the screen
    const h = firstHit(x, y, dx, dy);
    if (!h) { out.push(x + dx, y + dy); break; }
    x += dx * h.t + h.nx * 0.01;
    y += dy * h.t + h.ny * 0.01;
    out.push(x, y);
    const into = vx * h.nx + vy * h.ny;
    vx -= 2 * into * h.nx;
    vy -= 2 * into * h.ny;
  }
  seen.quiet = false;
  return out;
}
`;

export const STEER = String.raw`
// steer.js: the rules that make the bounce a GAME and not just physics.
//
// A perfect mirror bounce off the pan would be correct and useless: the
// player could never choose where the ember goes. So the pan cheats, in
// three ways that every brick-breaker shares:
//
//   1. WHERE it lands sets the angle: the middle sends it straight up,
//      the ends send it out to the side.
//   2. A MOVING pan adds spin: slide under the ember and it leans the
//      way you were going.
//   3. The speed is put back to exactly what it should be after every
//      bounce, and an ember flying too flat is tipped up a little.

import { game } from './state.js';
import { paddle, squashPan } from './paddle.js';
import { has } from './powerups.js';
import { roll } from './rng.js';
import { BALL_R } from './collide.js';

export const MAX_ANGLE = 1.05;   // radians from straight up at the very end of the pan (60 degrees)
export const SPIN = 0.07;        // radians added per pixel-a-frame the pan is moving
const STEEPEST = 1.25;           // angle plus spin never goes past this (72 degrees)
const MIN_RISE = 0.26;           // an ember always has at least this share of its speed up-or-down (15 degrees)
const SPEED_UP = 0.02;           // added to the speed at each touch of the pan...
const STALE = 24;                // bounces without breaking anything before the ember gets a nudge

// Point an ember away from the pan. "off" is where it sits on the pan: -1 the left end, 0 the middle, 1 the right end.
export function aim(b, off) {
  const angle = clamp(off * MAX_ANGLE + paddle.vx * SPIN, -STEEPEST, STEEPEST);
  b.vx = sin(angle) * b.speed;    // angle 0 is straight up, so sin gives across...
  b.vy = -cos(angle) * b.speed;   // ...and cos gives up (minus, because y grows downward)
}

// An ember has landed on the pan.
export function steer(b) {
  const off = clamp((b.x - paddle.cx) / (paddle.w / 2), -1, 1);
  b.speed = min(b.speed + SPEED_UP, b.cap);
  aim(b, off);
  b.stale = 0;
  game.combo = 0;                 // the combo is banked: touching the pan ends it
  squashPan(b.speed);
  sfx('pan', 6);
  if (has('sticky')) {            // sap: hold on to it until the player lets go
    b.stuck = clamp(b.x - paddle.cx, -paddle.w / 2 + 2, paddle.w / 2 - 2);
    b.held = 0;
  }
}

// Call after any bounce: keep the speed exact and the path interesting.
export function lively(b) {
  // 1. never stuck. Many bounces with nothing broken means it is caught in a loop
  //    (between two stones, say). Turn it a little and let it try again.
  if (b.stale > STALE) {
    const turn = (0.15 + roll() * 0.3) * (roll() < 0.5 ? -1 : 1);
    const c = cos(turn), s = sin(turn);
    const vx = b.vx * c - b.vy * s;
    b.vy = b.vx * s + b.vy * c;
    b.vx = vx;
    b.stale = 0;
  }

  // 2. constant speed. Reflecting keeps the length in theory; in practice spin, corners
  //    and rounding nibble at it, so measure it and scale it back ("normalise").
  let len = sqrt(b.vx * b.vx + b.vy * b.vy);
  if (len < 0.0001) { b.vx = 0; b.vy = -1; len = 1; }
  b.vx = b.vx / len * b.speed;
  b.vy = b.vy / len * b.speed;

  // 3. never too flat. An ember going nearly sideways takes an age to come down.
  //    (Last, so nothing above can undo it.)
  const rise = b.speed * MIN_RISE;
  if (abs(b.vy) < rise) {
    b.vy = b.vy < 0 ? -rise : rise;
    b.vx = sgn(b.vx) * sqrt(b.speed * b.speed - rise * rise);
  }
}
`;

export const BALLS = String.raw`
// balls.js: the embers.
//
// An ember is a position (x, y) and a velocity (vx, vy): where it is,
// and how far it moves each tick. One tick of an ember is:
//
//   1. rescue: if something moved ON TO it, push it out (closest point)
//   2. ask what it hits first on the way (the swept test)
//   3. move to that touch, bounce, and go round again with what is left
//      of the tick, because a fast ember can bounce twice in one tick

import { FIELD, C, PAL } from './state.js';
import { reflect, circleBox } from './physics.js';
import { between } from './clock.js';
import { BALL_R, firstHit, solidsIn, seen } from './collide.js';
import { steer, aim, lively } from './steer.js';
import { paddle } from './paddle.js';
import { damage } from './bricks.js';
import { hurtBoss } from './boss.js';
import { has } from './powerups.js';
import { mark } from './debug.js';

export const balls = [];
const MAX_BALLS = 12;
const TRAIL = 7;          // how many past places an ember remembers for its tail
const SKIN = 0.01;        // stop this far short of a surface, so rounding never leaves it inside
const HOLD = 150;         // ticks before sap lets go by itself
const out = {};

export function addBall(x, y, vx, vy, speed) {
  if (balls.length >= MAX_BALLS) return null;
  const b = { x, y, px: x, py: y, vx, vy, speed, cap: speed + 0.9, stuck: null, serve: false, held: 0, stale: 0, dead: false, trail: [] };
  balls.push(b);
  return b;
}

// One ember, sitting on the pan a little right of the middle (so the first launch is not straight up).
export function serveBall(speed) {
  balls.length = 0;
  const b = addBall(paddle.cx + 4, paddle.y - BALL_R, 0, -speed, speed);
  b.stuck = 4;
  b.serve = true;
}

export function launch(b) {
  aim(b, b.stuck / (paddle.w / 2));
  b.stuck = null;
  b.serve = false;
  sfx('launch', 7);
}

export function launchAll() {
  let any = false;
  for (const b of balls) if (b.stuck !== null) { launch(b); any = true; }
  return any;
}

// Multi-ball: every ember in flight becomes three, fanned out.
export function splitBalls() {
  const n = balls.length;
  for (let i = 0; i < n; i++) {
    const b = balls[i];
    if (b.stuck !== null) continue;
    for (const turn of [-0.5, 0.5]) {
      const c = cos(turn), s = sin(turn);
      const twin = addBall(b.x, b.y, b.vx * c - b.vy * s, b.vx * s + b.vy * c, b.speed);
      if (twin) lively(twin);
    }
  }
}

export function tickBalls() {
  seen.tested = 0;
  for (const b of balls) stepBall(b);
  for (let i = balls.length - 1; i >= 0; i--) if (balls[i].dead) balls.splice(i, 1);
}

function stepBall(b) {
  b.px = b.x;
  b.py = b.y;
  if (b.stuck !== null) {                      // riding on the pan
    b.x = paddle.cx + b.stuck;
    b.y = paddle.y - BALL_R - SKIN;
    if (!b.serve && ++b.held > HOLD) launch(b);
    return;
  }
  rescue(b);
  let left = 1;                                // the share of this tick's move still to make
  for (let i = 0; i < 6 && left > 0.001 && b.stuck === null; i++) {
    const dx = b.vx * left, dy = b.vy * left;
    const h = firstHit(b.x, b.y, dx, dy);
    if (!h) { b.x += dx; b.y += dy; break; }
    const len = sqrt(dx * dx + dy * dy);
    const t = max(0, h.t - SKIN / len);        // go up to the touch, less a hair
    b.x += dx * t;
    b.y += dy * t;
    left *= 1 - h.t;
    mark(b.x - h.nx * BALL_R, b.y - h.ny * BALL_R, h.nx, h.ny, h.corner);
    respond(b, h.what, h.nx, h.ny);
  }
  b.trail.push(b.x, b.y);
  if (b.trail.length > TRAIL * 2) b.trail.splice(0, 2);
  if (b.y - BALL_R > FIELD.B) b.dead = true;   // off the bottom: gone
}

// It touched "what", whose surface faces (nx, ny). What now?
function respond(b, what, nx, ny) {
  if (what.isPaddle && b.vy > 0 && b.y < paddle.y + paddle.h / 2) { steer(b); return; }   // on top: the pan decides
  if (what.brick) {
    const broke = damage(what, has('pierce') ? 3 : 1, b);
    if (broke && has('pierce')) return;        // white heat: straight through what it breaks
  } else if (what.isBoss) hurtBoss();
  else if (what.wall) sfx('wall', 6);
  reflect(b, nx, ny);
  b.stale++;
  lively(b);
}

// Something moved on to the ember: a floe, a vine growing back, a boss, or the pan under
// a fast mouse. The swept test cannot see that (the ember did not move into it), so
// look for overlaps with the closest-point test and push straight out.
function rescue(b) {
  for (const s of solidsIn(b.x, b.y, b.x, b.y)) {
    if (!circleBox(b.x, b.y, BALL_R, s, out)) continue;
    b.x += out.nx * (out.depth + SKIN);
    b.y += out.ny * (out.depth + SKIN);
    mark(out.px, out.py, out.nx, out.ny, out.corner);
    if (s.isPaddle && b.vy > 0 && b.y < paddle.y + paddle.h / 2) { steer(b); continue; }
    if (s.isBoss) hurtBoss();
    if (b.vx * out.nx + b.vy * out.ny < 0) {   // only bounce if it was heading in, never if already leaving
      reflect(b, out.nx, out.ny);
      lively(b);
    }
  }
}

export function drawBalls() {
  for (const b of balls) {
    // the tail: older places are smaller and darker
    const n = b.trail.length / 2;
    for (let i = 0; i < n - 1; i++) {
      const age = n - 1 - i;                   // 1 = the newest but one
      circfill(b.trail[i * 2], b.trail[i * 2 + 1], age < 3 ? 2 : 1, C.EMBER[min(4, 1 + (age >> 1))]);
    }
    // the world is a little ahead of the picture: draw between the last two ticks (see clock.js)
    const x = b.stuck !== null ? paddle.cx + b.stuck : between(b.px, b.x);
    const y = b.stuck !== null ? paddle.y - BALL_R : between(b.py, b.y);
    spr(anim('ember'), x - 4, y - 4, has('pierce') && frame() % 4 < 2 ? { pal: PAL.FLASH } : undefined);
  }
}
`;

export const PADDLE = String.raw`
// paddle.js: the warming pan, and the sparks it can fire.
//
// Two ways to move it, and they are different on purpose:
//
//   the mouse   the pan IS the pointer. No smoothing, no top speed:
//               anything in between would feel like stirring treacle.
//   buttons     a button is only "on" or "off", so the pan needs a
//               run-up: it speeds up while held (fine control from a
//               tap, full speed after a sixth of a second) and brakes
//               hard when let go.
//
// The pan is a box (x, y, w, h) like everything else an ember can hit;
// "cx" is its middle, which is what the player actually moves.

import { FIELD, T, PAL, C } from './state.js';
import { pad } from './input.js';
import { has } from './powerups.js';
import { gridQuery } from './grid.js';
import { damage } from './bricks.js';
import { icicles } from './boss.js';

const NORMAL = 32, WIDE = 48, NARROW = 20;   // widths in pixels
const ACCEL = 0.55;       // speed gained per frame while a button is held
const TOP = 4.2;          // top speed with buttons, pixels a frame
const BRAKE = 0.6;        // share of the speed kept each frame after letting go
const BOLT_SPEED = 4;     // slower than a brick is tall (8), so a bolt can never skip one
const RELOAD = 16;

export const paddle = { isPaddle: true, x: 104, y: 146, w: NORMAL, h: 6, cx: 120, vx: 0, run: 0, squash: 1, chill: 0, cool: 0 };
export const bolts = [];
const near = [];

export function resetPaddle() {
  paddle.w = NORMAL;
  paddle.chill = 0;
  paddle.cool = 0;
  paddle.squash = 1;
  bolts.length = 0;
}

// Every FRAME (not every tick): the player's hands are never in slow motion.
export function updatePaddle() {
  const want = paddle.chill > 0 ? NARROW : has('wide') ? WIDE : NORMAL;
  paddle.w = abs(want - paddle.w) < 0.5 ? want : lerp(paddle.w, want, 0.2);    // widths glide, they do not pop

  const before = paddle.cx;
  if (pad.mouse) {
    paddle.cx = pad.mx;
    paddle.run = 0;
  } else {
    if (pad.dir !== 0) {
      if (paddle.run * pad.dir < 0) paddle.run = 0;       // turning round: drop the old speed at once
      paddle.run = clamp(paddle.run + pad.dir * ACCEL, -TOP, TOP);
    } else {
      paddle.run *= BRAKE;
    }
    paddle.cx += paddle.run;
  }
  const half = paddle.w / 2;
  if (paddle.cx < FIELD.L + half) { paddle.cx = FIELD.L + half; paddle.run = 0; }
  if (paddle.cx > FIELD.R - half) { paddle.cx = FIELD.R - half; paddle.run = 0; }
  // How fast it REALLY moved, smoothed over a few frames and capped: this is the spin (see steer.js).
  paddle.vx = clamp(lerp(paddle.vx, paddle.cx - before, 0.5), -6, 6);
  paddle.x = paddle.cx - half;
}

// An ember landed: the pan dips, then springs back. Harder for a faster ember.
export function squashPan(speed) {
  paddle.squash = max(0.35, 1 - speed * 0.2);
  tween(paddle, { squash: 1 }, 14, 'back');
}

// Every TICK: the things about the pan that belong to the world's time.
export function tickPaddle() {
  if (paddle.chill > 0) paddle.chill--;
  if (paddle.cool > 0) paddle.cool--;
  if (has('laser') && pad.fire && paddle.cool === 0) {
    paddle.cool = RELOAD;
    bolts.push({ x: paddle.x + 3, y: paddle.y - 4 }, { x: paddle.x + paddle.w - 3, y: paddle.y - 4 });
    sfx('bolt', 7);
  }
  for (let i = bolts.length - 1; i >= 0; i--) {
    const s = bolts[i];
    s.y -= BOLT_SPEED;
    let gone = s.y < FIELD.T;
    near.length = 0;
    gridQuery(s.x - 1, s.y, s.x + 1, s.y + 5, near);
    for (const b of near) {
      if (gone || s.x < b.x || s.x > b.x + b.w) continue;
      damage(b, 1, null);
      gone = true;
    }
    for (let k = icicles.length - 1; k >= 0 && !gone; k--) {
      const ic = icicles[k];
      if (abs(ic.x - s.x) < 4 && abs(ic.y - s.y) < 6) {
        burst(ic.x, ic.y, [C.WHITE, 36, 37], 6);
        icicles.splice(k, 1);
        gone = true;
      }
    }
    if (gone) bolts.splice(i, 1);
  }
}

export function drawPaddle() {
  const x0 = round(paddle.x), w = round(paddle.w);
  const s = paddle.squash;
  const y = paddle.y + (1 - s) * 5;                       // squashed: lower and flatter
  const o = { scaleY: s };
  if (paddle.chill > 0) o.pal = PAL.ICE;                  // frozen: the same picture in the ice colours
  for (let x = x0 + 8; x < x0 + w - 8; x += 8) spr(T.PAN_M, min(x, x0 + w - 16), y, o);
  spr(T.PAN_L, x0, y, o);
  spr(T.PAN_R, x0 + w - 8, y, o);
  if (has('sticky')) rectfill(x0 + 3, y, w - 6, 1, 58);   // a line of sap
  if (has('laser')) {
    rectfill(x0 + 2, y - 2, 2, 2, C.EMBER[1]);
    rectfill(x0 + w - 4, y - 2, 2, 2, C.EMBER[1]);
  }
  for (const b of bolts) spr(T.BOLT, b.x - 4, b.y);
  hitbox(paddle.x, paddle.y, paddle.w, paddle.h, 7);
}
`;

export const POWERUPS_FILE = String.raw`
// powerups.js: capsules.
//
// A capsule is a row of data/powerups.json: an id, a name, a picture,
// how long it lasts, and how often it turns up. Catching one starts a
// timer under its id. The rest of the game never hears "a capsule was
// caught": it just asks has('wide') or has('pierce') at the moment it
// matters. That is why adding the seventh capsule did not touch the
// first six.

import defs from './data/powerups.json';
import { game, MAX_LIVES } from './state.js';
import { clock } from './clock.js';
import { roll, weighted } from './rng.js';
import { paddle } from './paddle.js';
import { balls, splitBalls, launch } from './balls.js';
import { popup } from './fx.js';

const DROP_CHANCE = 0.13;  // the chance an ordinary brick leaves a capsule
const MAX_DROPS = 3;       // never more than this falling at once
const FALL = 0.7;          // pixels a tick
const SLOW = 0.5;          // "still air": the world runs at half speed

export const powerupDefs = defs;
export const drops = [];
export const timers = {};  // id -> ticks left

export function has(id) {
  return timers[id] > 0;
}

export function clearPowerups() {
  drops.length = 0;
  for (const id in timers) timers[id] = 0;
  clock.scale = 1;
}

export function maybeDrop(b, always) {
  if (game.lab) return;
  if (!always && (drops.length >= MAX_DROPS || roll() > DROP_CHANCE)) return;
  let def = weighted(defs);
  if (def.id === 'life' && game.lives >= MAX_LIVES) def = defs[0];
  drops.push({ def, x: b.x, y: b.y, w: 16, h: 8 });
}

// Capsules that do something once, the moment they are caught.
const NOW = {
  multi() { splitBalls(); },
  life() { game.lives = min(MAX_LIVES, game.lives + 1); sfx('life', 7); },
};

// Tidying up when a timer runs out.
const AFTER = {
  sticky() { for (const b of balls) if (b.stuck !== null && !b.serve) launch(b); },
};

function collect(def) {
  sfx('capsule', 7);
  popup(paddle.cx, paddle.y - 10, def.name, def.colour);
  burst(paddle.cx, paddle.y, [2, def.colour], 10, { angle: -PI / 2, spread: 2, speed: 1.4 });
  game.score += 25;
  if (def.secs > 0) timers[def.id] = def.secs * 60;
  if (NOW[def.id]) NOW[def.id]();
}

export function tickPowerups() {
  for (const id in timers) {
    if (timers[id] > 0 && --timers[id] === 0 && AFTER[id]) AFTER[id]();
  }
  clock.scale = has('slow') ? SLOW : 1;
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.y += FALL;
    if (overlap(d, paddle)) { collect(d.def); drops.splice(i, 1); }
    else if (d.y > H) drops.splice(i, 1);
  }
}

export function drawDrops() {
  for (const d of drops) spr(d.def.tile, d.x, d.y + sin(d.y / 6), { w: 2 });
}
`;

export const BOSS_FILE = String.raw`
// boss.js: the two things that fight back.
//
// A boss is a STATE MACHINE: it is always in exactly one state, and
// each state says what it does and what comes next.
//
//   enter  ->  glide  ->  tell  ->  (does its move)  ->  glide ...
//                                              any  ->  dying
//
// "tell" is the warning: it stops, pulls a face and shakes before every
// move, so being hit is never a surprise. Which moves it has, how fast
// it glides and how long it rests are in data/bosses.json; "rage"
// replaces those numbers once half its hearts are gone.

import defs from './data/bosses.json';
import { FIELD, GRID, T, PAL, C, game, multiplier } from './state.js';
import { paddle } from './paddle.js';
import { addBrick } from './bricks.js';
import { cellAt } from './grid.js';
import { balls } from './balls.js';
import { comboNote, popup, bigBoom } from './fx.js';

// The box embers bounce off (x, y, w, h) is a little smaller than the 32x24 picture.
export const boss = { isBoss: true, alive: false, beaten: false, x: 0, y: 0, w: 28, h: 18, def: null, now: null,
  hp: 0, max: 0, state: '', t: 0, dir: 1, flash: 0, safe: 0, age: 0, turn: 0, move: '' };
export const icicles = [];

const HOME_Y = 12;          // tight under the top hedge: no room for an ember to get above it and rattle
const CHILL = 300;        // ticks the pan stays small after an icicle
const WALL_ROW = 6;       // the row where "wall" builds ice

export function clearBoss() {
  boss.alive = false;
  boss.beaten = false;
  icicles.length = 0;
}

export function startBoss(id) {
  clearBoss();
  const def = defs.find((d) => d.id === id);
  if (!def) return;
  Object.assign(boss, { alive: true, def, now: def, hp: def.hp, max: def.hp, state: 'enter', t: 60, dir: 1, flash: 0, safe: 0, age: 0, turn: 0 });
  boss.x = 120 - boss.w / 2;
  boss.y = -30;
}

// An ember touched it.
export function hurtBoss() {
  if (boss.safe > 0 || boss.state === 'dying' || boss.state === 'enter') return;
  boss.hp--;
  boss.safe = 20;                              // one touch, one hit: a short moment of safety after each
  boss.flash = 8;
  game.combo++;
  game.score += 100 * multiplier();
  comboNote();
  sfx('bosshit', 5);
  shake(2, 8);
  burst(boss.x + boss.w / 2, boss.y + boss.h, [C.WHITE, 36, 37], 10, { speed: 1.5 });
  if (boss.hp <= 0) { boss.state = 'dying'; boss.t = 80; icicles.length = 0; return; }
  if (boss.now === boss.def && boss.hp <= boss.max / 2) {
    boss.now = { ...boss.def, ...boss.def.rage };   // rage: the same boss with some numbers swapped
    popup(120, 60, 'IT IS ANGRY NOW', C.RED);
  }
}

const MOVES = {
  // one icicle, thrown towards where the pan is now
  aim() { drop(clamp((paddle.cx - mid()) / 90, -1, 1)); },
  // three at once, fanned out
  fan() { drop(-0.7); drop(0); drop(0.7); },
  // a short wall of thin ice under itself
  wall() {
    const c0 = clamp(flr((mid() - GRID.X) / GRID.CW) - 2, 0, GRID.COLS - 5);
    for (let c = c0; c < c0 + 5; c++) {
      const x = GRID.X + c * GRID.CW, y = GRID.Y + WALL_ROW * GRID.CH;
      // not on top of another brick, and not on top of an ember
      if (cellAt(c, WALL_ROW).length > 0 || balls.some((e) => e.x > x - 5 && e.x < x + 21 && e.y > y - 5 && e.y < y + 13)) continue;
      addBrick('1', c, WALL_ROW).grow = 10;
    }
    sfx('regrow', 6);
  },
};

const mid = () => boss.x + boss.w / 2;
function drop(vx) {
  icicles.push({ x: mid(), y: boss.y + boss.h, vx, vy: 1.25 });
}

export function tickBoss() {
  tickIcicles();
  if (!boss.alive) return;
  const b = boss, d = b.now;
  b.age++;
  if (b.flash > 0) b.flash--;
  if (b.safe > 0) b.safe--;
  b.t--;
  if (b.state === 'enter') {
    b.y = lerp(b.y, HOME_Y, 0.08);
    if (b.t <= 0) { b.state = 'glide'; b.t = d.rest; }
  } else if (b.state === 'glide') {
    b.x += b.dir * d.speed;
    // turn 10 pixels short of the hedge: an ember (6 across) must never be pinched in the gap
    if (b.x < FIELD.L + 10) { b.x = FIELD.L + 10; b.dir = 1; }
    if (b.x + b.w > FIELD.R - 10) { b.x = FIELD.R - 10 - b.w; b.dir = -1; }
    if (b.t <= 0) {
      b.state = 'tell';
      b.t = d.tell;
      b.move = d.moves[b.turn++ % d.moves.length];   // moves come round in order: learnable
      sfx('warn', 7);
    }
  } else if (b.state === 'tell') {
    if (b.t <= 0) { MOVES[b.move](); b.state = 'glide'; b.t = d.rest; }
  } else if (b.state === 'dying') {
    if (b.t % 8 === 0) bigBoom(b.x + rnd(b.w), b.y + rnd(b.h));
    if (b.t <= 0) { b.alive = false; b.beaten = true; }
  }
}

function tickIcicles() {
  for (let i = icicles.length - 1; i >= 0; i--) {
    const ic = icicles[i];
    ic.x += ic.vx;
    ic.y += ic.vy;
    if (ic.x < FIELD.L + 3 || ic.x > FIELD.R - 3) ic.vx = -ic.vx;
    if (ic.y > paddle.y - 2 && ic.y < paddle.y + 8 && ic.x > paddle.x - 2 && ic.x < paddle.x + paddle.w + 2) {
      paddle.chill = CHILL;                    // fights back, but fairly: a smaller pan, never a lost ember
      sfx('chill', 5);
      shake(2, 8);
      burst(ic.x, paddle.y, [C.WHITE, 36, 37], 10, { angle: -PI / 2, spread: 2 });
      popup(paddle.cx, paddle.y - 10, 'FROZEN', C.SKY);
      icicles.splice(i, 1);
    } else if (ic.y > H + 8) icicles.splice(i, 1);
  }
}

export function drawBoss() {
  for (const ic of icicles) spr(T.ICICLE, ic.x - 4, ic.y - 4);
  if (!boss.alive) return;
  const b = boss, telling = b.state === 'tell';
  // the picture is 32x24; the box is 28x18 inside it
  // it bobs, but only in the picture: the box stays put, so the bounce stays honest
  const x = b.x - 2 + (telling || b.state === 'dying' ? sin(b.age * 2) * 1.5 : 0), y = b.y - 1 + sin(b.age * 0.05) * 1.5;
  const o = { w: 4, h: 3 };
  if (b.flash > 0 || (b.state === 'dying' && b.t % 6 < 3)) o.pal = PAL.FLASH;
  spr(b.def.tile + (telling ? 4 : 0), x, y, o);
  hitbox(b.x, b.y, b.w, b.h, 4);
}
`;

export const WORLD = String.raw`
// world.js: the bed and everything on it, run as one.
//
// Two screens need a working bed: the game itself (scenes/play.js) and
// the physics lab (lab/live.js). Both call startLevel() once, tick()
// from the fixed-step clock, and drawWorld(). The rules about lives and
// winning are NOT in here: they belong to the scene.

import { PAL, C, game } from './state.js';
import { seed } from './rng.js';
import { resetClock } from './clock.js';
import { loadBricks, tickBricks, drawBricks } from './bricks.js';
import { clearFuses, tickFuses } from './explode.js';
import { serveBall, tickBalls, drawBalls } from './balls.js';
import { resetPaddle, tickPaddle, drawPaddle } from './paddle.js';
import { clearPowerups, tickPowerups, drawDrops } from './powerups.js';
import { startBoss, clearBoss, tickBoss, drawBoss } from './boss.js';
import { clearFx, tickFx, drawFx } from './fx.js';
import { debug, drawDebug } from './debug.js';

export function startLevel(level, speed, tries) {
  seed(1000 + game.level * 97 + (tries || 0) * 13);   // the same bed, the same try: the same capsules
  resetClock();
  loadBricks(level.rows);
  clearFuses();
  clearPowerups();
  clearFx();
  resetPaddle();
  if (level.boss) startBoss(level.boss);
  else clearBoss();
  serveBall(speed);
  copypal(PAL.ZONE + level.zone, PAL.GARDEN);         // each zone repaints the garden's colours
}

// One tick of the world. The ORDER matters: bricks move, then embers move against
// them, then the things that react to where embers ended up.
export function tick() {
  tickBricks();
  tickFuses();
  tickPaddle();
  tickBalls();
  tickPowerups();
  tickBoss();
  tickFx();
}

export function drawWorld() {
  cls(C.NIGHT);
  layer(0);
  drawBricks();
  drawBoss();
  drawDrops();
  drawBalls();
  drawPaddle();
  particles();
  drawFx();
  if (debug.on) drawDebug();
}
`;
