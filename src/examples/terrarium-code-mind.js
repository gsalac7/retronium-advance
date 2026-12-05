// =====================================================================
//  terrarium-code-mind.js: the game code of "Moffhollow", part 3
// ---------------------------------------------------------------------
//  How a moff decides and acts: needs, the spatial grid, flow-field
//  paths, walking, gathering options, scoring them (utility AI), and
//  running the chosen action as a list of steps.
// =====================================================================

export const NEEDS = String.raw`
// sim/needs.js: the six needs.
//
// A need is a number from 0 (desperate) to 1 (content) that drains with
// time. On its own the number is not enough: half-empty food matters
// more than half-empty curiosity, and an almost-empty need should shout.
// So each need has a CURVE that turns its level into an URGENCY:
//
//   urgency = weight * (1 - level) ^ power * (0.5 + trait)
//
//   level 1.0 -> 0             nothing to want
//   level 0.5 -> weight * 0.25 (power 2)   a nudge
//   level 0.1 -> weight * 0.81             nearly the full weight
//
// A bigger power keeps the need quiet for longer and then makes it rise
// steeply (warmth, power 3: fine, fine, fine, FREEZING). A power near 1
// is a steady background pull (wonder). The trait part is personality:
// a greedy moff feels the same hunger up to 1.5 times as strongly.

import { world, N, TR, STAGE } from '../state.js';
import { now } from './clock.js';
import needs from '../data/needs.json';

export const tune = {
  COMFORT: 0.44,        // air warmer than this warms a moff; colder chills it
  CHILL: 0.0042,        // how fast the air changes a moff's warmth
  SLEEP: 0.0036,        // rest gained per tick asleep in a burrow
  NAP: 0.0022,          // ... and asleep in the open
  STARVE: 1 / 900,      // health lost per tick with no food at all
  FREEZE: 1 / 700,      // ... and with no warmth at all
  HEAL: 1 / 2400,
  CRISIS: 0.12,         // below this, food and warmth count four times over
};

// One tick of getting hungrier, sleepier and so on.
export function decay(m) {
  const n = m.n, slow = m.asleep ? 0.35 : 1;        // a sleeping body needs less
  n[N.FOOD] -= needs[N.FOOD].decay * slow * (m.stage === STAGE.BABY ? 1.15 : 1);
  if (!m.asleep) n[N.REST] -= needs[N.REST].decay * (m.stage === STAGE.ELDER ? 1.3 : 1) * (now.night ? 1.3 : 1);
  n[N.COMPANY] -= needs[N.COMPANY].decay * slow;
  n[N.PLAY] -= needs[N.PLAY].decay * slow * (m.stage <= STAGE.YOUNG ? 1.3 : 1);
  n[N.WONDER] -= needs[N.WONDER].decay * slow;

  // Warmth has no fixed drain. It follows the AIR: in a burrow the air is
  // always mild, in the open it is the weather, and rain makes it worse.
  let air = m.in ? max(now.temp, 0.56) : now.temp - (world.wx.k === 'rain' || world.wx.k === 'snow' ? 0.1 : 0);
  const d = (air - tune.COMFORT) * tune.CHILL;
  n[N.WARM] += d > 0 ? d * 0.7 : d;

  for (let i = 0; i < 6; i++) n[i] = n[i] < 0 ? 0 : n[i] > 1 ? 1 : n[i];

  // health: an empty stomach or a frozen body wears it down; otherwise it mends
  if (n[N.FOOD] <= 0) { m.hp -= tune.STARVE; m.hurt = 'hunger'; }
  else if (n[N.WARM] <= 0) { m.hp -= tune.FREEZE; m.hurt = 'cold'; }
  else if (m.hp < 1 && n[N.FOOD] > 0.3) m.hp = min(1, m.hp + tune.HEAL);

  m.fear *= 0.992;
  // joy drifts toward how well things are going on the whole
  const well = (n[0] + n[1] + n[2] + n[3] + n[4] + n[5]) / 6;
  m.joy += (well - m.joy) * 0.003;
}

// The curve. This one function is where "how much does it WANT that?" lives.
export function urgency(m, i) {
  const d = needs[i];
  let level = m.n[i];
  // night makes everyone feel a bit more tired than they are, so the whole
  // hollow drifts to bed at dusk instead of dropping one by one at random
  if (i === N.REST && now.night) level = min(level, 0.5);
  let u = d.weight * (1 - level) ** d.power;
  if (d.trait >= 0) u *= 0.5 + m.tr[d.trait];
  // a need that is nearly EMPTY and can kill (food, warmth) drowns out everything else
  if (level < tune.CRISIS && (i === N.FOOD || i === N.WARM)) u *= 4;
  if (i === N.PLAY && m.stage <= STAGE.YOUNG) u *= 1.4;       // the young want to play
  return u;
}

// A mood is not stored: it is READ from the needs whenever it is wanted.
const LOW = ['hungry', 'sleepy', 'cold', 'lonely', 'bored', 'restless'];
export function moodOf(m) {
  if (m.fear > 0.4) return 'scared';
  let worst = 0;
  for (let i = 1; i < 6; i++) if (m.n[i] < m.n[worst]) worst = i;
  if (m.n[worst] < 0.25) return LOW[worst];
  if (m.joy > 0.72) return 'happy';
  if (m.joy < 0.32) return 'glum';
  return 'content';
}
export function worstNeed(m) {
  let worst = 0;
  for (let i = 1; i < 6; i++) if (m.n[i] < m.n[worst]) worst = i;
  return worst;
}
`;

export const GRID = String.raw`
// sim/grid.js: "who is near me?"
//
// Sixty moffs each asking "how far am I from every other moff?" is
// 60 x 60 = 3600 sums a tick. A SPATIAL GRID (also called a spatial
// hash) cuts that down: drop every moff into a bucket by position, and
// to find neighbours look only in the few buckets around you.
//
// Buckets are 32 pixels square. The lists are rebuilt from scratch each
// tick, which is simpler than keeping them up to date and costs almost
// nothing for this many creatures.

import { world, WPX, HPX } from '../state.js';

const B = 32;
const GW = WPX / B, GH = HPX / B;
const buckets = [];
for (let i = 0; i < GW * GH; i++) buckets.push([]);

export function rebuildGrid() {
  for (const b of buckets) b.length = 0;
  for (const m of world.moffs) {
    if (m.in || m.held) continue;        // tucked in a burrow or dangling from the hand: not "near" anyone
    const bx = clamp(flr(m.x / B), 0, GW - 1), by = clamp(flr(m.y / B), 0, GH - 1);
    buckets[bx + by * GW].push(m);
  }
}

// Fill "out" with every moff within r pixels of (x, y). Returns out.
export function near(x, y, r, out) {
  out.length = 0;
  const x0 = max(0, flr((x - r) / B)), x1 = min(GW - 1, flr((x + r) / B));
  const y0 = max(0, flr((y - r) / B)), y1 = min(GH - 1, flr((y + r) / B));
  const r2 = r * r;
  for (let by = y0; by <= y1; by++) for (let bx = x0; bx <= x1; bx++) {
    for (const m of buckets[bx + by * GW]) {
      const dx = m.x - x, dy = m.y - y;
      if (dx * dx + dy * dy <= r2) out.push(m);
    }
  }
  return out;
}

export function countNear(x, y, r) {
  return near(x, y, r, scratch).length;
}
const scratch = [];
`;

export const PATHS = String.raw`
// sim/paths.js: finding the way, for many walkers at once.
//
// Searching a path for every moff every time it sets off would be a lot
// of work, and most of them are going to the same few places: the good
// bush, the warm stone, home. So paths are stored the other way round.
//
// A FLOW FIELD belongs to a DESTINATION. It is one small number per
// cell: "from here, step this way". It is built by one flood outwards
// from the destination (a breadth-first search), and after that any
// number of moffs anywhere can follow it for the cost of one lookup.
//
// Fields are kept in a CACHE of the 40 most recently used, and thrown
// away when the ground changes (world.tver).

import { world, CELL, CW, CH, NCELL } from '../state.js';
import { cellOf, cellX, cellY, walkable, walkAt, nearestLand } from './terrain.js';

// the eight ways to step: four straight ones first, then the diagonals
export const DX = [1, 0, -1, 0, 1, -1, -1, 1];
export const DY = [0, 1, 0, -1, 1, 1, -1, -1];
const NONE = 255, HERE = 8;
const MAX_FIELDS = 40;

const fields = new Map();              // destination cell -> { dir, used }
let fieldsFor = -1;                    // the terrain version they were built for
const queue = new Int16Array(NCELL);
export const pathStats = { built: 0, asked: 0 };

function build(target) {
  const dir = new Uint8Array(NCELL).fill(NONE);
  dir[target] = HERE;
  let head = 0, tail = 0;
  queue[tail++] = target;
  while (head < tail) {
    const c = queue[head++], x = c % CW, y = (c - x) / CW;
    for (let d = 0; d < 8; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= CW || ny >= CH) continue;
      const n = nx + ny * CW;
      if (dir[n] !== NONE || !walkable(n)) continue;
      // no cutting corners: a diagonal step needs both of its sides open
      if (d >= 4 && (!walkable(x + DX[d] + y * CW) || !walkable(x + ny * CW))) continue;
      // n was reached by stepping d from c, so to get to c it steps the opposite way
      dir[n] = d < 4 ? (d + 2) & 3 : 4 + ((d - 4 + 2) & 3);
      queue[tail++] = n;
    }
  }
  pathStats.built++;
  return dir;
}

// A new or loaded world may have the same terrain version number as the
// old one, so the cache must be emptied by hand (worldgen and saveload do).
export function forgetFields() { fields.clear(); fieldsFor = -1; }

export function fieldTo(target) {
  if (fieldsFor !== world.tver) { fields.clear(); fieldsFor = world.tver; }
  pathStats.asked++;
  let f = fields.get(target);
  if (!f) {
    if (fields.size >= MAX_FIELDS) {
      // forget the field nobody has used for longest
      let oldest = -1, when = Infinity;
      for (const [cell, fld] of fields) if (fld.used < when) { when = fld.used; oldest = cell; }
      fields.delete(oldest);
    }
    f = { dir: build(target), used: 0 };
    fields.set(target, f);
  }
  f.used = world.tick;
  return f.dir;
}

// Move m one step of "speed" pixels toward (tx, ty) along the flow field.
// Returns false when there is no way there.
export function walkToward(m, tx, ty, speed) {
  const c = cellOf(m.x, m.y);
  let tc = cellOf(tx, ty);
  if (!walkable(tc)) { tc = nearestLand(tx, ty); tx = cellX(tc); ty = cellY(tc); }
  let gx = tx, gy = ty;
  if (c !== tc) {
    const d = fieldTo(tc)[c];
    if (d === NONE) return false;
    // aim for the middle of the next cell, or straight at the spot once it is next door
    const nc = c + DX[d] + DY[d] * CW;
    if (nc !== tc) { gx = cellX(nc); gy = cellY(nc); }
  }
  const dx = gx - m.x, dy = gy - m.y, len = sqrt(dx * dx + dy * dy);
  if (len > 0.01) {
    const s = min(speed, len), nx = m.x + dx / len * s, ny = m.y + dy / len * s;
    if (walkAt(nx, ny)) { m.x = nx; m.y = ny; }
    else if (walkAt(nx, m.y)) m.x = nx;            // slide along the bank
    else if (walkAt(m.x, ny)) m.y = ny;
    if (abs(dx) > 0.3) m.face = dx > 0 ? 1 : -1;
  }
  return true;
}
`;

export const MOVE = String.raw`
// sim/move.js: walking about without standing on each other.

import { world, STAGE, CELL, WPX, HPX } from '../state.js';
import { walkToward } from './paths.js';
import { walkAt, nearestLand, cellX, cellY } from './terrain.js';
import { near } from './grid.js';
import { emit } from './chronicle.js';

const SPEED = [1.0, 1.4, 1.3, 0.85];       // pixels per tick: baby, youngster, grown, elder
const PERSONAL = 9;                        // moffs closer than this shuffle apart
const around = [];

export function speedOf(m) {
  return SPEED[m.stage] * (m.fear > 0.4 ? 1.5 : 1) * (world.wx.k === 'snow' ? 0.88 : 1);
}

export function moveTo(m, x, y) {
  return walkToward(m, x, y, speedOf(m));
}

// SEPARATION: a small push away from anyone too close. It is the gentlest
// of the "steering behaviours", and enough to stop a crowd at one bush
// from melting into a single moff.
export function separate(m) {
  near(m.x, m.y, PERSONAL, around);
  for (const o of around) {
    if (o === m) continue;
    let dx = m.x - o.x, dy = m.y - o.y;
    const d = sqrt(dx * dx + dy * dy);
    if (d < 0.01) { dx = (m.id < o.id ? 1 : -1); dy = 0; }      // exactly on top: lower id goes right
    const push = (PERSONAL - d) / PERSONAL * 0.4, len = d < 0.01 ? 1 : d;
    const nx = m.x + dx / len * push, ny = m.y + dy / len * push;
    if (walkAt(nx, ny)) { m.x = nx; m.y = ny; }
  }
}

// The ground can change under a moff (the player paints a pond, or drops
// it in one). It hops to the nearest bank with a splash.
export function rescue(m) {
  if (walkAt(m.x, m.y)) return;
  const c = nearestLand(clamp(m.x, 0, WPX - 1), clamp(m.y, 0, HPX - 1));
  emit('splash', m.x, m.y);
  m.x = cellX(c);
  m.y = cellY(c);
  m.fear = max(m.fear, 0.3);
}
`;

export const OPTIONS = String.raw`
// sim/options.js: everything a moff could do right now.
//
// gather(m) makes a list of OPTIONS. An option is small:
//
//   a      which action (a key of data/actions.json)
//   key    what makes it this one and not another ("eat:41")
//   o, w   the thing or the moff it is aimed at (ids; 0 = none)
//   x, y   where
//   g      what it gives: six numbers, one per need
//   mult   a multiplier for liking, fear, habit...
//   base   a flat extra, for emergencies
//
// Options come from four places: THINGS (they advertise their offers),
// the GROUND (clover, the pond's edge), OTHER MOFFS, and the moff ITSELF.
// Nothing here chooses. That is brain.js's job.

import { world, CELL, CW, CH, N, TR, STAGE } from '../state.js';
import { rand, randi } from '../rng.js';
import { now } from './clock.js';
import { cellOf, cellX, cellY, walkable, region, byWater } from './terrain.js';
import { kinds, offered, obj } from './objects.js';
import { near } from './grid.js';
import { relOf, met } from './social.js';
import { canCourt, canNest } from './family.js';
import { moff } from './moffs.js';

const SIGHT = 14 * CELL;                   // how far a moff knows about things
const G = (food, rest, warm, company, play, wonder) => [food, rest, warm, company, play, wonder];
const GRAZE = G(0.2, 0, 0, 0, 0, 0), PADDLE = G(0, 0, -0.2, 0, 0.32, 0.05);
const WANDER = G(0, 0, 0, 0, 0.02, 0.14), EXPLORE = G(0, -0.04, 0, 0, 0.05, 0.45), NAP = G(0, 0.3, 0, 0, 0, 0);
const CHAT = G(0, 0, 0, 0.3, 0.03, 0.03), TAG = G(0, -0.03, 0.03, 0.12, 0.36, 0), CUDDLE = G(0, 0.04, 0.28, 0.25, 0, 0);
const COURT = G(0, 0, 0, 0.5, 0.1, 0), TEASE = G(0, 0, 0, 0.05, 0.22, 0), TEND = G(0, 0, 0, 0.35, 0, 0);
const LISTEN = G(0, 0, 0, 0.15, 0, 0.32), NEST = G(0, 0, 0, 0.5, 0, 0), WATCH = G(0, 0, 0, 0, 0.1, 0.5);
const NONE = G(0, 0, 0, 0, 0, 0), SHOO = G(0, 0, 0, 0, 0.1, 0.2);

const around = [];

function opt(out, a, key, o, w, x, y, g, mult, base) {
  out.push({ a, key, o, w, x, y, g, mult, base: base || 0, score: 0 });
}

export function gather(m) {
  const out = [];
  const here = cellOf(m.x, m.y), land = region(here);

  // ---- 1. things advertise ----
  for (const o of world.objs) {
    const kind = kinds[o.k];
    if (!kind.offers.length || abs(o.x - m.x) > SIGHT || abs(o.y - m.y) > SIGHT) continue;
    if (region(cellOf(o.x, o.y)) !== land) continue;            // across the water: forget it
    for (const of of kind.offers) {
      const mine = m.act && m.act.o === o.id && m.act.using;    // already at it: my place is kept
      if (!mine && !offered(o, of)) continue;
      let mult = 1;
      // a frightening thing: shy moffs keep away until somebody braver has shown it is safe
      if (of.risk) mult *= clamp(1 - (o.risk ?? of.risk) * (1.3 - m.tr[TR.BRAVE] * 1.3), 0, 1);
      if (of.risk && m.stage === STAGE.BABY) continue;
      if (o.k === 'burrow') mult *= m.home === o.id ? 1.5 : 0.75;      // there is no bed like your own
      opt(out, of.act, of.act + ':' + o.id, o.id, 0, o.x, o.y, of.g, mult);
    }
  }

  // ---- 2. the ground ----
  ground(m, here, land, out);

  // ---- 3. each other ----
  near(m.x, m.y, 100, around);
  let seen = 0;
  for (const o of around) {
    if (o === m || o.asleep) continue;
    if (++seen > 7) break;               // nobody keeps track of a whole crowd
    social(m, o, out);
  }

  // ---- 4. itself ----
  const p = pointNear(here, land, 4);
  if (p >= 0) opt(out, 'wander', 'wander', 0, 0, cellX(p) + randi(9) - 4, cellY(p) + randi(9) - 4, WANDER, 1, 0.012);
  if (m.stage !== STAGE.BABY && !now.night) {
    const far = pointNear(here, land, 10);
    // the walk IS the point of exploring, so it is not marked down for being far away: hence the big multiplier
    if (far >= 0) opt(out, 'explore', 'explore', 0, 0, cellX(far), cellY(far), EXPLORE, 0.8 + m.tr[TR.CURIOUS] * 0.8 + m.tr[TR.BRAVE] * 0.3);
  }
  opt(out, 'nap', 'nap', 0, 0, m.x, m.y, NAP, now.night ? 0.7 : 0.5);
  if (world.wx.met > 0 && m.stage !== STAGE.BABY) opt(out, 'skywatch', 'skywatch', 0, 0, m.x, m.y, WATCH, 1.5);
  if (canNest(m)) { const h = obj(m.home); opt(out, 'nest', 'nest', h.id, 0, h.x, h.y, NEST, 1, 0.5); }
  if (m.fear > 0.3) flee(m, here, land, out);
  shoo(m, out);
  return out;
}

function ground(m, here, land, out) {
  const x0 = here % CW, y0 = flr(here / CW);
  let best = -1, bestV = 0, shore = -1, shoreD = 99;
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const x = x0 + dx, y = y0 + dy;
    if (x < 0 || y < 0 || x >= CW || y >= CH) continue;
    const c = x + y * CW;
    if (region(c) !== land) continue;
    const d = abs(dx) + abs(dy);
    const v = world.clo[c] / (2 + d);            // lush and close beats lusher and far
    if (world.clo[c] >= 45 && v > bestV) { best = c; bestV = v; }
    if (d < shoreD && byWater(c)) { shore = c; shoreD = d; }
  }
  if (best >= 0) opt(out, 'graze', 'graze:' + best, 0, 0, cellX(best), cellY(best), GRAZE, 1);
  if (shore >= 0 && m.stage !== STAGE.BABY && !now.night) opt(out, 'paddle', 'paddle', 0, 0, cellX(shore), cellY(shore), PADDLE, 1);
}

// What one moff can do WITH another. The other moff is a smart object too.
function social(m, o, out) {
  const v = relOf(m, o.id);
  // strangers are harder to walk up to, unless you are friendly or bold
  const shy = met(m, o.id) ? 1 : 0.4 + m.tr[TR.FRIENDLY] * 0.5 + m.tr[TR.BRAVE] * 0.2;
  const mine = o.stage === STAGE.BABY && (o.pa === m.id || o.pb === m.id);
  if (mine && o.n[N.FOOD] < 0.6) opt(out, 'tend', 'tend:' + o.id, 0, o.id, o.x, o.y, TEND, 1.4 + (1 - o.n[N.FOOD]));
  if (v > -0.5) opt(out, 'chat', 'chat:' + o.id, 0, o.id, o.x, o.y, CHAT, (1 + v * 0.6) * shy);
  if (m.stage !== STAGE.ELDER && o.stage !== STAGE.ELDER && v > -0.3) {
    opt(out, 'tag', 'tag:' + o.id, 0, o.id, o.x, o.y, TAG, (1 + v * 0.5) * shy);
  }
  if (v > 0.35) opt(out, 'cuddle', 'cuddle:' + o.id, 0, o.id, o.x, o.y, CUDDLE, 1 + v * 0.5);
  if (canCourt(m, o)) opt(out, 'court', 'court:' + o.id, 0, o.id, o.x, o.y, COURT, 1.3);
  if (m.stage >= STAGE.YOUNG && o.stage >= STAGE.YOUNG && (v < -0.3 || (m.joy < 0.3 && m.tr[TR.BRAVE] > 0.55))) {
    opt(out, 'tease', 'tease:' + o.id, 0, o.id, o.x, o.y, TEASE, (1.2 - m.tr[TR.FRIENDLY]) * (v < -0.3 ? 1.3 : 0.6));
  }
  if (o.stage === STAGE.ELDER && m.stage <= STAGE.YOUNG) opt(out, 'listen', 'listen:' + o.id, 0, o.id, o.x, o.y, LISTEN, 1);
}

// A random dry cell about r cells away that can be walked to, or -1.
function pointNear(here, land, r) {
  const x0 = here % CW, y0 = flr(here / CW);
  for (let tries = 0; tries < 6; tries++) {
    const x = x0 + randi(r * 2 + 1) - r, y = y0 + randi(r * 2 + 1) - r;
    if (x < 0 || y < 0 || x >= CW || y >= CH) continue;
    const c = x + y * CW;
    if (walkable(c) && region(c) === land && (r < 6 || max(abs(x - x0), abs(y - y0)) > r / 2)) return c;
  }
  return -1;
}

// Fear is not a seventh need. It is an option with a big flat score, which
// shows the general trick: an EMERGENCY is just something that outbids the rest.
function flee(m, here, land, out) {
  const home = m.home ? obj(m.home) : null;
  let x, y;
  if (home && region(cellOf(home.x, home.y)) === land && dist(m.x, m.y, home.x, home.y) < 200) { x = home.x; y = home.y; }
  else {
    // straight away from whatever it was
    const a = atan2(m.y - m.fy, m.x - m.fx), p = cellOf(m.x + cos(a) * 90, m.y + sin(a) * 90);
    if (!walkable(p) || region(p) !== land) return;
    x = cellX(p); y = cellY(p);
  }
  opt(out, 'flee', 'flee', 0, 0, x, y, NONE, 1, m.fear * 3 * (1.5 - m.tr[TR.BRAVE]));
}

// A brave, grown moff may run AT a hunting hoom instead.
function shoo(m, out) {
  if (m.stage < STAGE.ADULT || m.tr[TR.BRAVE] < 0.6) return;
  for (const h of world.hooms) {
    if (h.mode !== 'hunt' && h.mode !== 'stalk') continue;
    if (dist(m.x, m.y, h.x, h.y) < 90) opt(out, 'shoo', 'shoo', 0, 0, h.x, h.y, SHOO, 1, m.tr[TR.BRAVE] * 1.2);
  }
}
`;

export const BRAIN = String.raw`
// sim/brain.js: choosing. This is UTILITY AI, and it is the whole of it.
//
// For every option, add up over the six needs:
//
//   score = SUM( urgency of the need * how much the option would fill it )
//
// then make it worth less the further away it is, tilt it by liking or
// fear, and give a small bonus for carrying on with what you are doing:
//
//   score = score * mult / (1 + distance / REACH)  + base
//   score = score * COMMIT          if it is what I am already doing
//
// "How much it would fill it" is capped at what is MISSING: a meal worth
// 0.36 is only worth 0.1 to a moff whose food is at 0.9. That one cap is
// why a full moff ignores a bush it is standing next to.
//
// Then pick. Always taking the top score makes every moff a robot and
// sends ten of them to the same berry. So: take the best three, and roll
// a weighted die, each weighted by its score squared. The best usually
// wins, a close second often does, a poor third hardly ever.

import { world, debug, N } from '../state.js';
import { weighted } from '../rng.js';
import { urgency } from './needs.js';
import { gather } from './options.js';
import { startAction, endAction, canInterrupt } from './actions.js';

export const tune = {
  REACH: 150,        // pixels at which an option is worth half
  COMMIT: 1.25,      // bonus for what I am already doing (stops dithering)
  TOP: 3,            // choose among this many of the best
  POWER: 2,          // weights are score ^ POWER: higher = more predictable
  SWITCH: 1.6,       // something else must beat the current action by this much to interrupt it
};

const urg = [0, 0, 0, 0, 0, 0];

function scoreOf(m, op) {
  let s = 0;
  for (let i = 0; i < 6; i++) {
    const g = op.g[i];
    if (g === 0) continue;
    // a gain is capped at what is missing; a cost (minus) counts in full
    s += urg[i] * (g > 0 ? min(g, 1 - m.n[i]) : g);
  }
  s = s * op.mult / (1 + dist(m.x, m.y, op.x, op.y) / tune.REACH) + op.base;
  if (m.act && m.act.key === op.key) s *= tune.COMMIT;
  return s > 0 ? s : 0;
}

// Score everything; return the options sorted best first.
function rank(m) {
  for (let i = 0; i < 6; i++) urg[i] = urgency(m, i);
  const opts = gather(m);
  for (const op of opts) op.score = scoreOf(m, op);
  opts.sort((a, b) => b.score - a.score);
  return opts;
}

// Nothing to do: choose something.
export function think(m) {
  const opts = rank(m);
  const top = [];
  for (let i = 0; i < opts.length && i < tune.TOP; i++) if (opts[i].score > 0) top.push(opts[i].score ** tune.POWER);
  if (!top.length) return;
  const pick = opts[weighted(top)];
  if (debug.id === m.id) jot(m, opts, pick, top);
  startAction(m, pick);
}

// Busy, but is something now much more pressing? Uses the very same
// scores, so "interrupting" needs no special rules: a starving moff
// leaves a game of tag because eating now outbids it 1.6 to 1.
export function reconsider(m) {
  if (!canInterrupt(m)) return;
  const opts = rank(m), best = opts[0];
  if (!best || best.key === m.act.key) return;
  let mine = 0;
  for (const op of opts) if (op.key === m.act.key) { mine = op.score; break; }
  const bar = max(mine, 0.03) * tune.SWITCH * (m.asleep ? 1.25 : 1);     // sleepers are hard to rouse
  if (best.score > bar) {
    if (debug.id === m.id) jot(m, opts, best, null);
    endAction(m);
    startAction(m, best);
  }
}

// Write the reasoning down for the brain view (view/brainview.js).
function jot(m, opts, pick, top) {
  let total = 0;
  if (top) for (const w of top) total += w;
  debug.tick = world.tick;
  debug.urg = urg.slice();
  debug.opts = opts.slice(0, 7).map((op, i) => ({
    a: op.a, key: op.key, w: op.w, score: op.score, g: op.g, far: dist(m.x, m.y, op.x, op.y), x: op.x, y: op.y,
    share: top && i < top.length ? top[i] / total : 0, picked: op === pick,
  }));
  debug.why = top ? 'chose' : 'dropped everything for';
}
`;

export const ACTIONS = String.raw`
// sim/actions.js: doing the thing that was chosen.
//
// An action is a LIST OF STEPS from data/actions.json, for example
//
//   eat:  go -> do "eat" for 46 ticks -> fx "takeFruit" -> gain
//
// m.act remembers which action, which step (s) and how long that step
// has been running (t). Each tick runAction() runs the current step's
// VERB. A verb either waits, moves on to the next step, or gives up.
// It is a tiny state machine whose states are written as data.

import { world, N, STAGE } from '../state.js';
import { rand, chance } from '../rng.js';
import { now } from './clock.js';
import { obj, kinds, offered } from './objects.js';
import { moveTo } from './move.js';
import { moff } from './moffs.js';
import { relOf, bump } from './social.js';
import { effects } from './effects.js';
import { tune as needTune } from './needs.js';
import { emit } from './chronicle.js';
import actions from '../data/actions.json';

export function startAction(m, op) {
  m.act = { a: op.a, key: op.key, o: op.o || 0, w: op.w || 0, x: op.x, y: op.y, g: op.g, s: 0, t: 0, sc: op.score, using: false, sure: !!op.sure };
  m.stuck = 0;
}

// Stop, tidily: give back the place at the object, come out of the burrow,
// let go of a partner. EVERY way an action can end comes through here.
export function endAction(m) {
  const a = m.act;
  if (!a) return;
  if (a.using) { const o = obj(a.o); if (o && o.n > 0) o.n--; }
  if (m.in) { const b = obj(m.in); if (b) { m.x = b.x; m.y = b.y + 5; } m.in = 0; }
  m.asleep = false;
  m.act = null;
  m.pose = 'idle';
  m.think = world.tick + 1;
}

// May the brain pull this moff off what it is doing?
export function canInterrupt(m) {
  const a = m.act;
  if (!a || a.a === 'join' || a.a === 'flee') return false;
  const verb = actions[a.a].steps[a.s]?.[0];
  return verb === 'go' || verb === 'rest' || (verb === 'do' && !a.w);
}

function next(a) { a.s++; a.t = 0; }

const VERBS = {
  // walk to the target, which may be moving, or may be gone when we get there
  go(m, a) {
    let reach = 5;
    if (a.w) {
      const p = moff(a.w);
      if (!p || p.in || p.held) return endAction(m);
      a.x = p.x; a.y = p.y; reach = 13;
    } else if (a.o) {
      if (!obj(a.o)) return endAction(m);
      reach = 9;
    }
    if (dist(m.x, m.y, a.x, a.y) <= reach) {
      if (a.o) {
        const o = obj(a.o), of = kinds[o.k].offers.find((f) => f.act === a.a);
        if (of) {
          if (!offered(o, of)) { tooLate(m, o); return endAction(m); }
          o.n++;                       // take a place at it
          a.using = true;
        }
      }
      return next(a);
    }
    m.pose = 'walk';
    if (!moveTo(m, a.x, a.y)) m.stuck++;
    if (++a.t > 600 || m.stuck > 20) endAction(m);        // it was further than it looked
  },

  // ask the other moff to join in
  ask(m, a) {
    const p = moff(a.w);
    if (!p || p.in || p.held || p.asleep) return endAction(m);
    if (p.act && (p.act.a === 'join' || p.act.a === 'flee' || (p.act.w && isDoing(p)))) return endAction(m);   // busy: no hard feelings
    if (!a.sure && min(p.n[N.FOOD], p.n[N.REST], p.n[N.WARM]) < 0.3) return endAction(m);          // it has troubles of its own
    // more likely to say yes to a friend, and when it wants company itself
    const yes = a.sure || chance(clamp(0.55 + relOf(p, m.id) * 0.5 + (1 - p.n[N.COMPANY]) * 0.3 - (p.act && p.act.sc > 0.5 ? 0.25 : 0), 0.05, 0.97));
    if (!yes) {
      bump(m, p, -0.04);
      emit('huff', m.x, m.y);
      return endAction(m);
    }
    const step = actions[a.a].steps[a.s + 1];
    endAction(p);
    p.act = { a: 'join', key: 'join', o: 0, w: m.id, x: p.x, y: p.y, g: a.g, s: 0, t: 0, sc: 1, using: false, pose: step[1] };
    m.face = p.x > m.x ? 1 : -1;
    p.face = -m.face;
    a.asked = true;
    next(a);
  },

  // stay put and play an animation for a while
  do(m, a, step) {
    m.pose = a.pose || step[1];
    a.t++;
    if (a.a === 'join') {
      // a joiner does not count the time: it waits for the one who asked to finish (see gain)
      const p = moff(a.w);
      if (!p || !p.act || p.act.w !== m.id || p.act.a === 'join' || a.t > step[2]) endAction(m);
      return;
    }
    if (a.w) {
      // the two of us are in this together: if the other one has gone, stop
      const p = moff(a.w);
      const joined = p && p.act && p.act.a === 'join' && p.act.w === m.id;
      if (!p || (a.asked && !joined) || dist(m.x, m.y, p.x, p.y) > 48) return endAction(m);
    }
    if (a.t >= step[2]) next(a);
  },

  // something happens to the world (see effects.js). It can refuse.
  fx(m, a, step) {
    if (effects[step[1]](m, a) === false) return endAction(m);
    next(a);
  },

  // collect the reward, and share it with a partner
  gain(m, a) {
    collect(m, a.g);
    m.did = a.a;
    if (a.w) {
      const p = moff(a.w);
      if (p && p.act && p.act.a === 'join' && p.act.w === m.id) { collect(p, a.g); p.did = a.a; endAction(p); }
    }
    next(a);
  },

  // sleep until rested (and, in a burrow, until morning)
  rest(m, a) {
    m.asleep = true;
    m.pose = 'sleep';
    m.n[N.REST] = min(1, m.n[N.REST] + (m.in ? needTune.SLEEP : needTune.NAP));
    a.t++;
    // in a burrow: until rested, and morning, and warmed through (a burrow is also a shelter)
    const done = m.in ? m.n[N.REST] >= 0.99 && !now.night && (m.n[N.WARM] > 0.7 || a.t > 400) : m.n[N.REST] >= 0.8 || a.t > 280;
    if (done) next(a);
  },
};

function isDoing(p) { return actions[p.act.a].steps[p.act.s]?.[0] === 'do'; }

function collect(m, g) {
  for (let i = 0; i < 6; i++) m.n[i] = clamp(m.n[i] + g[i], 0, 1);
  m.joy = min(1, m.joy + 0.03);
}

// Arrived, and the last berry has just gone. A small grudge against whoever
// is there: this is where squabbles over food come from, with no rule for it.
function tooLate(m, o) {
  for (const other of world.moffs) {
    if (other !== m && other.act && other.act.o === o.id && other.act.using) {
      bump(m, other, -0.07);
      emit('huff', m.x, m.y);
      return;
    }
  }
}

export function runAction(m) {
  const a = m.act, step = actions[a.a].steps[a.s];
  if (!step) return endAction(m);              // ran off the end of the list: finished
  VERBS[step[0]](m, a, step);
}
`;

export const EFFECTS = String.raw`
// sim/effects.js: what the "fx" words in data/actions.json DO.
//
// Each word is one small function that changes the world. A step list
// names the word; this table holds the code. To invent a new kind of
// action you usually need a new row of data and, at most, one new word.
// Returning false means "it could not be done": the action stops.

import { world, N, TR, STAGE, DAY, CELL, TERR } from '../state.js';
import { rand, randi, chance } from '../rng.js';
import { obj, addObj, objInCell, countKind } from './objects.js';
import { cellOf, cellX, cellY, walkable } from './terrain.js';
import { cropClover, tune as plantTune } from './plants.js';
import { moff } from './moffs.js';
import { relOf, bump, rel } from './social.js';
import { pairUp, layEgg } from './family.js';
import { tell, note, emit } from './chronicle.js';
import { near } from './grid.js';
import { spotNear } from './worldgen.js';

const around = [];
const SEED_CARRY = 0.07;        // chance that eating a berry plants a sapling nearby

export const effects = {
  takeFruit(m, a) {
    const o = obj(a.o);
    if (!o || o.f <= 0) return false;
    o.f--;
    emit('munch', o.x, o.y);
    // Now and then a seed is carried off and dropped: moffs plant the bushes they
    // eat from. Without this line a crowd of moffs eats every berry, no bush ever
    // seeds, and the groves die of old age.
    if (chance(SEED_CARRY) && countKind('bush') + countKind('sapling') < plantTune.MAX_BUSHES) {
      const c = spotNear(cellOf(m.x, m.y), 3);
      if (c >= 0 && world.terr[c] !== TERR.SAND && world.terr[c] !== TERR.ROCK) addObj('sapling', cellX(c), cellY(c));
    }
  },

  useUp(m, a) {
    const o = obj(a.o);
    if (!o) return false;
    if (o.uses !== undefined) o.uses--;
    emit(o.k === 'toy' ? 'boing' : 'munch', o.x, o.y);
  },

  crop(m, a) {
    if (cropClover(cellOf(a.x, a.y), 40) < 20) return false;      // somebody ate it first
    emit('munch', m.x, m.y);
  },

  splash(m) { emit('splash', m.x, m.y); },

  // into the burrow: out of the weather and out of sight
  tuckIn(m, a) {
    const o = obj(a.o);
    if (!o) return false;
    m.in = o.id;
    if (!m.home || !obj(m.home)) { m.home = o.id; note(m, 'Moved into a burrow.'); }
  },
  wake(m) { emit('wake', m.x, m.y); },

  // the end of a chat, a game of tag or a cuddle: did it go well?
  bond(m, a) {
    const p = moff(a.w);
    if (!p) return false;
    // moffs who are alike get on more easily; so do moffs in a good mood
    let apart = 0;
    for (let i = 0; i < 6; i++) apart += abs(m.tr[i] - p.tr[i]);
    const well = chance(0.6 + (1 - apart / 6) * 0.3 + (m.joy + p.joy - 1) * 0.25);
    if (well) {
      bump(m, p, a.a === 'chat' ? 0.1 : 0.13);
      emit(a.a === 'cuddle' ? 'heart' : 'note', (m.x + p.x) / 2, m.y - 8);
    } else {
      bump(m, p, -0.1);
      m.joy -= 0.05; p.joy -= 0.05;
      world.count.squabbles++;
      emit('huff', (m.x + p.x) / 2, m.y - 8);
    }
  },

  squabble(m, a) {
    const p = moff(a.w);
    if (!p) return false;
    bump(m, p, -0.12);
    p.joy = max(0, p.joy - 0.1);
    if (p.tr[TR.BRAVE] < 0.4) { p.fear = max(p.fear, 0.45); p.fx = m.x; p.fy = m.y; }
    world.count.squabbles++;
    emit('huff', p.x, p.y - 8);
  },

  court(m, a) {
    const p = moff(a.w);
    if (!p) return false;
    const r = rel(m, p.id);
    r.c = (r.c || 0) + 1;
    bump(m, p, 0.08);
    emit('heart', (m.x + p.x) / 2, m.y - 10);
    if (relOf(p, m.id) > 0.5) pairUp(m, p);
  },

  // a parent shares its lunch
  feed(m, a) {
    const p = moff(a.w);
    if (!p) return false;
    p.n[N.FOOD] = min(1, p.n[N.FOOD] + 0.32);
    m.n[N.FOOD] = max(0, m.n[N.FOOD] - 0.08);
    bump(m, p, 0.03);
    emit('heart', p.x, p.y - 8);
  },

  layEgg(m) { return layEgg(m); },

  // The Hum. Nobody knows what it does until somebody tries.
  poke(m, a) {
    const o = obj(a.o);
    if (!o) return false;
    o.pokes = (o.pokes || 0) + 1;
    if (!world.flags.poke) { world.flags.poke = 1; tell(m.name + ' dared to poke the Hum.', 'brave', m.id); }
    if (o.pokes === 1) note(m, 'Was the first to poke the Hum.');
    const roll = randi(4);
    if (roll === 3 && o.pokes > 1) {
      // it honks. Everyone nearby jumps, and it seems dangerous again.
      o.risk = min(1, o.risk + 0.25);
      for (const n of near(o.x, o.y, 60, around)) { n.fear = max(n.fear, 0.7 - n.tr[TR.BRAVE] * 0.4); n.fx = o.x; n.fy = o.y; }
      emit('honk', o.x, o.y);
      return;
    }
    // it sings. Each safe poke makes it less frightening to the watchers.
    o.risk = max(0.05, o.risk - 0.25);
    for (const n of near(o.x, o.y, 70, around)) { n.joy = min(1, n.joy + 0.15); n.n[N.PLAY] = min(1, n.n[N.PLAY] + 0.15); }
    if (roll === 1) { const c = spotNear(cellOf(o.x, o.y), 2); if (c >= 0) addObj('flower', cellX(c), cellY(c)); }
    if (roll === 2) { const c = spotNear(cellOf(o.x, o.y), 2); if (c >= 0) addObj('toy', cellX(c), cellY(c)); }
    emit('sing', o.x, o.y);
  },

  stars() { world.flags.stars = 1; },

  // run at the hoom, flapping
  shoo(m) {
    let hit = false;
    for (const h of world.hooms) {
      if (dist(m.x, m.y, h.x, h.y) < 40) { h.scared = 400; h.mode = 'flee'; hit = true; }
    }
    if (!hit) return false;
    m.joy = min(1, m.joy + 0.2);
    world.flags.shoo = 1;
    note(m, 'Chased a hoom away.');
    tell(m.name + ' chased a hoom away.', 'brave', m.id);
    emit('huff', m.x, m.y - 8);
  },
};
`;
