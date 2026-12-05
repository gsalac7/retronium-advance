// =====================================================================
//  terrarium-code-world.js: the game code of "Moffhollow", part 2
// ---------------------------------------------------------------------
//  The land and the sky: the clock, the terrain grid, the world
//  generator, plants, the things in the world, and the weather.
//  All of it is simulation: nothing here draws or reads a button.
// =====================================================================

export const CLOCK = String.raw`
// sim/clock.js: what time is it, and what does that mean?
//
// Everything is worked out from ONE number, world.tick. Nothing else is
// stored, so the clock can never disagree with itself:
//
//   day     = tick / 1200, rounded down
//   hour    = the part of the day that has gone by, 0 to 1 (0 is dawn)
//   season  = day / 2, rounded down, wrapped round 0..3
//   light   = a wave: 1 at midday, 0 in the dead of night
//
// These are asked for hundreds of times a tick, so tickClock() works
// them out once and keeps them in "now".

import { world, DAY, SEASON_DAYS } from '../state.js';
import seasons from '../data/seasons.json';

export const now = { day: 0, hour: 0, season: 0, light: 1, night: false, temp: 0.5, S: seasons[0] };

const NOON = 0.3;          // the hour of brightest light
const SHARP = 1.1;         // how quickly dusk falls: bigger = shorter twilight

export function tickClock() {
  now.day = flr(world.tick / DAY);
  now.hour = (world.tick % DAY) / DAY;
  now.season = flr(now.day / SEASON_DAYS) % 4;
  now.S = seasons[now.season];
  // cos() is 1 at noon and -1 half a day later. Stretch it and cut off
  // the top and bottom: a long bright day, a short dusk, a dark night.
  now.light = clamp(0.5 + cos((now.hour - NOON) * 2 * PI) * SHARP, 0, 1);
  now.night = now.light < 0.3;
  const wx = world.wx;
  // the air: the season's warmth, warmer by day, colder when wet
  now.temp = now.S.temp + (now.light - 0.5) * 0.3
    - (wx.k === 'rain' ? 0.08 : wx.k === 'snow' ? 0.12 : 0) + (wx.sun > 0 ? 0.18 : 0);
}

export function day() { return now.day; }
export function hour() { return now.hour; }
export function season() { return now.season; }
export function light() { return now.light; }
export function isNight() { return now.night; }
export function seasonName() { return now.S.name; }
// "day 5" for the chronicle: people count from 1
export function dayOf(tick) { return flr(tick / DAY) + 1; }
export function ageDays(m) { return (world.tick - m.born) / DAY; }
`;

export const TERRAIN = String.raw`
// sim/terrain.js: the ground.
//
// The world is a grid of 48 x 32 cells. Two numbers per cell:
//
//   world.terr[c]   what the ground is: water, sand, grass, moss, rock
//   world.clo[c]    how much clover grows there, 0 to 250
//
// A cell's number c is cx + cy * 48 (see docs: grids). Lists of plain
// numbers like these are quick to walk through and easy to save.

import { world, CELL, CW, CH, NCELL, TERR } from '../state.js';

// Cells whose picture needs repainting. The simulation only ADDS to this;
// view/tiles.js paints them and empties it. With the screen off nobody
// empties it, and that is fine: a set cannot hold a cell twice.
export const dirty = new Set();

export function cellOf(x, y) {
  return clamp(flr(x / CELL), 0, CW - 1) + clamp(flr(y / CELL), 0, CH - 1) * CW;
}
export function cellX(c) { return (c % CW) * CELL + CELL / 2; }       // the middle of a cell, in pixels
export function cellY(c) { return flr(c / CW) * CELL + CELL / 2; }
export function inWorld(x, y) { return x >= 0 && y >= 0 && x < CW * CELL && y < CH * CELL; }
export function walkable(c) { return world.terr[c] !== TERR.WATER; }
export function walkAt(x, y) { return inWorld(x, y) && world.terr[cellOf(x, y)] !== TERR.WATER; }

// ---- regions: which cells can reach which ----
// A FLOOD FILL gives every piece of land its own number. Two cells with
// the same number can walk to each other. A moff checks this before it
// sets its heart on a berry bush across the pond.
const regions = new Uint8Array(NCELL);
let regionsFor = -1;        // the terrain version the labels were made for

function labelRegions() {
  regions.fill(0);
  let label = 0;
  const stack = [];
  for (let start = 0; start < NCELL; start++) {
    if (regions[start] || !walkable(start)) continue;
    label = min(label + 1, 255);
    regions[start] = label;
    stack.push(start);
    while (stack.length) {
      const c = stack.pop(), x = c % CW;
      if (x > 0) spread(c - 1, label, stack);
      if (x < CW - 1) spread(c + 1, label, stack);
      if (c >= CW) spread(c - CW, label, stack);
      if (c < NCELL - CW) spread(c + CW, label, stack);
    }
  }
  regionsFor = world.tver;
}
function spread(c, label, stack) {
  if (regions[c] || !walkable(c)) return;
  regions[c] = label;
  stack.push(c);
}
export function region(c) {
  if (regionsFor !== world.tver) labelRegions();
  return regions[c];
}
export function forgetRegions() { regionsFor = -1; }

// Change what a cell is. world.tver counts every change, so anything that
// was worked out from the old ground (regions, flow fields) knows it is stale.
export function setTerrain(c, kind) {
  if (world.terr[c] === kind) return false;
  world.terr[c] = kind;
  if (kind === TERR.WATER) world.clo[c] = 0;
  world.tver++;
  // the neighbours' edges change too
  const x = c % CW, y = flr(c / CW);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (x + dx >= 0 && x + dx < CW && y + dy >= 0 && y + dy < CH) dirty.add(c + dx + dy * CW);
  }
  return true;
}

// The nearest dry cell to a point, searching outwards in rings.
export function nearestLand(x, y) {
  const c0 = cellOf(x, y);
  if (walkable(c0)) return c0;
  const x0 = c0 % CW, y0 = flr(c0 / CW);
  for (let r = 1; r < CW; r++) {
    let best = -1, bestD = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (max(abs(dx), abs(dy)) !== r) continue;          // only the ring's edge
      const cx = x0 + dx, cy = y0 + dy;
      if (cx < 0 || cy < 0 || cx >= CW || cy >= CH) continue;
      const c = cx + cy * CW, d = dx * dx + dy * dy;
      if (walkable(c) && d < bestD) { best = c; bestD = d; }
    }
    if (best >= 0) return best;
  }
  return c0;
}

// Is there water right next to this cell? (For reeds, paddling and the shore.)
export function byWater(c) {
  const x = c % CW;
  return (x > 0 && !walkable(c - 1)) || (x < CW - 1 && !walkable(c + 1))
    || (c >= CW && !walkable(c - CW)) || (c < NCELL - CW && !walkable(c + CW));
}
`;

export const WORLDGEN = String.raw`
// sim/worldgen.js: grows a world from one number.
//
// Three sheets of smooth NOISE are laid over the grid: height, damp and
// stoniness. Low ground fills with water, its rim is sand, stony ground
// is rock, damp ground is moss and the rest is grass.
//
// The trick that makes every seed a GOOD world: thresholds are not fixed
// numbers but PERCENTILES. "The lowest 13% of cells are water" gives
// every world a pond and never an ocean, whatever the noise did.

import { world, CELL, CW, CH, NCELL, TERR, DAY } from '../state.js';
import { rand, randi, rrange, mix, hash01 } from '../rng.js';
import { cellOf, cellX, cellY, walkable, region, byWater, dirty, forgetRegions } from './terrain.js';
import { addObj, objInCell, reindex } from './objects.js';
import { makeMoff } from './moffs.js';
import { addSnib } from './snibs.js';
import { addHoom } from './hooms.js';
import { tickClock } from './clock.js';
import { tell } from './chronicle.js';
import { bump } from './social.js';
import { forgetFields } from './paths.js';
import { stageOf } from './family.js';

const WATER = 0.13, SAND = 0.09, ROCK = 0.13, MOSS = 0.38;    // shares of the map

// VALUE NOISE: a random number at every corner of a coarse grid, blended
// smoothly in between. "size" is how many cells apart the corners are.
function noise(x, y, size, seed) {
  const gx = x / size, gy = y / size;
  const x0 = flr(gx), y0 = flr(gy);
  let fx = gx - x0, fy = gy - y0;
  fx = fx * fx * (3 - 2 * fx);            // smoothstep: ease in and out of each corner
  fy = fy * fy * (3 - 2 * fy);
  const a = hash01(x0, y0, seed), b = hash01(x0 + 1, y0, seed);
  const c = hash01(x0, y0 + 1, seed), d = hash01(x0 + 1, y0 + 1, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

// The value below which "share" of the list lies.
function percentile(values, share) {
  const sorted = Array.from(values).sort((a, b) => a - b);
  return sorted[clamp(flr(share * sorted.length), 0, sorted.length - 1)];
}

function paintTerrain(seed) {
  const high = new Float32Array(NCELL), damp = new Float32Array(NCELL), stone = new Float32Array(NCELL);
  for (let c = 0; c < NCELL; c++) {
    const x = c % CW, y = flr(c / CW);
    high[c] = noise(x, y, 10, seed) * 0.65 + noise(x, y, 4, seed + 1) * 0.35;
    damp[c] = noise(x, y, 8, seed + 2);
    stone[c] = noise(x, y, 6, seed + 3) * 0.7 + high[c] * 0.3;
  }
  const waterLine = percentile(high, WATER), sandLine = percentile(high, WATER + SAND);
  const rockLine = percentile(stone, 1 - ROCK), mossLine = percentile(damp, 1 - MOSS);
  for (let c = 0; c < NCELL; c++) {
    let k = TERR.GRASS;
    if (high[c] < waterLine) k = TERR.WATER;
    else if (high[c] < sandLine) k = TERR.SAND;
    else if (stone[c] > rockLine) k = TERR.ROCK;
    else if (damp[c] > mossLine) k = TERR.MOSS;
    world.terr[c] = k;
    world.clo[c] = k === TERR.GRASS ? 60 + randi(120) : k === TERR.MOSS ? 30 + randi(90) : 0;
    dirty.add(c);
  }
}

// Put "count" things of one kind on random cells of the right ground.
function scatter(kind, count, grounds, test) {
  let placed = 0;
  for (let tries = 0; tries < count * 30 && placed < count; tries++) {
    const c = randi(NCELL);
    if (!grounds.includes(world.terr[c]) || objInCell(c) || (test && !test(c))) continue;
    const o = addObj(kind, cellX(c) + randi(7) - 3, cellY(c) + randi(5) - 2);
    if (kind === 'bush') { o.f = randi(4); o.born = -randi(6 * DAY); }
    placed++;
  }
}

// The middle of the biggest piece of land: where the first moffs live.
function findHome() {
  const size = {};
  for (let c = 0; c < NCELL; c++) if (walkable(c)) size[region(c)] = (size[region(c)] || 0) + 1;
  let main = 0;
  for (const r in size) if (!main || size[r] > size[main]) main = +r;
  let best = 0, bestD = 1e9;
  for (let c = 0; c < NCELL; c++) {
    if (region(c) !== main || world.terr[c] !== TERR.GRASS) continue;
    const d = dist(c % CW, flr(c / CW), CW / 2, CH / 2);
    if (d < bestD) { best = c; bestD = d; }
  }
  world.main = main;
  return best;
}

// A free, dry cell within r cells of c, in the same piece of land.
export function spotNear(c, r) {
  for (let tries = 0; tries < 40; tries++) {
    const x = (c % CW) + randi(r * 2 + 1) - r, y = flr(c / CW) + randi(r * 2 + 1) - r;
    if (x < 0 || y < 0 || x >= CW || y >= CH) continue;
    const n = x + y * CW;
    if (walkable(n) && region(n) === region(c) && !objInCell(n)) return n;
  }
  return -1;
}

export function newWorld(seed) {
  for (const k in world) delete world[k];
  Object.assign(world, {
    seed, rs: mix(seed, 1), tick: 0, nextId: 1, tver: 1, pc: 0,
    terr: new Uint8Array(NCELL), clo: new Uint8Array(NCELL),
    objs: [], moffs: [], snibs: [], hooms: [],
    wx: { k: 'clear', t: 500, wet: 0.2, sun: 0, met: 0, gx: 0, gy: 0, gt: 0, snowed: -1 },
    chron: [], hist: { pop: [], clover: [], fruit: [], snibs: [], hooms: [] },
    count: { born: 0, died: 0, pairs: 0, squabbles: 0, moved: 0, peak: 0 },
    book: {}, wishes: {}, flags: {}, energy: 60, maxEnergy: 100, thriving: false,
  });
  dirty.clear();
  forgetRegions();
  forgetFields();
  reindex();
  paintTerrain(seed);
  tickClock();
  const home = findHome();
  world.home = home;

  scatter('bush', 30, [TERR.MOSS, TERR.GRASS], (c) => world.terr[c] === TERR.MOSS || rand() < 0.35);
  scatter('stone', 9, [TERR.ROCK, TERR.SAND]);
  scatter('reed', 16, [TERR.SAND, TERR.GRASS, TERR.MOSS], byWater);
  scatter('flower', 10, [TERR.GRASS]);
  for (let i = 0; i < 3; i++) { const c = spotNear(home, 4); if (c >= 0) addObj('burrow', cellX(c), cellY(c)); }
  const toy = spotNear(home, 5);
  if (toy >= 0) addObj('toy', cellX(toy), cellY(toy));

  // the founders: mostly grown, two youngsters and one old-timer
  const ages = [4.5, 5, 5, 6, 6, 7, 8, 2.5, 3, 33];
  for (const age of ages) {
    const c = spotNear(home, 5);
    const m = makeMoff(cellX(c < 0 ? home : c), cellY(c < 0 ? home : c), null, null);
    m.born = -flr(age * DAY);
    m.stage = stageOf(m);
  }
  // founders already know each other a little, so the first hour is not all strangers
  const ms = world.moffs;
  for (let i = 0; i < ms.length; i++) bump(ms[i], ms[(i + 1 + randi(3)) % ms.length], rrange(0.1, 0.3), true);

  for (let i = 0; i < 14; i++) {
    const c = randi(NCELL);
    if (world.clo[c] > 40) addSnib(cellX(c), cellY(c));
  }
  tell('Ten moffs woke in the hollow.', 'world');
}
`;

export const OBJECTS = String.raw`
// sim/objects.js: the things in the world, and what they OFFER.
//
// This is the "smart object" idea. A moff does not know what a berry
// bush is. The BUSH knows: its row in data/objects.json says "I offer
// the action eat, and it fills 0.36 of your food". A moff looking for
// something to do asks every object what it offers and scores the
// answers (sim/options.js and sim/brain.js).
//
// So adding a new thing to the world is adding a row of data. No
// creature code changes, and every creature can use it at once.

import { world, DAY, CELL } from '../state.js';
import { now } from './clock.js';
import { cellOf } from './terrain.js';
import kindList from '../data/objects.json';
import needs from '../data/needs.json';

// kinds by name, with each offer's "gives" turned into a list of six
// numbers in the same order as a moff's needs (quicker to add up)
export const kinds = {};
for (const k of kindList) {
  kinds[k.id] = k;
  for (const of of k.offers) of.g = needs.map((n) => of.gives[n.id] || 0);
}

const byId = new Map();          // id -> object, so "the thing I was walking to" is one lookup

export function addObj(kind, x, y) {
  const o = { id: world.nextId++, k: kind, x: round(x), y: round(y), born: world.tick, n: 0 };
  if (kind === 'bush') o.f = 0;                       // fruit, 0 to 4
  if (kind === 'stone') o.heat = 0.5;                 // 0 cold, 1 hot
  if (kinds[kind].uses) o.uses = kinds[kind].uses;    // how many goes are left
  if (kind === 'hum') o.risk = kinds.hum.offers[0].risk;
  world.objs.push(o);
  byId.set(o.id, o);
  return o;
}

export function obj(id) { return byId.get(id); }

export function removeObj(o) {
  const i = world.objs.indexOf(o);
  if (i >= 0) world.objs.splice(i, 1);
  byId.delete(o.id);
  // moffs on their way here find out when they look for it (see actions.js)
}

// After loading a saved world the list is new, so the index must be rebuilt.
export function reindex() {
  byId.clear();
  for (const o of world.objs) byId.set(o.id, o);
}

export function objInCell(c) {
  for (const o of world.objs) if (cellOf(o.x, o.y) === c) return o;
  return null;
}

export function objNear(x, y, r) {
  let best = null, bestD = r;
  for (const o of world.objs) {
    const d = dist(x, y, o.x, o.y);
    if (d < bestD) { best = o; bestD = d; }
  }
  return best;
}

export function countKind(kind) {
  let n = 0;
  for (const o of world.objs) if (o.k === kind) n++;
  return n;
}

// The condition words an offer can name in its "if".
const COND = {
  fruit: (o) => o.f > 0,
  warm: (o) => o.heat > 0.4,
  night: () => now.night,
  room: (o) => true,
};

// Is this offer open right now? The condition holds and there is a free place.
export function offered(o, of) {
  if (o.n >= (of.cap || 1)) return false;
  return !of.if || COND[of.if](o);
}

export function ageOfObj(o) { return (world.tick - o.born) / DAY; }
`;

export const PLANTS = String.raw`
// sim/plants.js: the bottom of the food chain.
//
// CLOVER grows by the LOGISTIC rule, the most useful sum in ecology:
//
//   growth = RATE * amount * (1 - amount / cap)
//
// A little clover grows slowly (there is not much to grow from). A
// cell near its cap grows slowly (no room left). In between it grows
// fastest. "cap" is the CARRYING CAPACITY: what the ground can hold.
//
// Only 64 cells are visited each tick, so the whole map takes 24 ticks
// to go round: this is TIME-SLICING. Plants do not need to be exact to
// the tick, and it makes the cost per tick small and steady.

import { world, CW, CH, NCELL, TERR, DAY, CELL } from '../state.js';
import { rand, randi, chance } from '../rng.js';
import { now } from './clock.js';
import { dirty, cellOf, cellX, cellY, walkable, byWater } from './terrain.js';
import { addObj, removeObj, objInCell, countKind, ageOfObj, kinds } from './objects.js';
import { hatch } from './family.js';
import { emit } from './chronicle.js';
import { spotNear } from './worldgen.js';

export const CLOVER_CAP = [0, 40, 250, 170, 20];      // by terrain: water, sand, grass, moss, rock
export const tune = {
  CLOVER_RATE: 0.012,      // logistic growth per visit (50 visits a day)
  FRUIT_RATE: 0.016,       // chance per visit that a bush grows a berry (75 visits a day)
  MAX_BUSHES: 46,
  SEED_RATE: 0.0035,       // chance per visit that a fruiting bush drops a seed
};
const SLICE = 64;

// how lush a cell LOOKS: 0 bare, 1 thin, 2 good, 3 thick (the view draws these)
export function cloverLook(v) { return v < 25 ? 0 : v < 90 ? 1 : v < 170 ? 2 : 3; }

export function growClover() {
  const wet = 1 + world.wx.wet * 0.8;         // damp ground grows faster
  const season = now.S.grow;
  for (let i = 0; i < SLICE; i++) {
    const c = world.pc;
    world.pc = (world.pc + 1) % NCELL;
    const cap = CLOVER_CAP[world.terr[c]];
    const v = world.clo[c];
    let nv = v;
    if (v > cap) nv = max(cap, v - 4);                         // the ground changed under it
    else if (v === 0) {
      // bare ground is seeded from a lush neighbour (plants SPREAD)
      if (cap > 0 && chance(0.03 * season) && lushNextTo(c)) nv = 10;
    } else if (v < cap) {
      const g = tune.CLOVER_RATE * season * wet * v * (1 - v / cap);
      // g is usually a fraction, and the cell holds whole numbers: add the
      // whole part, and the leftover fraction as a CHANCE of one more
      nv = min(cap, v + flr(g) + (rand() < g - flr(g) ? 1 : 0));
    }
    if (nv !== v) {
      world.clo[c] = nv;
      if (cloverLook(nv) !== cloverLook(v)) dirty.add(c);
    }
  }
}

function lushNextTo(c) {
  const x = c % CW;
  return (x > 0 && world.clo[c - 1] > 90) || (x < CW - 1 && world.clo[c + 1] > 90)
    || (c >= CW && world.clo[c - CW] > 90) || (c < NCELL - CW && world.clo[c + CW] > 90);
}

// Take up to "amount" clover from a cell. Returns how much was really taken.
export function cropClover(c, amount) {
  const v = world.clo[c], took = min(v, amount);
  world.clo[c] = v - took;
  if (cloverLook(v - took) !== cloverLook(v)) dirty.add(c);
  return took;
}

// ---- things that grow, ripen, wear out and hatch ----
// One sixteenth of the objects each tick (time-slicing again).
export function tendObjects() {
  const objs = world.objs, phase = world.tick & 15;
  for (let i = objs.length - 1; i >= 0; i--) {
    if ((i & 15) !== phase) continue;
    const o = objs[i], kind = kinds[o.k];
    if (o.k === 'bush') tendBush(o);
    else if (o.k === 'sapling') { if (ageOfObj(o) > 2) { o.k = 'bush'; o.f = 0; o.born = world.tick; } }
    else if (o.k === 'stone') {
      // a stone soaks up the sun slowly and gives it back slowly
      const sun = world.wx.sun > 0 ? 1.2 : now.light * (world.wx.k === 'clear' ? 1 : 0.45) * (0.5 + now.S.temp * 0.7);
      o.heat += (sun - o.heat) * 0.05;
    }
    else if (o.k === 'egg') { if (world.tick >= o.due) { removeObj(o); hatch(o); } }
    if ((kind.life && ageOfObj(o) > kind.life) || (kind.uses && o.uses <= 0)) {
      if (o.n === 0) { removeObj(o); emit('poof', o.x, o.y); }
    }
  }
  if (world.tick % 100 === 0) sprout();
}

function tendBush(o) {
  const age = ageOfObj(o);
  if (o.f < 4 && chance(tune.FRUIT_RATE * now.S.fruit * (1 + world.wx.wet * 0.4))) o.f++;
  if (now.season === 3 && o.f > 0 && chance(0.05)) o.f--;        // frost takes the last berries
  // a bush with plenty of fruit drops a seed nearby now and then
  if (o.f >= 3 && chance(tune.SEED_RATE) && countKind('bush') + countKind('sapling') < tune.MAX_BUSHES) {
    const c = spotNear(cellOf(o.x, o.y), 4);
    if (c >= 0 && (world.terr[c] === TERR.MOSS || world.terr[c] === TERR.GRASS)) addObj('sapling', cellX(c), cellY(c));
  }
  // old bushes die, so the groves slowly move about the map
  if (age > 14 + (o.id % 7) && o.n === 0) { removeObj(o); emit('poof', o.x, o.y); }
}

// Small things that come and go with the season and the weather.
function sprout() {
  if ((world.wx.wet > 0.5 || now.season === 2) && countKind('shroom') < 8 && chance(0.5)) place('shroom', TERR.MOSS);
  if (now.season < 2 && now.light > 0.5 && countKind('flower') < 12 && chance(0.4)) place('flower', TERR.GRASS);
  if (countKind('bush') + countKind('sapling') < 8 && chance(0.3)) place('sapling', TERR.MOSS);   // a seed blows in
}
function place(kind, ground) {
  for (let tries = 0; tries < 12; tries++) {
    const c = randi(NCELL);
    if (world.terr[c] === ground && !objInCell(c)) { addObj(kind, cellX(c) + randi(5) - 2, cellY(c) + randi(5) - 2); return; }
  }
}

export function totalFruit() {
  let n = 0;
  for (const o of world.objs) if (o.k === 'bush') n += o.f;
  return n;
}
export function averageClover() {
  let sum = 0, land = 0;
  for (let c = 0; c < NCELL; c++) if (CLOVER_CAP[world.terr[c]] > 100) { sum += world.clo[c]; land++; }
  return land ? sum / land : 0;
}
`;

export const WEATHER = String.raw`
// sim/weather.js: the sky is a small STATE MACHINE.
//
// world.wx.k is one of clear, cloud, rain, snow, and wx.t counts down to
// the next roll of the dice. The season sets the odds. Everything else
// reads the result: clover grows faster on wet ground, stones stay cold
// under cloud, moffs caught in the rain get chilly and look for a roof.

import { world, DAY, NCELL, WPX, HPX, TERR } from '../state.js';
import { rand, randi, chance, rrange } from '../rng.js';
import { now, dayOf } from './clock.js';
import { cellX, cellY, walkable } from './terrain.js';
import { addObj, objInCell } from './objects.js';
import { tell, emit } from './chronicle.js';

export function setWeather(kind, ticks) {
  const wx = world.wx;
  if (wx.k !== kind) emit('wx', 0, 0, kind);
  wx.k = kind;
  wx.t = ticks;
  if (kind === 'snow' && wx.snowed !== flr(now.day / 8)) {
    wx.snowed = flr(now.day / 8);          // once a year
    tell('The first snow of the year fell.', 'world');
  }
}

export function tickWeather() {
  const wx = world.wx;
  if (--wx.t <= 0) {
    if (chance(now.S.rain)) setWeather(now.season === 3 ? 'snow' : 'rain', flr(rrange(0.2, 0.5) * DAY));
    else setWeather(chance(0.3) ? 'cloud' : 'clear', flr(rrange(0.4, 1.1) * DAY));
  }
  // the ground gets wet quickly and dries slowly (quicker in sunshine)
  if (wx.k === 'rain') wx.wet = min(1, wx.wet + 0.004);
  else wx.wet = max(0, wx.wet - (wx.k === 'clear' ? 0.0009 : 0.0004) * (0.5 + now.light));
  if (wx.sun > 0) wx.sun--;
  if (wx.gt > 0) wx.gt--;
  if (wx.met > 0) {
    wx.met--;
    if (wx.met % 9 === 0) emit('meteor', randi(WPX), randi(HPX));
    // now and then a piece reaches the ground
    if (wx.met % 60 === 30) {
      const c = randi(NCELL);
      if (walkable(c) && !objInCell(c)) {
        const o = addObj('star', cellX(c), cellY(c));
        emit('land', o.x, o.y);
      }
    }
  }
}

export function raining() { return world.wx.k === 'rain' || world.wx.k === 'snow'; }
`;
