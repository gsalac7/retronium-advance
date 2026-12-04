// =====================================================================
//  orbit-code.js: the game code of "Orbit Garden", part 1
// ---------------------------------------------------------------------
//  Each constant below is one file of the finished project, kept as
//  text. (The three scene files are in orbit-scenes.js.) Inside the
//  text there are no backticks, dollar-braces or backslashes, so it can
//  sit in a JavaScript template string exactly as the player sees it.
// =====================================================================

export const MAIN = `
// main.js: Orbit Garden starts here.
//
// You fly a little watering ship around a planet in bloom. Dust bunnies
// drift in looking for a soft place to nap; each one that lands wilts a
// petal. Splash them, catch the seeds they drop, and keep the garden awake.
//
// The game is split into small files:
//   state.js         numbers shared by every file (score, petals, tile numbers)
//   stars.js         the scrolling sky and its colour tricks
//   ship.js          flying, dashing, charging and splashing
//   planet.js        the big spinning planet, its petals, moon and fireflies
//   things.js        dust bunnies and seeds
//   scenes/title.js  the title screen
//   scenes/play.js   the game itself and its score display
//   scenes/over.js   the "garden fell asleep" screen

import { scenes } from './state.js';
import { twinkle } from './stars.js';
// Importing a scene file runs it, and each one adds itself to "scenes".
import './scenes/title.js';
import './scenes/play.js';
import './scenes/over.js';

function init() {
  font('small');
  scene(scenes.title);
}

// When a game uses scene(), this update() still runs first on every frame,
// whichever scene is showing. So it is the right home for something that
// never stops: the twinkling of the sky.
function update() {
  twinkle();
}
`;

export const STATE = `
// state.js: the things every other file needs to agree on.
//
// A file that imports a plain "export let score" gets a COPY of the number,
// which goes stale. So shared numbers live inside objects (game, cam, hud):
// every file that imports the object sees the same, live values.

// Where each picture sits on the tile sheet (see the ART tab).
export const T = {
  PETAL_ON: 11, PETAL_OFF: 12, ARROW: 13, FLY: 14,
  SHIP: 32, DROP: 34, BUNNY: 36, SEED: 38, PETAL: 40, MOON: 42,
  PLANET: 96, FACE: 104, FACE_SHUT: 108, FACE_OUCH: 112,
};

// What each palette is for.
export const PAL = { UI: 0, FAR: 1, AURORA: 2, PLANET: 3, SHIP: 4, BUNNY: 5, BITS: 6, WILT: 7, CREAM: 8, HURT: 9 };

// The play area is a bit bigger than the screen, so the camera has room to move
// (and the star layers have something to slide against). The planet sits in the middle.
export const WORLD = { w: 320, h: 216, cx: 160, cy: 108, r: 30 };

export const game = {
  score: 0, best: 0, newBest: false,
  petals: 5,        // the planet's flowers: these are your lives
  seeds: 0,         // every 5th seed regrows a petal
  combo: 0,         // bunnies splashed in a row without a mishap
  day: 1, time: 0,  // a "day" is 20 seconds; each one is a little busier
  paused: false, over: false,
  hurt: 0,          // frames left of the planet's red blush
  flash: 0,         // how white the whole screen is right now (0 to 1)
};

export const cam = { x: 40, y: 28 };
export const hud = { pop: 0, bannerY: -16 };
export const floaters = [];   // the little "+10" numbers that float up

// The scenes put themselves in here. title.js can then say scene(scenes.play)
// without importing play.js, which matters because play.js wants to go back to
// the title too: two files importing each other would trip over one another.
export const scenes = {};

export function resetGame() {
  Object.assign(game, { score: 0, newBest: false, petals: 5, seeds: 0, combo: 0, day: 1, time: 0, paused: false, over: false, hurt: 0, flash: 0 });
  game.best = load('best', 0);
  floaters.length = 0;
  hud.pop = 0;
  hud.bannerY = -16;
}

// Every 4 splashes in a row is worth one more times-over, up to x5.
export function mult() {
  return 1 + min(4, flr(game.combo / 4));
}

export function addScore(points, x, y) {
  const got = points * mult();
  game.score += got;
  // tween() does the animating: we only say where the number should end up
  const f = { x, y, rise: 0, text: '+' + got, life: 45 };
  floaters.push(f);
  tween(f, { rise: -16 }, 45);
  // and the score in the corner hops
  hud.pop = -5;
  tween(hud, { pop: 0 }, 24, 'bounce');
}

export function updateFloaters() {
  for (let i = floaters.length - 1; i >= 0; i--) {
    if (--floaters[i].life <= 0) floaters.splice(i, 1);
  }
}

export function drawFloaters() {
  for (const f of floaters) {
    print(f.text, f.x - textw(f.text) / 2, f.y + f.rise, f.life > 12 ? 6 : 15, { shadow: 1 });
  }
}
`;

export const STARS = `
// stars.js: the sky. Three map layers and two palette tricks.

import { PAL } from './state.js';

// COLOUR CYCLING. Nothing on the map moves: we only pass colours along a
// row of palette slots, like a bucket chain. Every tile drawn with those
// slots changes at once, which costs almost nothing.
function cycle(p, first, count) {
  const last = first + count - 1;
  const saved = getpal(p, last);
  for (let slot = last; slot > first; slot--) {
    const c = getpal(p, slot - 1);
    setpal(p, slot, c[0], c[1], c[2]);
  }
  setpal(p, first, saved[0], saved[1], saved[2]);
}

export function twinkle() {
  // far stars use three slots (dim, medium, bright): swapping them round makes them twinkle
  if (frame() % 9 === 0) cycle(PAL.FAR, 1, 3);
  // the aurora tiles are painted with a ramp of eight slots: sliding the colours makes it flow
  if (frame() % 5 === 0) cycle(PAL.AURORA, 1, 8);
}

// Call this after camera(): each layer follows the camera by a different
// amount (parallax), so the far stars barely move and the near ones slide
// past. wrap: true repeats the map forever in every direction.
export function drawSky() {
  cls(0);
  layer(0, { parallax: 0.15, wrap: true });
  // lineScroll shifts every row of the screen sideways by its own amount.
  // A slow sine wave turns the aurora's straight curtains into rippling ones.
  layer(1, {
    parallax: 0.35, wrap: true, x: t() * 5,
    lineScroll: (y) => sin(y * 0.09 + t() * 1.4) * 4,
  });
  layer(2, { parallax: 0.7, wrap: true });
}
`;

export const SHIP = `
// ship.js: the gardener's ship and the water it throws.

import { T, PAL, WORLD } from './state.js';

const TURN = 0.075;   // radians per frame
const PUSH = 0.07;    // speed gained per frame of thrust
const TOP = 2.4;      // usual top speed
const FULL = 50;      // frames of holding B for a full charge

export const ship = { x: 0, y: 0, vx: 0, vy: 0, a: 0, charge: 0, dashWait: 0, safe: 0, dazed: 0, stretch: 1 };
export const shots = [];

export function resetShip() {
  Object.assign(ship, { x: WORLD.cx, y: WORLD.cy - 58, vx: 0, vy: 0, a: 0, charge: 0, dashWait: 0, safe: 0, dazed: 0, stretch: 1 });
  shots.length = 0;
}

export function updateShip() {
  const s = ship;
  // LEFT and RIGHT turn the ship; "a" is the angle it faces, in radians.
  if (btn('left')) s.a -= TURN;
  if (btn('right')) s.a += TURN;
  const fx = cos(s.a), fy = sin(s.a);   // one step forward in that direction

  // A or UP pushes the way the nose points. Nothing stops you but a little drag: you drift.
  if (btn('a') || btn('up')) {
    s.vx += fx * PUSH;
    s.vy += fy * PUSH;
    if (frame() % 2 === 0) burst(s.x - fx * 7, s.y - fy * 7, [6, 5, 4, 15], 1, { angle: s.a + PI, spread: 0.7, speed: 1.4, life: 16 });
  }
  if (btn('down')) { s.vx *= 0.93; s.vy *= 0.93; }   // DOWN is a gentle brake

  if (s.dashWait > 0) s.dashWait--;
  if (s.safe > 0) s.safe--;
  if (s.dazed > 0) s.dazed--;
  // L and R dash sideways. btnp is true only on the frame the button goes down.
  const side = btnp('l') ? -1 : btnp('r') ? 1 : 0;
  if (side !== 0 && s.dashWait === 0) dash(side);

  s.vx *= 0.985;
  s.vy *= 0.985;
  // over the top speed (after a dash)? ease back down instead of stopping dead
  if (s.safe === 0 && sqrt(s.vx * s.vx + s.vy * s.vy) > TOP) { s.vx *= 0.92; s.vy *= 0.92; }
  s.x += s.vx;
  s.y += s.vy;
  // soft walls at the edge of the garden
  if (s.x < 8) { s.x = 8; s.vx = abs(s.vx) * 0.5; }
  if (s.x > WORLD.w - 8) { s.x = WORLD.w - 8; s.vx = -abs(s.vx) * 0.5; }
  if (s.y < 8) { s.y = 8; s.vy = abs(s.vy) * 0.5; }
  if (s.y > WORLD.h - 8) { s.y = WORLD.h - 8; s.vy = -abs(s.vy) * 0.5; }

  // Hold B to fill the watering can...
  if (btn('b') && s.charge < FULL) {
    s.charge++;
    // sound() plays one note right now. Its pitch follows the charge, so the
    // whine climbs as the can fills. slide bends each note up a little more.
    if (s.charge % 6 === 0) sound(7, 52 + s.charge * 0.6, 0.12, 0.35, { inst: 'whine', slide: 1.5 });
    if (s.charge === FULL) {
      sfx('charge', 6);
      burst(s.x + fx * 10, s.y + fy * 10, [2, 9, 10], 10, { speed: 1.2, life: 18 });
    }
  }
  // ...and let go to throw it. btnr is true only on the frame the button comes up.
  if (btnr('b') && s.charge > 0) splash();
  if (!btn('b')) s.charge = 0;
}

function dash(side) {
  const s = ship, a = s.a + side * PI / 2;
  s.vx += cos(a) * 3.2;
  s.vy += sin(a) * 3.2;
  s.dashWait = 40;
  s.safe = 18;        // while dashing nothing can bump you (and you pop bunnies you touch)
  s.stretch = 1.5;
  tween(s, { stretch: 1 }, 18);
  sfx('dash', 6);
  burst(s.x, s.y, [2, 9, 15], 10, { angle: a + PI, spread: 1, speed: 2, life: 18 });
}

function splash() {
  const s = ship, k = s.charge / FULL, big = k >= 0.5;
  const fx = cos(s.a), fy = sin(s.a);
  const size = big ? 1 + k : 0.75;
  shots.push({
    x: s.x + fx * 9, y: s.y + fy * 9,
    vx: fx * (big ? 3 : 4) + s.vx * 0.3, vy: fy * (big ? 3 : 4) + s.vy * 0.3,
    life: big ? 80 : 45, big, size, r: 5 * size, power: big ? 3 : 1, hit: null,
  });
  // a big splash kicks the ship back and squashes it for a moment
  s.vx -= fx * (big ? 1.2 : 0.15);
  s.vy -= fy * (big ? 1.2 : 0.15);
  s.stretch = big ? 0.6 : 0.85;
  tween(s, { stretch: 1 }, 24, 'elastic');
  sfx(big ? 'blast' : 'shoot', 7);
  if (big) shake(2, 6);
}

export function updateShots() {
  for (let i = shots.length - 1; i >= 0; i--) {
    const d = shots[i];
    d.x += d.vx;
    d.y += d.vy;
    d.life--;
    if (d.big && frame() % 3 === 0) burst(d.x, d.y, [9, 10, 15], 1, { speed: 0.4, life: 14 });
    if (d.life <= 0) shots.splice(i, 1);
  }
}

export function drawShip() {
  const s = ship;
  // Drops point the way they fly, and shrink away in their last few frames.
  for (const d of shots) {
    spr(T.DROP, d.x - 8, d.y - 8, { w: 2, h: 2, rot: atan2(d.vy, d.vx), scale: d.size * min(1, d.life / 8), z: 30 });
  }
  // The ship art faces right, so rot is simply the angle. scaleX and scaleY pull
  // in opposite directions: longer and thinner in a dash, short and fat after a splash.
  const blink = (s.dazed > 0 && frame() % 6 < 3) || (s.safe > 0 && frame() % 4 < 2);
  spr(T.SHIP, s.x - 8, s.y - 8, { w: 2, h: 2, rot: s.a, scaleX: s.stretch, scaleY: 2 - s.stretch, pal: blink ? PAL.CREAM : null, z: 40 });
  // While charging, a drop swells on the nose (and trembles when it is full).
  if (s.charge > 6) {
    const k = s.charge / FULL, wobble = k >= 1 ? 1 + sin(t() * 30) * 0.12 : 1;
    const out = 9 + k * 7;   // a bigger drop sits further out, so it does not cover the ship
    spr(T.DROP, s.x + cos(s.a) * out - 8, s.y + sin(s.a) * out - 8, { w: 2, h: 2, rot: s.a, scale: (0.3 + k * 1.2) * wobble, z: 41 });
  }
}
`;

export const PLANET = `
// planet.js: the planet in the middle, its petals, its moon and fireflies.
//
// Everything here is drawn with a "z". Sprites with a z are not drawn
// straight away: they wait, and are drawn sorted, lowest z first. The planet
// is z 0, so anything below 0 goes behind it and anything above goes in front.

import { T, PAL, WORLD, game } from './state.js';

export const planet = { rot: 0, squash: 1, ouch: 0 };
export const petals = [];
const moon = { a: 0 };
const REACH = 34;   // how far from the planet's middle a petal's middle sits

export function resetPlanet() {
  planet.rot = 0;
  planet.squash = 1;
  planet.ouch = 0;
  petals.length = 0;
  for (let i = 0; i < 5; i++) petals.push({ on: true, size: 1 });
}

export function updatePlanet() {
  planet.rot += 0.004;
  moon.a += 0.014;
  if (planet.ouch > 0) planet.ouch--;
  // the red blush is over: put the planet's own colours back
  if (game.hurt > 0 && --game.hurt === 0) resetpal(PAL.PLANET);
}

// A dust bunny landed: a petal wilts.
export function hurtPlanet() {
  const p = petals.find((q) => q.on);
  if (p) {
    p.on = false;
    tween(p, { size: 0.9 }, 30, 'bounce');   // it droops in toward the planet
  }
  game.petals = max(0, game.petals - 1);
  game.combo = 0;
  // HIT FLASH, two ways at once:
  // 1. copypal() pours the reddish palette over the planet's palette, so the
  //    planet blushes without any new art. updatePlanet() undoes it with resetpal().
  copypal(PAL.HURT, PAL.PLANET);
  game.hurt = 12;
  // 2. the whole screen jumps toward white and settles back (see fade() in play.js)
  game.flash = 0.6;
  tween(game, { flash: 0 }, 20);
  planet.squash = 0.8;
  tween(planet, { squash: 1 }, 40, 'elastic');
  planet.ouch = 70;
  shake(4, 16);
  sfx('ouch', 6);
}

export function regrowPetal() {
  const p = petals.find((q) => !q.on);
  if (!p) return;
  p.on = true;
  p.size = 0.6;                           // starts hidden behind the planet...
  tween(p, { size: 1 }, 40, 'back');      // ...and pushes out, overshooting a little
  game.petals++;
  planet.squash = 1.12;
  tween(planet, { squash: 1 }, 40, 'elastic');
  sfx('bloom', 6);
}

export function drawPlanet(asleep) {
  const cx = WORLD.cx, cy = WORLD.cy;
  const breathe = 1 + sin(t() * 1.6) * 0.03;

  // PETALS. A sprite normally turns around its own middle. ox / oy move that
  // pivot: here to a point REACH pixels below the petal's middle, which is the
  // middle of the planet. So one rot value swings each petal around the planet.
  for (let i = 0; i < petals.length; i++) {
    const p = petals[i];
    spr(T.PETAL, cx - 8, cy - REACH - 8, {
      w: 2, h: 2, ox: 8, oy: REACH + 8,
      rot: planet.rot + i * PI * 2 / 5, scale: p.size * breathe,
      pal: p.on ? null : PAL.WILT,          // same art, grey palette
      z: -1,
    });
  }

  // THE PLANET: 8x8 tiles = 64x64 pixels, slowly turning and breathing.
  spr(T.PLANET, cx - 32, cy - 32, { w: 8, h: 8, rot: planet.rot, scaleX: breathe * (2 - planet.squash), scaleY: breathe * planet.squash, z: 0 });

  // its face does not turn with it
  let face = T.FACE;
  if (asleep || frame() % 220 < 8) face = T.FACE_SHUT;
  if (planet.ouch > 0) face = T.FACE_OUCH;
  spr(face, cx - 16, cy - 8, { w: 4, h: 2, z: 1 });

  // THE MOON goes round on a tilted loop. "depth" says if it is on the near
  // or the far half: that picks its z (in front or behind) and its size.
  const depth = sin(moon.a);
  spr(T.MOON, cx + cos(moon.a) * 62 - 8, cy + depth * 18 - cos(moon.a) * 8 - 8, { w: 2, h: 2, rot: moon.a * 2, scale: 1 + depth * 0.25, z: depth > 0 ? 5 : -5 });

  // three fireflies do the same on smaller loops, pulsing as they go
  for (let i = 0; i < 3; i++) {
    const a = t() * (0.9 + i * 0.2) + i * 2.1, d = sin(a);
    spr(T.FLY, cx + cos(a) * (40 + i * 4) - 4, cy + d * (10 + i * 5) + cos(a) * (i - 1) * 14 - 4, { scale: 1 + d * 0.3 + sin(t() * 9 + i) * 0.15, z: d > 0 ? 4 : -4 });
  }
}
`;

export const THINGS = `
// things.js: dust bunnies (they want a nap on your flowers) and the seeds they drop.

import { T, PAL, WORLD, game, cam, addScore } from './state.js';
import { ship, shots } from './ship.js';
import { hurtPlanet, regrowPetal } from './planet.js';

export const bunnies = [];
export const seeds = [];
let wait = 90;   // frames until the next bunny (only this file needs it, so a plain let is fine)

export function resetThings() {
  bunnies.length = 0;
  seeds.length = 0;
  wait = 90;
}

function spawnBunny() {
  const a = rnd(PI * 2), big = game.day >= 3 && rnd() < 0.25;
  const b = {
    x: clamp(WORLD.cx + cos(a) * 130, 6, WORLD.w - 6), y: clamp(WORLD.cy + sin(a) * 130, 6, WORLD.h - 6),
    speed: min(0.6, 0.22 + game.day * 0.04) * (big ? 0.7 : 1),
    swirl: pick([-1, 1]) * rnd(0.6),     // how much it circles instead of heading straight in
    hp: big ? 3 : 1, big,
    size: 0.1,                           // it ZOOMS IN from tiny...
    rot: rnd(6), spin: rnd(0.06) - 0.03, phase: rnd(6), flash: 0, kx: 0, ky: 0,
  };
  tween(b, { size: big ? 1.7 : 1 }, 40, 'back');   // ...to full size, with a little overshoot
  burst(b.x, b.y, [13, 11, 15], 8, { speed: 0.8, life: 24 });
  bunnies.push(b);
}

function dropSeed(x, y) {
  const s = { x, y, vx: rnd(1.2) - 0.6, vy: rnd(1.2) - 0.6, size: 0.1, phase: rnd(6), life: 600 };
  tween(s, { size: 1.2 }, 30, 'back');
  seeds.push(s);
}

function pop(b) {
  burst(b.x, b.y, [2, 13, 11, 15], b.big ? 24 : 14, { speed: 1.8, life: 28, size: 2 });
  sfx('pop', 6);
  game.combo++;
  addScore(b.big ? 30 : 10, b.x, b.y - 8);
  const n = b.big ? 2 : rnd() < 0.7 ? 1 : 0;
  for (let i = 0; i < n; i++) dropSeed(b.x, b.y);
}

// Flying into a bunny costs no petal, but it knocks you away and ends your combo.
function bump(b) {
  const a = atan2(ship.y - b.y, ship.x - b.x);
  ship.vx = cos(a) * 2;
  ship.vy = sin(a) * 2;
  ship.dazed = 45;
  b.kx = -cos(a) * 1.5;
  b.ky = -sin(a) * 1.5;
  game.combo = 0;
  shake(2, 8);
  sfx('bump', 6);
}

export function updateThings() {
  if (--wait <= 0) {
    spawnBunny();
    wait = max(34, 150 - game.day * 14) + rndi(40);   // each day they come a little sooner
  }

  // Loop backwards so removing one does not skip the next.
  for (let i = bunnies.length - 1; i >= 0; i--) {
    const b = bunnies[i];
    // "u" is one step toward the planet; adding a sideways part makes a spiral
    const dx = WORLD.cx - b.x, dy = WORLD.cy - b.y, far = sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / far, uy = dy / far;
    b.x += (ux - uy * b.swirl) * b.speed + b.kx;
    b.y += (uy + ux * b.swirl) * b.speed + b.ky;
    b.kx *= 0.9;
    b.ky *= 0.9;
    b.rot += b.spin;
    if (b.flash > 0) b.flash--;

    const reach = b.big ? 12 : 8;
    for (const d of shots) {
      if (d.life <= 0 || d.hit === b || dist(d.x, d.y, b.x, b.y) > reach + d.r) continue;
      b.hp -= d.power;
      b.flash = 6;                 // drawn with the cream palette for 6 frames
      b.kx += d.vx * 0.4;
      b.ky += d.vy * 0.4;
      if (d.big) d.hit = b;        // a big splash carries on through (but hits each bunny once)
      else d.life = 0;
    }

    let gone = false;
    if (b.hp <= 0) { pop(b); gone = true; }
    else if (dist(ship.x, ship.y, b.x, b.y) < reach + 6) {
      if (ship.safe > 0) { pop(b); gone = true; }
      else if (ship.dazed === 0) bump(b);
    }
    if (!gone && far < WORLD.r + reach - 2) {
      burst(b.x, b.y, [13, 3, 15], 12, { speed: 1, life: 30 });
      hurtPlanet();
      gone = true;
    }
    if (gone) bunnies.splice(i, 1);
  }

  for (let i = seeds.length - 1; i >= 0; i--) {
    const s = seeds[i];
    const near = dist(ship.x, ship.y, s.x, s.y);
    if (near < 12) {
      collect(s);
      seeds.splice(i, 1);
      continue;
    }
    // close seeds drift toward the ship, so you do not have to be pixel-perfect
    if (near < 40) { s.vx += (ship.x - s.x) / near * 0.15; s.vy += (ship.y - s.y) / near * 0.15; }
    s.x += s.vx;
    s.y += s.vy;
    s.vx *= 0.95;
    s.vy *= 0.95;
    if (--s.life <= 0) seeds.splice(i, 1);
  }
}

function collect(s) {
  game.seeds++;
  addScore(5, s.x, s.y - 6);
  sfx('pickup', 7);
  burst(s.x, s.y, [6, 7, 8], 8, { speed: 1.2, life: 20 });
  if (game.seeds % 5 === 0) {
    if (game.petals < 5) regrowPetal();
    else addScore(40, WORLD.cx, WORLD.cy - 46);   // garden already full: bonus instead
  }
}

export function drawThings() {
  for (const b of bunnies) {
    // scaleX grows while scaleY shrinks: the bunny puffs like something breathing
    const puff = sin(t() * 5 + b.phase) * 0.08;
    spr(T.BUNNY, b.x - 8, b.y - 8, {
      w: 2, h: 2, rot: b.rot, scaleX: b.size * (1 + puff), scaleY: b.size * (1 - puff),
      pal: b.flash > 0 ? PAL.CREAM : null, z: 20,
    });
  }
  for (const s of seeds) {
    if (s.life < 100 && frame() % 8 < 3) continue;   // blink before vanishing
    spr(T.SEED, s.x - 8, s.y - 8, { w: 2, h: 2, rot: sin(t() * 3 + s.phase) * 0.5, scale: s.size * (1 + sin(t() * 7 + s.phase) * 0.12), z: 15 });
  }
}

// For bunnies off the screen: an arrow at the screen's edge, turned to point at them.
// Call it after camera() has been reset, because it works in screen positions.
export function drawArrows() {
  for (const b of bunnies) {
    const sx = b.x - cam.x, sy = b.y - cam.y;
    if (sx > -6 && sx < W + 6 && sy > -6 && sy < H + 6) continue;
    const ax = clamp(sx, 8, W - 8), ay = clamp(sy, 8, H - 8);
    spr(T.ARROW, ax - 4, ay - 4, { rot: atan2(sy - ay, sx - ax) });
  }
}
`;
