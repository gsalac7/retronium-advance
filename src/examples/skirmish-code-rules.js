// =====================================================================
//  skirmish-code-rules.js: the RULES of "Reedmarch"
// ---------------------------------------------------------------------
//  Everything here is the game as a board game: the board, the units,
//  how far they walk, who can hit whom and for how much, and whose turn
//  it is. None of it draws anything or waits for anything. A whole battle
//  can be played by calling these functions in a loop, which is exactly
//  what the tests do. Each constant is one file of the finished project
//  (String.raw keeps every character as typed; no backticks inside).
// =====================================================================

export const RNG = String.raw`
// rng.js: dice you can throw again.
//
// rnd() is different every time, which is wrong for a tactics game: you
// could not rewind a turn, replay a battle to find a bug, or test that
// the computer always finishes. These dice are a SEEDED generator: a
// little sum that turns one number into the next. The whole state of the
// dice is the one number dice.s, so saving that number saves the future.
//
// (The sum is called mulberry32. The odd-looking steps stir the bits.)

export const dice = { s: 1 };

export function seedDice(n) {
  dice.s = n >>> 0;
}

// a number from 0 up to (not including) 1
export function roll() {
  dice.s = (dice.s + 0x6D2B79F5) >>> 0;
  let x = dice.s;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

// a whole number from 0 to 99: "did a 70% blow land?" is d100() < 70
export function d100() {
  return flr(roll() * 100);
}

// Stir two numbers into a new seed, so chapter 3 of campaign 77 always
// gets the same dice whatever happened in chapters 1 and 2.
export function mix(a, b) {
  let x = (a ^ Math.imul(b + 0x9E3779B9, 0x85EBCA6B)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45D9F3B) >>> 0;
  return (x ^ (x >>> 13)) >>> 0;
}
`;

export const BOARD = String.raw`
// battle/board.js: the board, and the questions everyone asks about it.
//
// B is the whole battle as plain data: numbers, text and lists. That is
// deliberate. Because nothing in it is a function or a picture, the whole
// battle can be copied with JSON (battle/phase.js does it to rewind a
// turn and to save the game).
//
// A square is usually named by ONE number, i = y * width + x, so that a
// list can hold something for every square: B.land[i], B.occ[i], B.vis[i].

import TERRAIN from '../data/terrain.json';

export const B = {
  chapter: 0, w: 0, h: 0,
  goal: 'rout', target: -1, limit: 10, fog: false,
  turn: 1, side: 'you', over: null,     // over: null, or { win, why }
  units: [], bag: {},
  rewinds: 0, foeHp: 0, foeHit: 0, xpMul: 1, nextId: 1,
  // worked out from the rest (never saved):
  land: [],      // the terrain record under every square
  occ: [],       // which unit stands on every square, or null
  vis: [],       // can your side see this square right now? (all true without fog)
};

const BY_LETTER = {};
for (const t of TERRAIN) BY_LETTER[t.ch] = t;

export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function paintLand(rows) {
  B.w = rows[0].length;
  B.h = rows.length;
  B.land = [];
  for (const row of rows) for (const ch of row) B.land.push(BY_LETTER[ch] || BY_LETTER['.']);
}

export function inside(x, y) { return x >= 0 && y >= 0 && x < B.w && y < B.h; }
export function at(x, y) { return y * B.w + x; }
export function spot(u) { return u.y * B.w + u.x; }
export function landAt(x, y) { return B.land[y * B.w + x]; }

// Movement points to step onto square i. 0 means "cannot".
export function costOf(kind, i) { return B.land[i].cost[kind]; }

export function unitAt(x, y) { return inside(x, y) ? B.occ[y * B.w + x] : null; }

// B.occ is only a quick way to ask "who is here?". The truth is each
// unit's own x and y, so occ can always be rebuilt from the units.
export function refreshOcc() {
  B.occ = new Array(B.w * B.h).fill(null);
  for (const u of B.units) if (!u.dead) B.occ[spot(u)] = u;
}

export function place(u, x, y) {
  if (B.occ[spot(u)] === u) B.occ[spot(u)] = null;
  u.x = x;
  u.y = y;
  B.occ[spot(u)] = u;
}

export function living(side) { return B.units.filter((u) => !u.dead && u.side === side); }
export function byId(id) { return B.units.find((u) => u.id === id); }

// Steps between two squares when you cannot walk diagonally
// ("Manhattan distance", after the street grid).
export function gap(ax, ay, bx, by) { return abs(ax - bx) + abs(ay - by); }

// LINE OF SIGHT. Walk the straight line between two squares one square
// at a time (Bresenham's line) and stop at the first wall. The ends do
// not count: you can shoot OUT of a gate. The line always runs from the
// lower-numbered square, so A sees B exactly when B sees A.
export function clearLine(x0, y0, x1, y1) {
  if (y0 * B.w + x0 > y1 * B.w + x1) return clearLine(x1, y1, x0, y0);
  const dx = abs(x1 - x0), dy = abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  while (x !== x1 || y !== y1) {
    if ((x !== x0 || y !== y0) && B.land[y * B.w + x].wall) return false;
    const e2 = err * 2;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}
`;

export const UNITS = String.raw`
// battle/units.js: what a unit is, and how it grows.
//
// A unit is a plain object. Its class (data/classes.json) says what it
// CAN do; the unit holds what it IS right now: level, hit points, the six
// numbers, where it stands and whether it has acted this turn.

import CLASSES from '../data/classes.json';
import { roll } from '../rng.js';

export const CLS = {};
for (const c of CLASSES) CLS[c.id] = c;

export const STATS = ['hp', 'str', 'skl', 'spd', 'def', 'res'];
export const XP_PER_LEVEL = 100;
export const TOP_LEVEL = 20;

export function klass(u) { return CLS[u.cls]; }
export function canFight(u) { const w = CLS[u.cls].weapon; return w !== 'staff' && w !== 'none'; }

// The numbers of a class at a level, taking the AVERAGE luck: a 50%
// growth is worth half a point per level. Enemies and new recruits are
// made this way, so a level 4 axeman is the same in every battle.
export function statsAt(cls, lvl) {
  const c = CLS[cls], out = {};
  for (const s of STATS) out[s] = c.base[s] + flr(c.grow[s] * (lvl - 1) / 100 + 0.5);
  return out;
}

// who: { id, name, cls, side, lvl, x, y, ai } and optionally xp, stats, lord, guest, boss
export function makeUnit(who) {
  const st = who.stats || statsAt(who.cls, who.lvl);
  return {
    id: who.id, name: who.name || CLS[who.cls].name, cls: who.cls, side: who.side,
    lvl: who.lvl, xp: who.xp || 0,
    hp: st.hp, max: st.hp, str: st.str, skl: st.skl, spd: st.spd, def: st.def, res: st.res,
    mov: CLS[who.cls].move,
    x: who.x, y: who.y, post: who.y * 1000 + who.x,     // where it started (guards go back there)
    ai: who.ai || 'hunter', done: false, dead: false,
    lord: !!who.lord, guest: !!who.guest, boss: !!who.boss,
    buff: {},
  };
}

// One level: every number rolls against its growth. Gives back what went
// up, like { hp: 1, spd: 1 }, for the level-up panel to show.
export function levelUp(u) {
  const c = CLS[u.cls], ups = {};
  u.lvl++;
  for (const s of STATS) {
    if (roll() * 100 >= c.grow[s]) continue;
    ups[s] = 1;
    if (s === 'hp') { u.max++; u.hp++; } else u[s]++;
  }
  return ups;
}

// Give experience. Gives back { id, from, gain, ups } where ups is a list
// with one entry per level gained (usually none).
export function addXp(u, amount) {
  const out = { id: u.id, from: u.xp, gain: 0, ups: [] };
  if (u.lvl >= TOP_LEVEL) return out;
  out.gain = clamp(round(amount), 1, 100);
  u.xp += out.gain;
  while (u.xp >= XP_PER_LEVEL && u.lvl < TOP_LEVEL) {
    u.xp -= XP_PER_LEVEL;
    out.ups.push({ lvl: u.lvl + 1, ups: levelUp(u) });
  }
  return out;
}

// What goes back into the roster after a battle: the unit without its
// place on the board and without the battle's temporary buffs.
export function toRoster(u) {
  const b = u.buff || {};
  return {
    lvl: u.lvl, xp: u.xp,
    stats: { hp: u.max, str: u.str - (b.str || 0), skl: u.skl, spd: u.spd, def: u.def, res: u.res },
  };
}
`;

export const RANGE = String.raw`
// battle/range.js: how far can it walk, and what can it reach from there?
//
// The heart of this file is flood(): Dijkstra's algorithm. Start from one
// square (or several) with a cost of 0. Again and again, take the
// cheapest square not yet finished and offer each neighbour the cost
// "mine + the price of stepping onto you". A neighbour keeps the offer if
// it is cheaper than what it had. Because the cheapest square is always
// finished first, every square ends up with its true cheapest cost.
//
// With every step costing the same this is a plain flood fill (breadth
// first). Terrain costs are what make it Dijkstra: a forest square costs
// 2, a road three quarters, so the flood runs down roads and creeps through trees.

import { B, DIRS, inside, costOf, spot, gap, clearLine } from './board.js';
import { klass, canFight } from './units.js';

// starts   squares to flood from (cost 0 each)
// kind     foot, horse, armour or fly
// limit    stop when the cost would pass this (Infinity for "everywhere")
// blocked  optional (i) => true for squares a unit is in the way of
// Gives back { cost, prev }: for every square the cheapest cost to get
// there (Infinity if it cannot be reached) and the square it came from.
export function flood(starts, kind, limit, blocked) {
  const n = B.w * B.h;
  const cost = new Array(n).fill(Infinity), prev = new Array(n).fill(-1);
  const open = [];                       // the frontier: reached, not yet finished
  for (const s of starts) { cost[s] = 0; open.push(s); }
  while (open.length) {
    // take the cheapest square off the frontier (a short list, so a plain search is fine)
    let b = 0;
    for (let k = 1; k < open.length; k++) if (cost[open[k]] < cost[open[b]]) b = k;
    const cur = open[b];
    open[b] = open[open.length - 1];
    open.pop();
    const cx = cur % B.w, cy = flr(cur / B.w);
    for (const d of DIRS) {
      const x = cx + d[0], y = cy + d[1];
      if (!inside(x, y)) continue;
      const i = y * B.w + x, price = costOf(kind, i);
      if (!price || (blocked && blocked(i))) continue;
      const total = cost[cur] + price;
      if (total > limit || total >= cost[i]) continue;
      if (cost[i] === Infinity) open.push(i);
      cost[i] = total;
      prev[i] = cur;
    }
  }
  return { cost, prev };
}

// Where can this unit walk this turn? Friends can be walked THROUGH,
// enemies cannot. With seenOnly, enemies hidden by fog do not block:
// the player must not learn where they are from the shape of the range.
export function reachOf(u, seenOnly) {
  return flood([spot(u)], klass(u).kind, u.mov, (i) => {
    const o = B.occ[i];
    return !!o && o.side !== u.side && (!seenOnly || B.vis[i]);
  });
}

// Can it END its move on square i? Reachable, and nobody else standing there.
export function canStop(u, reach, i, seenOnly) {
  if (reach.cost[i] > u.mov) return false;
  const o = B.occ[i];
  return !o || o === u || (seenOnly && !B.vis[i]);
}

// The walk the flood found: follow prev back from the goal to the start.
export function pathFrom(reach, i) {
  const cells = [];
  for (let c = i; c !== -1; c = reach.prev[c]) cells.unshift(c);
  return cells;
}

// Every square between lo and hi steps from (x, y): a diamond-shaped ring.
export function ring(x, y, lo, hi) {
  const out = [];
  for (let dy = -hi; dy <= hi; dy++) for (let dx = -hi; dx <= hi; dx++) {
    const d = abs(dx) + abs(dy);
    if (d >= lo && d <= hi && inside(x + dx, y + dy)) out.push((y + dy) * B.w + x + dx);
  }
  return out;
}

// Could u, standing on (x, y), strike a unit on square i? In range, and
// (for anything further than the next square) no wall in between.
export function canStrikeFrom(u, x, y, i) {
  const r = klass(u).range, tx = i % B.w, ty = flr(i / B.w), d = gap(x, y, tx, ty);
  return d >= r[0] && d <= r[1] && (d < 2 || clearLine(x, y, tx, ty));
}

// The enemies u could attack if it stood on (x, y).
export function targetsFrom(u, x, y, seenOnly) {
  if (!canFight(u)) return [];
  return B.units.filter((o) => !o.dead && o.side !== u.side && (!seenOnly || B.vis[spot(o)]) && canStrikeFrom(u, x, y, spot(o)));
}

// Wounded friends next to (x, y), for the healer.
export function patientsFrom(u, x, y) {
  return B.units.filter((o) => !o.dead && o !== u && o.side === u.side && o.hp < o.max && gap(x, y, o.x, o.y) === 1);
}

// Every square u threatens this turn: the squares it can stop on, plus
// everything in weapon range of those. Gives back a list of true/false.
export function threatOf(u, reach, seenOnly) {
  const hot = new Array(B.w * B.h).fill(false);
  if (!canFight(u)) return hot;
  const r = klass(u).range;
  for (let i = 0; i < hot.length; i++) {
    if (!canStop(u, reach, i, seenOnly)) continue;
    const x = i % B.w, y = flr(i / B.w);
    for (const j of ring(x, y, r[0], r[1])) if (!hot[j] && canStrikeFrom(u, x, y, j)) hot[j] = true;
  }
  return hot;
}
`;

export const PATH = String.raw`
// battle/path.js: the route from here to THERE, by A* ("A star").
//
// flood() in range.js answers "what can I reach?" by spreading in every
// direction. When you only want ONE route to ONE square, most of that
// spreading is wasted. A* is the same algorithm with a compass: it ranks
// each square on the frontier by
//
//     f  =  g  +  h
//     g  =  what it really cost to get here      (as in the flood)
//     h  =  a GUESS at what is still to go       (the "heuristic")
//
// and always finishes the square with the smallest f. Squares that lead
// away from the goal get a big h, so they wait at the back of the queue
// and most are never looked at.
//
// THE GUESS MUST NEVER BE TOO HIGH. If h overestimates, A* can finish at
// the goal by a route that is not the cheapest. Counting steps (the
// "Manhattan distance") would overestimate here, because a road step
// costs only three quarters of a point. So the guess is steps x CHEAPEST, the price of
// the cheapest ground there is: never too high, still a good compass.

import { B, DIRS, inside, costOf } from './board.js';

export const CHEAPEST = 0.75;      // a road step: the least any step can cost
export const stats = { looked: 0 }; // how many squares the last search finished (for the curious)

// from, to   square numbers        kind   foot, horse, armour or fly
// ok         (i) => may the route use square i?
// Gives back a list of square numbers from "from" to "to", or null.
export function astar(from, to, kind, ok) {
  const n = B.w * B.h;
  const g = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), shut = new Array(n).fill(false);
  const tx = to % B.w, ty = flr(to / B.w);
  const guess = (i) => (abs(i % B.w - tx) + abs(flr(i / B.w) - ty)) * CHEAPEST;
  const open = [from];
  g[from] = 0;
  stats.looked = 0;
  while (open.length) {
    let b = 0;
    for (let k = 1; k < open.length; k++) if (g[open[k]] + guess(open[k]) < g[open[b]] + guess(open[b])) b = k;
    const cur = open[b];
    open[b] = open[open.length - 1];
    open.pop();
    if (shut[cur]) continue;
    shut[cur] = true;
    stats.looked++;
    if (cur === to) break;             // the goal is finished: its cost cannot get better
    const cx = cur % B.w, cy = flr(cur / B.w);
    for (const d of DIRS) {
      const x = cx + d[0], y = cy + d[1];
      if (!inside(x, y)) continue;
      const i = y * B.w + x, price = costOf(kind, i);
      if (!price || shut[i] || !ok(i)) continue;
      if (g[cur] + price >= g[i]) continue;
      g[i] = g[cur] + price;
      prev[i] = cur;
      open.push(i);
    }
  }
  if (g[to] === Infinity) return null;
  const cells = [];
  for (let c = to; c !== -1; c = prev[c]) cells.unshift(c);
  return cells;
}
`;

export const COMBAT = String.raw`
// battle/combat.js: one fight, as arithmetic.
//
// forecast() works out the numbers WITHOUT throwing any dice. The panel
// you see before you confirm an attack shows it, and the computer scores
// its options with it. fight() then uses the very same numbers with real
// dice, so what the panel promised is what happens.
//
//   POWER   = STR + weapon might (doubled against a kind it is strong
//             against) + 1 if the weapon triangle favours it, - 1 if not
//   ARMOUR  = DEF (RES against magic) + the defence of the ground
//   DAMAGE  = POWER - ARMOUR, but at least 1
//   HIT %   = 80 + 2 x SKL - 2 x their SPD - the ground's cover
//             + 15 with the triangle, - 15 against it  (kept in 5..100)
//   CRIT %  = 2 x (SKL - their SPD) if that is above 0 (at most 30).
//             A critical blow does double damage.
//   TWICE   a unit 4 or more SPD faster strikes a second time.
//   COUNTER the defender strikes back if the attacker is in ITS range.
//
// The weapon triangle: blade beats axe, axe beats pike, pike beats blade.

import { B, landAt, gap, clearLine } from './board.js';
import { klass, canFight } from './units.js';
import { d100 } from '../rng.js';

const BEATS = { blade: 'axe', axe: 'pike', pike: 'blade' };
export const FAST = 4;        // this much faster: strike twice

// +1 if a's weapon beats d's, -1 if it loses, 0 otherwise
export function edge(a, d) {
  const wa = klass(a).weapon, wd = klass(d).weapon;
  return BEATS[wa] === wd ? 1 : BEATS[wd] === wa ? -1 : 0;
}

// One blow from a onto d, who stands on (dx, dy): { hit, dmg, crit }.
export function blow(a, d, dx, dy) {
  const ca = klass(a), land = landAt(dx, dy), e = edge(a, d);
  const strong = !!ca.strong && ca.strong.includes(klass(d).kind);
  const power = a.str + ca.might * (strong ? 2 : 1) + e;
  const armour = (ca.weapon === 'magic' ? d.res : d.def) + land.def;
  return {
    dmg: max(1, power - armour),
    hit: clamp(80 + a.skl * 2 + e * 15 - d.spd * 2 - land.avo + (a.side === 'foe' ? B.foeHit : 0), 5, 100),
    crit: clamp((a.skl - d.spd) * 2, 0, 30),
    edge: e, strong,
  };
}

// Can u strike something this many steps away?
export function reaches(u, steps) {
  const r = klass(u).range;
  return canFight(u) && steps >= r[0] && steps <= r[1];
}

// a attacks d from square (ax, ay). me = a's blows, them = d's counter
// (null if d cannot answer). n is how many times each strikes.
export function forecast(a, d, ax, ay) {
  const steps = gap(ax, ay, d.x, d.y);
  const me = blow(a, d, d.x, d.y);
  me.n = a.spd - d.spd >= FAST ? 2 : 1;
  let them = null;
  if (reaches(d, steps) && (steps < 2 || clearLine(d.x, d.y, ax, ay))) {
    them = blow(d, a, ax, ay);
    them.n = d.spd - a.spd >= FAST ? 2 : 1;
  }
  return { me, them, steps };
}

// The damage a row of the forecast is WORTH on average: chance x damage
// x blows, with criticals counted in, and never more than the HP there is.
export function expect(b, hp) {
  return b ? min(hp, b.hit / 100 * b.dmg * (1 + b.crit / 100) * b.n) : 0;
}

// The chance the blows kill outright (criticals left out: a safe guess).
export function killChance(b, hp) {
  if (b.dmg >= hp) return 1 - (1 - b.hit / 100) ** b.n;
  if (b.n === 2 && b.dmg * 2 >= hp) return (b.hit / 100) ** 2;
  return 0;
}

// Really fight. Changes hp, throws dice, and gives back what happened as
// a list of small events for the animation queue to act out:
//   { k: 'hit', from, to, dmg, crit, hp }    { k: 'miss', from, to }
export function fight(a, d) {
  const f = forecast(a, d, a.x, a.y), events = [];
  // the order of blows: attacker, counter, then whoever is fast enough again
  const order = [[a, d, f.me], [d, a, f.them]];
  if (f.me.n === 2) order.push([a, d, f.me]);
  if (f.them && f.them.n === 2) order.push([d, a, f.them]);
  for (const [from, to, b] of order) {
    if (!b || from.hp <= 0 || to.hp <= 0) continue;
    // Both dice are thrown every time, landed or not, so one blow always
    // uses exactly two numbers. That keeps replays easy to reason about.
    const landed = d100() < b.hit, crit = d100() < b.crit;
    if (!landed) { events.push({ k: 'miss', from: from.id, to: to.id }); continue; }
    const dmg = b.dmg * (crit ? 2 : 1);
    to.hp = max(0, to.hp - dmg);
    events.push({ k: 'hit', from: from.id, to: to.id, dmg, crit, hp: to.hp });
  }
  return events;
}
`;

export const FOG = String.raw`
// battle/fog.js: fog of war. What can your side see right now?
//
// Each of your units lights up the squares within its sight, unless a
// wall is in the way (the same clearLine() that arrows use). B.vis holds
// the answer for every square. Enemies on dark squares are not drawn,
// cannot be targeted, and do not show up in your movement range.
//
// The computer's side is not fogged: it sees everything. That is the
// usual choice, it is much simpler, and it is fair enough because the
// computer does not use the knowledge to set ambushes.

import { B, spot, gap, clearLine } from './board.js';
import { klass } from './units.js';

export const SIGHT = 3;          // squares a unit on foot can see
export const SIGHT_FLY = 5;      // from the air you see further

// Work out B.vis again. Gives back how many squares became visible that
// were dark before: the "undo move" rule needs to know (see battle/act.js).
export function look() {
  const n = B.w * B.h, before = B.vis;
  if (!B.fog) { B.vis = new Array(n).fill(true); return 0; }
  const vis = new Array(n).fill(false);
  for (const u of B.units) {
    if (u.dead || u.side !== 'you') continue;
    const far = klass(u).kind === 'fly' ? SIGHT_FLY : SIGHT;
    for (let y = max(0, u.y - far); y <= min(B.h - 1, u.y + far); y++) {
      for (let x = max(0, u.x - far); x <= min(B.w - 1, u.x + far); x++) {
        if (gap(u.x, u.y, x, y) <= far && !vis[y * B.w + x] && clearLine(u.x, u.y, x, y)) vis[y * B.w + x] = true;
      }
    }
  }
  let fresh = 0;
  for (let i = 0; i < n; i++) if (vis[i] && before.length === n && !before[i]) fresh++;
  B.vis = vis;
  return fresh;
}

// Is this unit hidden from the player?
export function hidden(u) {
  return B.fog && u.side === 'foe' && !B.vis[spot(u)];
}
`;

export const SETUP = String.raw`
// battle/setup.js: lay out a battle from a map file and the roster.

import M1 from '../data/map1.json';
import M2 from '../data/map2.json';
import M3 from '../data/map3.json';
import M4 from '../data/map4.json';
import M5 from '../data/map5.json';
import M6 from '../data/map6.json';
import LEVELS from '../data/difficulty.json';
import { B, paintLand, refreshOcc, at } from './board.js';
import { makeUnit } from './units.js';
import { look } from './fog.js';
import { seedDice } from '../rng.js';

export const MAPS = [M1, M2, M3, M4, M5, M6];

// chapter  0-5      roster  the militia as kept in the campaign (see state.js)
// level    0-2, a row of data/difficulty.json      seed  for the dice
// bag      the satchel: { poultice: 2, ... }
export function startBattle(chapter, roster, level, seed, bag) {
  const def = MAPS[chapter], rules = LEVELS[level] || LEVELS[1];
  paintLand(def.rows);
  Object.assign(B, {
    chapter, goal: def.goal, limit: def.turns, fog: !!def.fog,
    target: def.target ? at(def.target[0], def.target[1]) : -1,
    turn: 1, side: 'you', over: null, units: [], bag: Object.assign({}, bag),
    rewinds: rules.rewinds, foeHp: rules.foeHp, foeHit: rules.foeHit, xpMul: rules.xp, nextId: 1, vis: [],
  });
  // read the "who" picture: digits are roster slots, O the guest, letters are foes
  def.who.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      if (ch === 'O') {
        if (def.guest) B.units.push(makeUnit(Object.assign({ side: 'you', guest: true, x, y, ai: def.guest.auto }, def.guest)));
      } else if (ch >= '0' && ch <= '9') {
        const m = roster[(Number(ch) + 9) % 10];      // '1' is slot 0 ... '0' is slot 9
        if (m) B.units.push(makeUnit(Object.assign({ side: 'you', x, y, ai: m.auto }, m)));
      } else if (def.foes[ch]) {
        B.units.push(makeFoe(def.foes[ch], x, y));
      }
    });
  });
  // "Auto turn" needs to know who should walk to the target instead of fighting
  for (const u of B.units) if (u.lord && def.goal === 'seize') u.ai = 'seizer';
  seedDice(seed);
  refreshOcc();
  look();
}

// A foe from a row like { cls: 'axe', lvl: 2, ai: 'hunter' }, with the
// difficulty's extra hit points added.
export function makeFoe(row, x, y) {
  const u = makeUnit(Object.assign({ id: 'f' + B.nextId++, side: 'foe', x, y }, row));
  u.max = max(1, u.max + B.foeHp);
  u.hp = u.max;
  return u;
}
`;

export const ACT = String.raw`
// battle/act.js: the things a unit can DO. Each one changes the board at
// once and gives back a list of events (see battle/anim.js) that say what
// happened, so the screen can act it out afterwards. The rules never wait
// for the animation; the animation never decides anything.

import ITEMS from '../data/items.json';
import { B, place, spot } from './board.js';
import { klass, addXp } from './units.js';
import { fight } from './combat.js';
import { look } from './fog.js';
import { checkOver } from './phase.js';

export const ITEM = {};
for (const it of ITEMS) ITEM[it.id] = it;

// Walk along a list of squares. An enemy hidden in the fog stops the walk
// one square short ("ambush"), and that ends the unit's turn.
export function doMove(u, cells) {
  const walked = [cells[0]];
  let ambush = false;
  for (let k = 1; k < cells.length; k++) {
    const o = B.occ[cells[k]];
    if (o && o.side !== u.side) { ambush = true; break; }
    walked.push(cells[k]);
  }
  // it may have stopped among friends: back up to the last free square
  while (walked.length > 1 && B.occ[walked[walked.length - 1]]) walked.pop();
  const end = walked[walked.length - 1];
  place(u, end % B.w, flr(end / B.w));
  const fresh = u.side === 'you' ? look() : 0;
  const events = [{ k: 'walk', id: u.id, cells: walked }];
  if (ambush) { u.done = true; events.push({ k: 'word', id: u.id, text: 'AMBUSH!' }); }
  return { events, ambush, fresh };
}

// Take a move back (only before the unit has acted).
export function undoMove(u, x, y) {
  place(u, x, y);
  look();
}

function fallen(u, events) {
  u.dead = true;
  if (B.occ[spot(u)] === u) B.occ[spot(u)] = null;
  events.push({ k: 'die', id: u.id });
}

// Experience for one of YOUR units after it fought "other".
function reward(u, other, landed, events) {
  if (u.side !== 'you' || u.dead || u.guest) return;
  const diff = other.lvl - u.lvl;
  const amount = other.dead ? 40 + diff * 5 + (other.boss ? 30 : 0) : landed ? 12 + diff * 3 : 1;
  events.push(Object.assign({ k: 'xp' }, addXp(u, max(1, amount) * B.xpMul)));
}

export function doAttack(u, target) {
  const events = [{ k: 'face', id: u.id, to: target.id }].concat(fight(u, target));
  const hitBy = (id) => events.some((e) => e.k === 'hit' && e.from === id);
  if (u.hp <= 0) fallen(u, events);
  if (target.hp <= 0) fallen(target, events);
  reward(u, target, hitBy(u.id), events);
  reward(target, u, hitBy(target.id), events);
  u.done = true;
  look();
  checkOver();
  return events;
}

export function healPower(u) { return u.str + klass(u).might; }

export function doHeal(u, friend) {
  const amount = min(friend.max - friend.hp, healPower(u));
  friend.hp += amount;
  u.done = true;
  const events = [{ k: 'face', id: u.id, to: friend.id }, { k: 'heal', id: friend.id, amount, hp: friend.hp }];
  if (u.side === 'you') events.push(Object.assign({ k: 'xp' }, addXp(u, 14 * B.xpMul)));
  return events;
}

// Use something from the satchel on the unit itself.
export function doItem(u, id) {
  const it = ITEM[id], events = [];
  if (!it || !(B.bag[id] > 0)) return events;
  B.bag[id]--;
  if (it.heal) {
    const amount = min(u.max - u.hp, it.heal);
    u.hp += amount;
    events.push({ k: 'heal', id: u.id, amount, hp: u.hp });
  }
  if (it.buff) {
    for (const s in it.buff) { u[s] += it.buff[s]; u.buff[s] = (u.buff[s] || 0) + it.buff[s]; }
    events.push({ k: 'word', id: u.id, text: it.name.toUpperCase() + '!' });
  }
  u.done = true;
  return events;
}

export function canSeize(u) { return u.lord && B.goal === 'seize' && spot(u) === B.target; }

export function doSeize(u) {
  u.done = true;
  B.over = { win: true, why: 'The gate is yours.' };
  return [{ k: 'word', id: u.id, text: 'SEIZED!' }];
}

export function doWait(u) {
  u.done = true;
  checkOver();
  return [];
}

`;

export const PHASE = String.raw`
// battle/phase.js: whose turn it is, who has won, and copies of the
// whole battle.
//
// A turn is two PHASES: yours, then theirs. endPhase() hands over. At the
// start of a phase that side's units are ready again, units standing on a
// mill or a gate are mended, and (for the enemy) reinforcements walk on.

import { B, living, spot, refreshOcc, paintLand, inside, DIRS, at } from './board.js';
import { MAPS, makeFoe } from './setup.js';
import { look } from './fog.js';
import { dice } from '../rng.js';

// Has somebody won? Sets B.over = { win, why } and gives it back.
export function checkOver() {
  if (B.over) return B.over;
  const you = living('you'), foes = living('foe');
  const end = (win, why) => (B.over = { win, why });
  if (!you.some((u) => u.lord)) return end(false, 'Wren has fallen.');
  if (B.goal === 'escort') {
    const guest = you.find((u) => u.guest);
    if (!guest) return end(false, 'The ferryman is lost.');
    if (spot(guest) === B.target && guest.done) return end(true, 'Odo reached the jetty.');
  }
  if (B.goal === 'boss' && !foes.some((u) => u.boss)) return end(true, 'Baron Osk is beaten.');
  if (B.goal === 'rout' && !foes.length) return end(true, 'The Tollmen are routed.');
  return null;
}

function mend(side, events) {
  for (const u of living(side)) {
    const heal = B.land[spot(u)].heal || 0;
    if (heal && u.hp < u.max) {
      const amount = min(heal, u.max - u.hp);
      u.hp += amount;
      events.push({ k: 'heal', id: u.id, amount, hp: u.hp });
    }
  }
}

// The nearest free square to (x, y): reinforcements must not land on anyone.
function freeNear(x, y) {
  const seen = { [at(x, y)]: true }, queue = [[x, y]];
  while (queue.length) {
    const [cx, cy] = queue.shift();
    if (!B.occ[at(cx, cy)] && B.land[at(cx, cy)].cost.foot) return [cx, cy];
    for (const d of DIRS) {
      const nx = cx + d[0], ny = cy + d[1];
      if (inside(nx, ny) && !seen[at(nx, ny)]) { seen[at(nx, ny)] = true; queue.push([nx, ny]); }
    }
  }
  return [x, y];
}

// Hand the turn to the other side. Gives back events for the screen.
export function endPhase() {
  const events = [];
  if (B.over) return events;
  if (B.side === 'you') {
    B.side = 'foe';
    for (const row of MAPS[B.chapter].later) {
      if (row.turn !== B.turn) continue;
      const [x, y] = freeNear(row.at[0], row.at[1]);
      const u = makeFoe(row, x, y);
      B.units.push(u);
      B.occ[spot(u)] = u;
      events.push({ k: 'spawn', id: u.id });
    }
  } else {
    // the enemy's phase is over: is one of them standing on what you were defending?
    const taker = B.goal === 'defend' && B.occ[B.target];
    if (taker && taker.side === 'foe') { B.over = { win: false, why: 'The mill is taken.' }; return events; }
    B.turn++;
    if (B.turn > B.limit) {
      B.over = B.goal === 'defend' ? { win: true, why: 'The river folk have come!' } : { win: false, why: 'Night falls. Too late.' };
      return events;
    }
    B.side = 'you';
  }
  for (const u of living(B.side)) u.done = false;
  events.push({ k: 'phase', side: B.side, turn: B.turn });
  mend(B.side, events);
  look();
  return events;
}

// ---- copies of the battle ----
//
// Because B is plain data, the whole battle fits in one piece of text.
// The dice are in there too (one number), so a battle restored from a
// snapshot plays out exactly as it would have: same moves, same rolls.

const KEEP = ['chapter', 'goal', 'target', 'limit', 'fog', 'turn', 'side', 'over', 'units', 'bag', 'rewinds', 'foeHp', 'foeHit', 'xpMul', 'nextId'];

export function snapshot() {
  const copy = { dice: dice.s };
  for (const k of KEEP) copy[k] = B[k];
  return JSON.stringify(copy);
}

export function restore(text) {
  const copy = JSON.parse(text);
  for (const k of KEEP) B[k] = copy[k];
  dice.s = copy.dice;
  paintLand(MAPS[B.chapter].rows);     // the ground is not saved: the map file has it
  B.vis = [];
  refreshOcc();
  look();
}
`;
