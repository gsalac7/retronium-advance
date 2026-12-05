// =====================================================================
//  terrarium-code-step.js: the game code of "Moffhollow", part 5
// ---------------------------------------------------------------------
//  The last of the simulation: what the player's tools do to the world,
//  one tick of everything in order, and saving the world whole.
// =====================================================================

export const POWERS = String.raw`
// sim/powers.js: what each of the player's tools does TO THE WORLD.
//
// This file is still simulation: it changes numbers and nothing else.
// Which button was pressed, what it costs and what it sounds like are
// hand.js's business. Keeping the two apart means a test (or the title
// screen, or a replay) can use any tool by calling usePower() directly.
//
// Every power returns true if it did something, so the hand only
// charges energy for a use that worked.

import { world, DAY, CELL, CW, CH, NCELL, TERR, TR, N, BIOME, WPX, HPX } from '../state.js';
import { rand, randi, chance } from '../rng.js';
import { now } from './clock.js';
import { cellOf, cellX, cellY, walkable, setTerrain, dirty, inWorld } from './terrain.js';
import { addObj, removeObj, objInCell, objNear, countKind } from './objects.js';
import { CLOVER_CAP, tune as plantTune } from './plants.js';
import { setWeather } from './weather.js';
import { moff, actTrait } from './moffs.js';
import { startAction, endAction } from './actions.js';
import { bump } from './social.js';
import { rescue } from './move.js';
import { tell, note, emit } from './chronicle.js';

const CHAT = [0, 0, 0, 0.3, 0.03, 0.03];

// Put a new thing on the ground, if the cell is dry and empty.
function put(kind, x, y) {
  if (!inWorld(x, y)) return false;
  const c = cellOf(x, y);
  if (!walkable(c) || objInCell(c)) return false;
  const o = addObj(kind, cellX(c), cellY(c));
  emit('place', o.x, o.y);
  return true;
}

function paint(kind, x, y) {
  if (!inWorld(x, y)) return false;
  const c = cellOf(x, y);
  if (kind === TERR.WATER) {
    let land = 0;
    for (let i = 0; i < NCELL; i++) if (walkable(i)) land++;
    if (land < 300) return false;                // leave them somewhere to stand
    const o = objInCell(c);
    if (o) { turnOut(o); removeObj(o); }
  }
  if (!setTerrain(c, kind)) return false;
  emit(kind === TERR.WATER ? 'splash' : 'place', cellX(c), cellY(c));
  return true;
}

// Anyone asleep inside a thing that is about to vanish wakes up outside.
function turnOut(o) {
  for (const m of world.moffs) if (m.in === o.id || (m.act && m.act.o === o.id)) endAction(m);
}

export const powers = {
  // ---- on a moff (a is the moff) ----
  lift(x, y, m) {
    endAction(m);
    m.held = true;
    m.pose = 'held';
    return true;
  },
  drop(x, y, m) {
    m.held = false;
    m.x = clamp(x, 2, WPX - 3); m.y = clamp(y, 2, HPX - 3);
    m.px = m.x; m.py = m.y;
    rescue(m);
    // being carried is alarming unless you are brave
    m.fear = max(m.fear, 0.55 - m.tr[TR.BRAVE] * 0.5);
    m.fx = m.x; m.fy = m.y + 30;
    m.think = world.tick + 10;
    note(m, 'Was carried by the hand to the ' + BIOME[world.terr[cellOf(m.x, m.y)]] + '.');
    emit('place', m.x, m.y);
    return true;
  },
  // "more of that": cheers it up, and nudges the trait it is showing right now
  pet(x, y, m) {
    const tr = actTrait(m);
    if (tr >= 0) m.tr[tr] = min(0.98, m.tr[tr] + 0.04);
    m.joy = min(1, m.joy + 0.25);
    m.fear *= 0.4;
    emit('heart', m.x, m.y - 10);
    return true;
  },
  // "less of that": it stops, sulks, and the trait it was showing fades a little
  scold(x, y, m) {
    const tr = actTrait(m);
    if (tr >= 0) m.tr[tr] = max(0.02, m.tr[tr] - 0.04);
    m.joy = max(0, m.joy - 0.2);
    if (!m.in) endAction(m);
    emit('huff', m.x, m.y - 10);
    return true;
  },
  // a is the first moff, b the second: a walks over and they talk, whatever they thought of it
  meet(x, y, a, b) {
    if (!a || !b || a === b || a.in || b.in) return false;
    endAction(a);
    bump(a, b, 0.12);
    startAction(a, { a: 'chat', key: 'chat:' + b.id, o: 0, w: b.id, x: b.x, y: b.y, g: CHAT, score: 1, sure: true });
    emit('note', a.x, a.y - 10);
    return true;
  },
  gift(x, y, m) {
    m.n[N.FOOD] = min(1, m.n[N.FOOD] + 0.4);
    m.n[N.WONDER] = min(1, m.n[N.WONDER] + 0.2);
    m.joy = min(1, m.joy + 0.15);
    emit('munch', m.x, m.y);
    return true;
  },

  // ---- on the land ----
  bush: (x, y) => put('sapling', x, y),
  food: (x, y) => put('food', x, y),
  toy: (x, y) => put('toy', x, y),
  burrow: (x, y) => put('burrow', x, y),
  stone: (x, y) => put('stone', x, y),
  hum(x, y) {
    if (!put('hum', x, y)) return false;
    tell('Something strange appeared. It hums.', 'world');
    return true;
  },
  clover(x, y) {
    if (!inWorld(x, y)) return false;
    const c0 = cellOf(x, y), x0 = c0 % CW, y0 = flr(c0 / CW);
    let did = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (x0 + dx < 0 || y0 + dy < 0 || x0 + dx >= CW || y0 + dy >= CH) continue;
      const c = x0 + dx + (y0 + dy) * CW, cap = CLOVER_CAP[world.terr[c]];
      if (world.clo[c] >= cap) continue;
      world.clo[c] = min(cap, world.clo[c] + (dx || dy ? 70 : 130));
      dirty.add(c);
      did = true;
    }
    if (did) emit('place', x, y);
    return did;
  },
  remove(x, y) {
    const o = objNear(x, y, 12);
    if (!o || o.k === 'egg') return false;        // eggs are safe from the spade
    turnOut(o);
    removeObj(o);
    emit('poof', o.x, o.y);
    return true;
  },
  water: (x, y) => paint(TERR.WATER, x, y),
  grass: (x, y) => paint(TERR.GRASS, x, y),
  sand: (x, y) => paint(TERR.SAND, x, y),

  // ---- on the sky ----
  rain() {
    setWeather(now.season === 3 ? 'snow' : 'rain', DAY / 2);
    world.wx.sun = 0;
    return true;
  },
  sun() {
    setWeather('clear', DAY / 2);
    world.wx.sun = DAY / 3;                 // a spell of extra warmth: stones heat up
    world.wx.wet *= 0.5;
    return true;
  },
  // A puff of wind from the hand, blowing to the right. It rolls moffs
  // along, and carries seeds: clover to bare ground, berries to new saplings.
  gust(x, y) {
    if (!inWorld(x, y)) return false;
    const wx = world.wx;
    wx.gx = x; wx.gy = y; wx.gt = 50;
    for (const m of world.moffs) {
      if (m.in || m.held || dist(m.x, m.y, x, y) > 70) continue;
      m.x = clamp(m.x + 18, 2, WPX - 3);
      rescue(m);
      if (m.tr[TR.PLAYFUL] > 0.5) m.n[N.PLAY] = min(1, m.n[N.PLAY] + 0.2);
      else if (m.tr[TR.BRAVE] < 0.4) { m.fear = max(m.fear, 0.5); m.fx = x - 40; m.fy = y; }
    }
    for (const b of world.snibs) if (dist(b.x, b.y, x, y) < 70) { b.x = clamp(b.x + 50, 4, WPX - 4); b.tx = b.x; }
    for (const o of world.objs.slice()) {
      if (o.k !== 'bush' || o.f < 1 || dist(o.x, o.y, x, y) > 70) continue;
      if (countKind('bush') + countKind('sapling') >= plantTune.MAX_BUSHES) break;
      const c = cellOf(clamp(o.x + (2 + randi(3)) * CELL, 0, WPX - 1), clamp(o.y + (randi(3) - 1) * CELL, 0, HPX - 1));
      if (walkable(c) && !objInCell(c)) { o.f--; addObj('sapling', cellX(c), cellY(c)); }
    }
    const c0 = cellOf(x, y);
    for (let i = 1; i <= 4; i++) {
      const c = c0 + i;
      if ((c0 % CW) + i < CW && world.clo[c] < 30 && CLOVER_CAP[world.terr[c]] > 30) { world.clo[c] = 30; dirty.add(c); }
    }
    emit('gust', x, y);
    return true;
  },
  meteor() {
    if (world.wx.met > 0) return false;
    world.wx.met = 420;
    tell('Stars fell over the hollow.', 'world');
    return true;
  },
};

export function usePower(id, x, y, a, b) {
  return powers[id] ? powers[id](x, y, a, b) === true : false;
}
`;

export const STEP = String.raw`
// sim/step.js: one tick of the world.
//
// This is the FIXED TIME STEP. The world only ever moves forward by
// calling tick(), and each call moves it by exactly the same amount.
// Speed is not "bigger steps": at 10x the game calls tick() ten times
// as often. So fast and slow worlds are the SAME world, and a world
// with the screen off (the lab) is too.
//
// The order below is the order things happen in. It matters, and it is
// the first place to look when something seems a tick late.

import { world, DAY, SEASON_DAYS } from '../state.js';
import { tickClock, now } from './clock.js';
import { tickWeather } from './weather.js';
import { rebuildGrid } from './grid.js';
import { growClover, tendObjects } from './plants.js';
import { updateMoffs } from './moffs.js';
import { updateSnibs } from './snibs.js';
import { updateHooms } from './hooms.js';
import { sample, EVERY } from './stats.js';
import { checkBook } from './book.js';
import { fadeFeelings } from './social.js';
import { wanderersArrive } from './family.js';
import { tell, emit } from './chronicle.js';

export function tick() {
  world.tick++;
  tickClock();           // 1. what time is it? (everything below asks)
  tickWeather();         // 2. the sky
  rebuildGrid();         // 3. who is where (for "who is near me?")
  growClover();          // 4. plants: a slice of the map
  tendObjects();         //    and a slice of the things
  updateMoffs();         // 5. the moffs: needs, thinking, acting, walking
  updateSnibs();         // 6. the beetles
  updateHooms();         // 7. the gliders
  if (world.tick % EVERY === 0) sample();          // 8. count everything, for the graph
  if (world.tick % 40 === 0) checkBook();          // 9. anything new for the book?
  if (world.tick % DAY === 0) newDay();
  // 10. the hand's energy refills. It lives in the world (not the window)
  //     so it is saved, and so a replay of the same inputs spends it the same way.
  world.energy = min(world.maxEnergy, world.energy + ENERGY_PER_TICK);
}

// One energy every 25 ticks: about 48 a day, so the big powers (a star
// shower costs 30) are a treat and the small ones (a pet costs 2) are free.
export const ENERGY_PER_TICK = 0.04;

function newDay() {
  for (const m of world.moffs) fadeFeelings(m);
  wanderersArrive();
  if (now.day % SEASON_DAYS === 0) {
    tell(now.S.name + ' began.', 'world');
    if (now.season === 0 && world.moffs.length > 0) world.flags.winter = 1;
    emit('season', 0, 0, now.season);
  }
}

// Run many ticks at once (the lab and the tests use this).
export function run(ticks) {
  for (let i = 0; i < ticks; i++) tick();
}
`;

export const SAVELOAD = String.raw`
// sim/saveload.js: the whole world as one piece of text.
//
// Because EVERYTHING the simulation knows is inside the one "world"
// object (even the state of the random numbers), saving is nearly one
// line: turn the object into JSON. The two big grids are packed into
// strings first, so the save is small.
//
// Loading must leave the world EXACTLY as it was, so that it carries on
// as if nothing had happened. The test for that: save, run 2000 ticks
// and take a HASH (a fingerprint of the whole world); load, run 2000
// ticks, hash again. The two must match.

import { world, NCELL, meta, saveMeta } from '../state.js';
import { reindex } from './objects.js';
import { reindexMoffs } from './moffs.js';
import { forgetRegions, dirty } from './terrain.js';
import { forgetFields } from './paths.js';
import { tickClock } from './clock.js';
import { events } from './chronicle.js';

const HEX = '0123456789abcdef';

// a grid of numbers 0-255 as text, two letters per cell
function packGrid(grid) {
  let s = '';
  for (let i = 0; i < grid.length; i++) s += HEX[grid[i] >> 4] + HEX[grid[i] & 15];
  return s;
}
function unpackGrid(s) {
  const grid = new Uint8Array(s.length / 2);
  for (let i = 0; i < grid.length; i++) grid[i] = parseInt(s.substr(i * 2, 2), 16);
  return grid;
}

export function pack() {
  const copy = {};
  for (const k in world) copy[k] = k === 'terr' || k === 'clo' ? packGrid(world[k]) : world[k];
  return JSON.stringify(copy);
}

export function unpack(text) {
  const data = JSON.parse(text);
  for (const k in world) delete world[k];
  for (const k in data) world[k] = k === 'terr' || k === 'clo' ? unpackGrid(data[k]) : data[k];
  // things that are worked out FROM the world, not part of it, are rebuilt
  reindex();
  reindexMoffs();
  forgetRegions();
  forgetFields();
  tickClock();
  events.length = 0;
  for (let c = 0; c < NCELL; c++) dirty.add(c);        // repaint every cell
}

// A fingerprint: a number that changes if anything at all in the world
// changes. (This sum is called FNV-1a.) Two worlds with the same hash
// are, as near as makes no difference, the same world.
export function worldHash() {
  const text = pack();
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function saveWorld() {
  save('world', pack());
  meta.hasSave = true;
  saveMeta();
}
export function loadWorld() {
  const text = load('world', null);
  if (!text) return false;
  unpack(text);
  return true;
}
`;
