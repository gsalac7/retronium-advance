// =====================================================================
//  hollowlight-code-core.js: the game code of "Hollowlight", part 1
// ---------------------------------------------------------------------
//  The files every other file leans on: main, state, rng, input, walls
//  and fx. Each constant below is one file of the finished project, kept
//  as text (String.raw keeps every character as typed). Inside the text
//  there are no backticks and no dollar-braces, so it can sit in a
//  JavaScript template string exactly as the player sees it.
// =====================================================================

export const MAIN = String.raw`
// main.js: Hollowlight starts here.
//
// A small lamplighter climbs DOWN a sunken clocktower, one room at a
// time, firing sparks at the things that moved in. Items stack and
// combine; four floors, four bosses.
//
// The game is many small files. Follow the imports to find your way:
//
//   state.js          the shared objects: this run, the hero, the floor, tile numbers
//   rng.js            seeded random numbers, so a run can be replayed
//   input.js          keyboard, gamepad and mouse folded into one "pad"
//   walls.js          bumping into walls and pits
//   fx.js             game feel: hit-stop, rings, banners, flashes, sounds
//   items.js          picks items up and adds their numbers together
//   effects.js        what the words in data/items.json DO
//   synergies.js      the named two-item combinations
//   shots.js          the hero's sparks
//   trails.js         hot drips on the floor and the circling motes
//   bombs.js          sparkpots and every other explosion
//   eshots.js         enemy shots and the red warning shapes
//   player.js         the lamplighter: walking, rolling, firing, getting hurt
//   pickups.js        coins, hearts, items on pedestals, the stairs
//   floor.js          makes a floor: which rooms, joined how
//   rooms.js          builds one room from tiles and runs it
//   mood.js           repaints the room's colours for each floor
//   hud.js            hearts, coins, the minimap, the boss bar
//   enemies/          base.js, damage.js, draw.js (what all creatures share) + one file per kind
//   bosses/           common.js + one file per boss
//   ui/pause.js       the pause screen: items, stats, synergies
//   scenes/           title, howto, play, dead, win
//   data/*.json       items, synergies, creatures, bosses, floors, room shapes

import { scenes, loadMeta } from './state.js';
import './scenes/title.js';
import './scenes/howto.js';
import './scenes/play.js';
import './scenes/dead.js';
import './scenes/win.js';

function init() {
  font('small');
  collidelayers(1);      // only layer 1 (walls, pillars, pits, doors) blocks anything
  loadMeta();
  scene(scenes.title);
}
`;

export const STATE = String.raw`
// state.js: the objects every other file needs to agree on.
//
// A file that imports a plain "export let hp" gets a COPY that goes
// stale, so everything shared lives inside objects: every file that
// imports "run" sees the same, live run.

// Where each picture sits on the tile sheet (see the ART tab).
export const T = {
  FLOOR: 1, CRACK: 5, WALL: 6, FACE: 7, PIT_RIM: 8, PIT: 9, DOOR: 10, WAY: 11, BOSS_DOOR: 12, BOSS_WAY: 13,
  HEART: 14, HEART_EMPTY: 15, COIN: 16, POT_ICON: 17, CROSS: 18, LID: 19,
  PILLAR: 32, PEDESTAL: 34, STAIRS: 36, POT: 38, BELL: 40, OWL: 42,
  HERO: 96, ROLL: 108, BOB: 176, ICON: 224, UNKNOWN: 257,
};

// What each palette is for.
export const PAL = { UI: 0, ROOM: 1, HERO: 2, SOOT: 3, BRASS: 4, WAX: 5, GHOST: 6, SPARK: 7, EBUL: 8, WHITE: 9, TELL: 10, ICE: 13 };

// Colour numbers are palette x 16 + slot. These are the ones used by name.
export const C = {
  INK: 1, CREAM: 2, GREY: 3, RED: 4, ORANGE: 5, YELLOW: 6, GREEN: 7, TEAL: 8, SKY: 9, BLUE: 10, PURPLE: 11, PINK: 12, BROWN: 13, TAN: 14, DARK: 15,
  SHADOW: 26,      // the room palette's darkest slot: shadows match every floor's mood
  SPARK: 112,      // palette 7: add a slot (2 white, 3-6 fire, 8-9 ice, 10-11 lightning)
  EB: 128,         // palette 8: enemy pinks (3-5) and warning reds (7-9)
};

// The inside of a room, in pixels: the walls are 16 thick all round.
export const ROOM = { L: 16, T: 16, R: 224, B: 144, CX: 120, CY: 80 };

export const run = {};      // this run: hearts, coins, items held... (see newRun)
export const stats = {};    // the hero's numbers after every item is added up (see items.js)
export const hero = {};     // where the lamplighter is and what they are doing (see player.js)
export const world = { rooms: [], grid: {}, cur: null, def: null, locked: false, trans: null, paused: false, bigMap: false, offered: [] };
export const meta = { best: 0, runs: 0, wins: 0, found: [], lastSeed: 0 };   // kept between visits
export const scenes = {};   // the scenes put themselves in here (so they need not import each other)

export function newRun(seed) {
  Object.assign(run, {
    seed, floor: 0, hp: 5, maxHp: 5, coins: 0, bombs: 2,
    items: [], active: null, charge: 0,
    kills: 0, cleared: 0, frames: 0, hurts: 0,
    shield: 0, rush: 0, slowT: 0, volley: 0,
    dead: false, deadT: 0, won: false, wonT: 0,
  });
}

// ---- save data: one small object under one key ----

export function loadMeta() {
  const saved = load('hollowlight', null);
  if (saved) Object.assign(meta, saved);
  if (!Array.isArray(meta.found)) meta.found = [];
}

export function saveMeta() {
  save('hollowlight', meta);
}
`;

export const RNG = String.raw`
// rng.js: random numbers you can ask for again.
//
// rnd() is different every time, which is right for sparkles but wrong
// for a dungeon you want to replay. A SEEDED generator is a little sum
// that turns one number into the next: start it from the same seed and
// it gives the same numbers in the same order, so the same seed builds
// the same floors, the same fights and the same items.
//
// (The sum below is called mulberry32. The odd-looking steps just stir
// the bits thoroughly.)

export function makeRng(seed) {
  let s = seed >>> 0;
  const r = {
    // a number from 0 up to (not including) 1
    next() {
      s = (s + 0x6D2B79F5) >>> 0;
      let x = s;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    },
    int(n) { return flr(r.next() * n); },             // a whole number 0 to n - 1
    chance(p) { return r.next() < p; },
    pick(list) { return list[r.int(list.length)]; },
    shuffle(list) {                                    // in place; gives the list back
      for (let i = list.length - 1; i > 0; i--) {
        const j = r.int(i + 1), keep = list[i];
        list[i] = list[j];
        list[j] = keep;
      }
      return list;
    },
  };
  return r;
}

// Stir two numbers into one new seed. Each floor and each room gets its own seed this
// way, so what is IN a room does not depend on the order you visit rooms.
export function mix(a, b) {
  let x = (a ^ Math.imul(b + 0x9E3779B9, 0x85EBCA6B)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45D9F3B) >>> 0;
  return (x ^ (x >>> 13)) >>> 0;
}

// "roll" is for dice thrown during a fight (drops, crits, how long a creature waits).
export const rng = { roll: makeRng(1) };

export function seedRun(seed) {
  rng.roll = makeRng(mix(seed, 777));
}
`;

export const INPUT = String.raw`
// input.js: three ways to play, one "pad" for the rest of the game.
//
//                  keyboard / gamepad               mouse
//   move           D-pad (arrow keys)               (still the arrow keys)
//   fire           hold {A}: aims by itself         hold left button: aims at the pointer
//   dodge roll     {B}                              right button
//   active item    {L}
//   sparkpot       {R}
//   pause, map     {START}, {SELECT}
//
// Whoever was used last decides how sparks are aimed: move the mouse and
// they go to the pointer (and a crosshair appears); press A and they go
// back to finding the nearest creature by themselves.

import { T } from './state.js';

export const pad = {
  x: 0, y: 0,          // the D-pad as -1, 0 or 1 each way
  fire: false,
  mouse: false,        // is the mouse doing the aiming right now?
  mx: 0, my: 0,        // where the pointer is
  dodge: 0,            // counts down from 8: a roll pressed a moment early still happens
  use: false, bomb: false, pause: false, map: false,
};

let lastX = -1, lastY = -1;

function aimWithMouse(on) {
  if (pad.mouse === on) return;
  pad.mouse = on;
  // cursor(tile) draws a tile as the pointer; cursor() gives the arrow back
  if (on) cursor(T.CROSS, { hotX: 3, hotY: 3 });
  else cursor();
}

export function readInput() {
  pad.x = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0);
  pad.y = (btn('down') ? 1 : 0) - (btn('up') ? 1 : 0);

  const m = mouse();
  if (m.inside && (m.x !== lastX || m.y !== lastY || mbtn('left') || mbtn('right'))) aimWithMouse(true);
  if (btnp('a')) aimWithMouse(false);
  lastX = m.x;
  lastY = m.y;
  pad.mx = m.x;
  pad.my = m.y;

  pad.fire = btn('a') || (pad.mouse && mbtn('left'));
  // "Input buffering": remember a roll press for 8 frames. Without it, a press that
  // lands during hit-stop or one frame before the last roll ends would be thrown away,
  // and the game would feel like it ignores you.
  if (btnp('b') || mbtnp('right')) pad.dodge = 8;
  else if (pad.dodge > 0) pad.dodge--;
  pad.use = btnp('l');
  pad.bomb = btnp('r');
  pad.pause = btnp('start');
  pad.map = btnp('select');
}
`;

export const WALLS = String.raw`
// walls.js: bumping into things.
//
// The room is drawn on map layer 1, and two tile flags say what blocks:
//
//   flag 0  a wall: pillars, the room's edge, shut doors. Stops everything.
//           This is what the built-in solid() looks for.
//   flag 1  a pit. Stops FEET only: sparks and flying creatures cross it.
//           flagat(x, y, 1) looks for it.
//
// The built-in move() only knows about flag 0, so this file has its own
// small version that can treat pits as walls or not.

// Is this pixel blocked? "fly" is true for things that cross pits.
export function wallAt(x, y, fly) {
  return solid(x, y) || (!fly && flagat(x, y, 1));
}

// Would a square of half-width h centred on (x, y) touch something? Testing the four
// corners is enough because nothing here is wider than the 16-pixel obstacles.
export function boxHits(x, y, h, fly) {
  return wallAt(x - h, y - h, fly) || wallAt(x + h, y - h, fly) || wallAt(x - h, y + h, fly) || wallAt(x + h, y + h, fly);
}

// Move o by (dx, dy) in small steps, sideways first and then up or down, so things slide
// along walls instead of sticking to them. Gives back 0 if nothing was hit, or 1 (bumped
// sideways), 2 (bumped up or down), 3 (both).
export function slide(o, dx, dy, h, fly) {
  const n = max(1, ceil(max(abs(dx), abs(dy)) / 2));
  const sx = dx / n, sy = dy / n;
  let hit = 0;
  for (let i = 0; i < n; i++) {
    if (sx !== 0) { if (boxHits(o.x + sx, o.y, h, fly)) hit |= 1; else o.x += sx; }
    if (sy !== 0) { if (boxHits(o.x, o.y + sy, h, fly)) hit |= 2; else o.y += sy; }
  }
  return hit;
}

// The smallest turn from angle b to angle a, between -PI and PI.
export function turn(a, b) {
  let d = (a - b) % (PI * 2);
  if (d > PI) d -= PI * 2;
  if (d < -PI) d += PI * 2;
  return d;
}
`;

export const FX = String.raw`
// fx.js: game feel. None of this changes the rules; all of it changes
// how the rules FEEL. Each trick is small:
//
//   hitstop(n)    freeze the whole fight for n frames: the hit "lands"
//   ring()        a circle that grows and fades: a pop
//   puff()        a white, growing ghost of a sprite: the body bursting
//   bolt()        a jagged line that lasts a few frames: lightning
//   floatText()   a word that drifts upward
//   flash()       the whole screen blinks toward a colour
//   banner()      a title that slides in at the top
//   snd()         a sound effect, at most once per frame per sound
//
// burst(), shake() and tween() are built into the console; these add to them.

import { C, PAL } from './state.js';

export const fx = {
  freeze: 0,           // frames of hit-stop left (scenes/play.js skips the fight while it is above 0)
  combo: 0, comboT: 0, // kills in quick succession: each one plays a higher note
  flashA: 0, flashC: [31, 31, 31],
  dark: 0,             // 0 to 1: the fade between rooms
  bannerY: -30,
};

const rings = [], bolts = [], floats = [], puffs = [], banners = [];
const played = {};

export function resetFx() {
  rings.length = bolts.length = floats.length = puffs.length = banners.length = 0;
  fx.freeze = fx.combo = fx.comboT = fx.flashA = fx.dark = 0;
  fx.bannerY = -30;
  fade(0);
}

export function hitstop(n) { fx.freeze = max(fx.freeze, n); }

export function ring(x, y, r0, r1, frames, c) {
  if (rings.length < 40) rings.push({ x, y, r0, r1, n: frames, t: 0, c });
}

export function puff(tile, x, y, w, scale) {
  if (puffs.length < 20) puffs.push({ tile, x, y, w, scale, t: 0 });
}

export function bolt(x0, y0, x1, y1, c) {
  if (bolts.length < 20) bolts.push({ x0, y0, x1, y1, c, t: 6 });
}

export function floatText(text, x, y, c) {
  if (floats.length >= 16) floats.shift();
  const f = { text, x, y, c, rise: 0, t: 40 };
  floats.push(f);
  tween(f, { rise: -12 }, 40);          // the console does the sliding
}

export function flash(amount, r, g, b) {
  fx.flashA = max(fx.flashA, amount);
  fx.flashC = [r, g, b];
}

// Banners wait in a queue, so picking up an item that completes a synergy shows
// the item first and the synergy after it.
export function banner(title, sub, c) {
  banners.push({ title, sub: sub || '', c: c || C.YELLOW, t: 0 });
}

// Play a sound effect on a channel, but never the same one twice in a frame:
// twelve sparks landing together should be one "tick", not a wall of noise.
export function snd(name, ch) {
  if (played[name] === frame()) return;
  played[name] = frame();
  sfx(name, ch);
}

export function updateFx() {
  for (let i = rings.length - 1; i >= 0; i--) if (++rings[i].t >= rings[i].n) rings.splice(i, 1);
  for (let i = puffs.length - 1; i >= 0; i--) if (++puffs[i].t >= 7) puffs.splice(i, 1);
  for (let i = bolts.length - 1; i >= 0; i--) if (--bolts[i].t <= 0) bolts.splice(i, 1);
  for (let i = floats.length - 1; i >= 0; i--) if (--floats[i].t <= 0) floats.splice(i, 1);
  if (fx.comboT > 0 && --fx.comboT === 0) fx.combo = 0;
  fx.flashA *= 0.72;

  const b = banners[0];
  if (b) {
    if (b.t === 0) { fx.bannerY = -30; tween(fx, { bannerY: 22 }, 18, 'back'); }
    b.t++;
    if (!b.out && b.t >= (banners.length > 1 ? 60 : 110)) {     // leave sooner when more are waiting
      b.out = b.t;
      tween(fx, { bannerY: -30 }, 14, 'in');
    }
    if (b.out && b.t > b.out + 16) banners.shift();
  }
}

// Drawn in the room, over the creatures.
export function drawFx() {
  for (const r of rings) {
    const k = r.t / r.n;
    circ(r.x, r.y, lerp(r.r0, r.r1, ease(k, 'out')), r.c);
    if (k < 0.5) circ(r.x, r.y, lerp(r.r0, r.r1, ease(k, 'out')) - 1, r.c);
  }
  for (const p of puffs) {
    const s = p.scale * (1 + p.t * 0.09);
    if (p.t % 2 === 0) spr(p.tile, p.x - p.w * 4, p.y - p.w * 4, { w: p.w, h: p.w, pal: PAL.WHITE, scale: s });
  }
  for (const b of bolts) {
    // a jagged line: three kinks pushed sideways by a random amount each frame
    let px = b.x0, py = b.y0;
    for (let i = 1; i <= 4; i++) {
      const k = i / 4;
      const nx = lerp(b.x0, b.x1, k) + (i < 4 ? rnd(8) - 4 : 0), ny = lerp(b.y0, b.y1, k) + (i < 4 ? rnd(8) - 4 : 0);
      line(px, py, nx, ny, b.t > 3 ? C.SPARK + 2 : b.c);
      px = nx;
      py = ny;
    }
  }
  for (const f of floats) print(f.text, f.x - textw(f.text) / 2, f.y + f.rise, f.t > 10 ? f.c : C.GREY, { shadow: C.INK });
}

export function drawBanner() {
  const b = banners[0];
  if (!b) return;
  const sub = b.sub ? wrap(b.sub, 210) : '';
  const lines = sub ? sub.split('\n').length : 0;
  const w = max(textw(b.title, { font: 'big' }), sub ? textw(sub) : 0) + 16;
  panel(120 - w / 2, fx.bannerY - 4, w, 17 + lines * 7 + (lines ? 3 : 0), C.INK, b.c);
  print(b.title, 120 - textw(b.title, { font: 'big' }) / 2, fx.bannerY, b.c, { font: 'big' });
  if (sub) print(sub, 120 - textw(sub) / 2, fx.bannerY + 13, C.CREAM);
}

// One place decides the screen fade, so a flash and a room change never fight over it.
export function applyFade() {
  if (fx.dark > 0.01) fade(fx.dark);
  else if (fx.flashA > 0.03) fade(fx.flashA, fx.flashC[0], fx.flashC[1], fx.flashC[2]);
  else fade(0);
}
`;
