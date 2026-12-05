// =====================================================================
//  garrison-code-sim.js: the game code of "Tidewatch", part 2
// ---------------------------------------------------------------------
//  The rules of the game: creatures, damage, effects, targeting, aiming,
//  shots, towers, waves, money and the small effects. Each constant is
//  one file of the finished project (see garrison-code-core.js for why
//  it is kept as text).
// =====================================================================

export const FX = String.raw`
// fx.js: the small things that make an action feel like it happened.
//
// Rings (a mortar blast, a kelp pulse, a nurse healing), beams (the
// lighthouse), floating words ("+4"), and sounds that do not pile up.
// All three use pools, and all three count down in game ticks, so they
// freeze when the game is paused.

import { makePool } from './pool.js';
import { game, C } from './state.js';

const rings = makePool(() => ({ on: false, x: 0, y: 0, r: 0, c: 0, t: 0, life: 1 }));
const beams = makePool(() => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, c: 0, t: 0 }));
const words = makePool(() => ({ on: false, x: 0, y: 0, text: '', c: 0, t: 0 }));

export function ring(x, y, r, c, life) {
  const o = rings.spawn();
  o.x = x; o.y = y; o.r = r; o.c = c; o.t = 0; o.life = life || 14;
}

export function beam(x0, y0, x1, y1, c) {
  const o = beams.spawn();
  o.x0 = x0; o.y0 = y0; o.x1 = x1; o.y1 = y1; o.c = c; o.t = 8;
}

export function word(x, y, text, c) {
  const o = words.spawn();
  o.x = x; o.y = y; o.text = text; o.c = c; o.t = 40;
}

// A big line of text across the field for two seconds.
export function banner(text) {
  game.banner = text;
  game.bannerT = 130;
}

// Thirty shots a second must not be thirty sounds a second: each named
// sound waits "gap" frames before it may play again.
const lastPlayed = {};
export function blip(name, gap) {
  const now = frame();
  if (now - (lastPlayed[name] || -99) < (gap || 4)) return;
  lastPlayed[name] = now;
  sfx(name);
}

export function clearFx() {
  rings.clear(); beams.clear(); words.clear();
}

export function updateFx() {
  for (const o of rings.items) if (o.on && ++o.t >= o.life) rings.free(o);
  for (const o of beams.items) if (o.on && --o.t <= 0) beams.free(o);
  for (const o of words.items) if (o.on) { o.y -= 0.25; if (--o.t <= 0) words.free(o); }
  if (game.bannerT > 0) game.bannerT--;
  if (game.hurtT > 0) game.hurtT--;
}

export function drawFx() {
  for (const o of rings.items) if (o.on) circ(o.x, o.y, o.r * ease(o.t / o.life, 'out'), o.c);   // grows fast, then settles
  for (const o of beams.items) if (o.on) {
    line(o.x0, o.y0, o.x1, o.y1, o.t > 4 ? C.WHITE : o.c);
    if (o.t > 5) { line(o.x0 + 1, o.y0, o.x1 + 1, o.y1, o.c); circfill(o.x1, o.y1, 3, C.WHITE); }
  }
  for (const o of words.items) if (o.on) print(o.text, o.x - textw(o.text) / 2, o.y, o.c, { shadow: C.INK });
}
`;

export const DAMAGE = String.raw`
// damage.js: what happens when something hits a creature.
//
// Three rules, and each one asks for a different tower:
//
//   BUBBLES   a clam's bubble soaks one whole hit, big or small. So many
//             small hits (a Twin Sling) beat one big one (a Focus Lens).
//   ARMOUR    takes a fixed amount off every hit, but never below 1. So
//             big hits beat many small ones: 4 armour turns a 5 into a 1
//             (80% gone) but a 30 into a 26 (13% gone).
//   PIERCE    some attacks ignore armour altogether.
//
// Poison never comes through here: it seeps (see effects.js), past
// armour and bubbles both.

import { C } from './state.js';
import { applyEffect } from './effects.js';
import { ring, blip } from './fx.js';

// Returns true if the hit got through to the creature itself.
export function hurt(c, dmg, pierce) {
  if (c.shield > 0) {
    c.shield--;
    c.shieldT = 0;                           // the bubble timer starts again
    ring(c.x, c.y, 10, C.FOAM, 8);
    blip('ting', 5);
    return false;
  }
  c.hp -= pierce ? dmg : max(1, dmg - c.armour);
  c.flash = 4;                               // drawn all white for 4 ticks
  return true;
}

// A full attack with a tower's numbers "s": the hit, then whatever effects
// it carries, but only if the hit was not soaked by a bubble.
export function strike(c, s) {
  const through = s.dmg > 0 ? hurt(c, s.dmg, s.pierce) : true;
  if (through && s.effects) for (const fx of s.effects) applyEffect(c, fx);
  return through;
}
`;

export const EFFECTS = String.raw`
// effects.js: slow and poison, as DATA.
//
// A tower does not have code for "slow things". Its numbers in
// data/towers.json carry a list of effects:
//
//   "effects": [{ "type": "slow", "mul": 0.5, "ticks": 70 }]
//   "effects": [{ "type": "dot", "dmg": 5, "every": 20, "ticks": 200 }]
//
// ("dot" is short for damage over time.) APPLY knows how to put each type
// ON a creature, and tickEffects() wears them off. To invent a new effect
// you add one entry to APPLY, a few lines to tickEffects, and then any
// tower can carry it by listing it in the data.
//
// Stacking rule: effects of one type do NOT add up. The strongest wins
// and its clock starts again. Ten kelp snares are no slower than the best
// one, which keeps the game from being solved by one tower type.

const APPLY = {
  slow(c, fx) {
    if (c.slowT <= 0 || fx.mul <= c.slowMul) { c.slowMul = fx.mul; c.slowT = fx.ticks; }
  },
  dot(c, fx) {
    if (c.dotT <= 0 || fx.dmg >= c.dotDmg) { c.dotDmg = fx.dmg; c.dotEvery = fx.every; c.dotT = fx.ticks; }
  },
};

export function applyEffect(c, fx) {
  APPLY[fx.type](c, fx);
}

export function clearEffects(c) {
  c.slowT = 0; c.slowMul = 1;
  c.dotT = 0; c.dotDmg = 0; c.dotEvery = 20;
}

// Once a tick for every creature.
export function tickEffects(c) {
  if (c.slowT > 0) c.slowT--;
  if (c.dotT > 0) {
    c.dotT--;
    if (c.dotT % c.dotEvery === 0) c.hp -= c.dotDmg;      // straight off the hp: no armour, no bubbles
  }
}

// How fast is this creature moving right now?
export const speedOf = (c) => c.def.spd * (c.slowT > 0 ? c.slowMul : 1);
`;

export const TARGETING = String.raw`
// targeting.js: which creature does a tower shoot at?
//
// Each rule is one small function that gives a creature a SCORE. The
// tower shoots the creature in range with the highest score. Changing a
// tower's aim is just changing which function it uses, and adding a rule
// is adding one entry here: the menu and the towers pick it up.
//
// c.left is how far the creature still has to walk (see creeps.js).

import { creeps } from './creeps.js';

export const RULES = {
  first: { label: 'FIRST', tip: 'AIM AT THE ONE CLOSEST TO THE CASTLE.', score: (c) => -c.left },
  last: { label: 'LAST', tip: 'AIM AT THE ONE FURTHEST BACK.', score: (c) => c.left },
  strong: { label: 'STRONG', tip: 'AIM AT THE ONE WITH THE MOST HEALTH.', score: (c) => c.hp },
  near: { label: 'NEAR', tip: 'AIM AT THE ONE CLOSEST TO THIS TOWER.', score: (c, t) => -dist(c.x, c.y, t.x, t.y) },
};
export const ORDER = ['first', 'last', 'strong', 'near'];

// Can a tower with these numbers hit this creature at all?
export const canHit = (s, c) => (c.def.fly ? !!s.air : !!s.ground);

export function pickTarget(t, s) {
  const score = RULES[t.mode].score, r2 = s.range * s.range;
  let best = null, bestScore = -Infinity;
  for (const c of creeps.items) {
    if (!c.on || c.hp <= 0 || !canHit(s, c)) continue;
    const dx = c.x - t.x, dy = c.y - t.y;
    if (dx * dx + dy * dy > r2) continue;       // comparing squares saves a square root per creature
    const v = score(c, t);
    if (v > bestScore) { best = c; bestScore = v; }
  }
  return best;
}
`;

export const AIM = String.raw`
// aim.js: where to aim so a shot MEETS a moving creature.
//
// Aim at where the creature is and the shot arrives where it WAS. We
// want the point where shot and creature are at the same time.
//
//   the creature is at P = (px, py), moving V = (vx, vy) each tick
//   the shot starts at S = (sx, sy) and flies "speed" pixels each tick
//
// After t ticks the creature is at P + V t. The shot can reach any point
// exactly speed x t away. So we need the t where the distance from S to
// (P + V t) is speed x t. With D = P - S (from the tower to the creature):
//
//   | D + V t |  =  speed t                      square both sides:
//   (D + V t) . (D + V t)  =  speed^2 t^2
//   D.D + 2 (D.V) t + (V.V) t^2  =  speed^2 t^2
//   (V.V - speed^2) t^2  +  2 (D.V) t  +  D.D  =  0
//
// That is a quadratic  a t^2 + b t + c = 0  with
//
//   a = V.V - speed^2      b = 2 (D.V)      c = D.D
//
// and the usual formula gives t = (-b +- sqrt(b^2 - 4ac)) / 2a. We take
// the smallest t that is positive. No answer (the bit under the root is
// negative) means the creature outruns the shot: give back null.

export function intercept(sx, sy, px, py, vx, vy, speed) {
  const dx = px - sx, dy = py - sy;
  const a = vx * vx + vy * vy - speed * speed;
  const b = 2 * (dx * vx + dy * vy);
  const c = dx * dx + dy * dy;
  let t;
  if (abs(a) < 0.0001) {
    // creature and shot are equally fast: the t^2 part vanishes, leaving b t + c = 0
    if (abs(b) < 0.0001) return null;
    t = -c / b;
  } else {
    const under = b * b - 4 * a * c;
    if (under < 0) return null;
    const root = sqrt(under);
    const t1 = (-b - root) / (2 * a), t2 = (-b + root) / (2 * a);
    t = min(t1, t2) > 0 ? min(t1, t2) : max(t1, t2);
  }
  if (!(t > 0)) return null;
  return { x: px + vx * t, y: py + vy * t, t };
}
`;

export const CREEPS = String.raw`
// creeps.js: the creatures.
//
// Every kind is one entry in data/creeps.json; there is no code per
// kind. What a creature can do is decided by which fields its entry has:
// "fly", "armour", "shield", "heal", "split".
//
// A walking creature only ever knows ONE thing about the route: the cell
// it is heading for (c.tc). When it arrives it asks the flow field for
// the next one. So when you build a tower mid-wave, nobody needs to be
// told: each creature finds out at its next cell.

import kinds from './data/creeps.json';
import { makePool } from './pool.js';
import { game, CELL, cellX, cellY, PAL, C, rand } from './state.js';
import { grid, entryOf } from './grid.js';
import { field } from './path.js';
import { clearEffects, tickEffects, speedOf } from './effects.js';
import { earn } from './economy.js';
import { ring, blip } from './fx.js';

export const KIND = {};
for (const k of kinds) KIND[k.id] = k;

export const creeps = makePool(() => ({ on: false }));
let nextUid = 0;

// "from" is only given for the little ones a jelly splits into.
export function spawnCreep(id, lane, mul, from) {
  const def = KIND[id], c = creeps.spawn();
  // A pooled object still holds its last life. Set EVERYTHING.
  c.uid = ++nextUid;                  // shots remember this, to know if "their" creature is still the same one
  c.def = def;
  c.mul = mul;
  c.max = c.hp = ceil(def.hp * mul);
  c.armour = def.armour || 0;
  c.shield = def.shield || 0;
  c.shieldT = 0;
  c.healT = def.heal ? def.heal.every : 0;
  c.flash = 0;
  c.vx = 0; c.vy = 0;
  c.ox = rand() * 6 - 3;              // each walks a little off the centre line, so a crowd is not one dot
  c.oy = rand() * 6 - 3;
  clearEffects(c);
  if (from) {
    c.x = from.x; c.y = from.y; c.tc = from.tc;
  } else {
    const s = grid.spawns[lane % grid.spawns.length], out = entryOf(s);
    c.x = cellX(s) + out[0] * CELL + c.ox;
    c.y = cellY(s) + out[1] * CELL + c.oy;
    c.tc = s;
  }
  measure(c);
  return c;
}

// How far has it still to go? Towers aiming at the FIRST creature need this.
function measure(c) {
  if (c.def.fly) c.left = dist(c.x, c.y, cellX(grid.goal), cellY(grid.goal));
  else c.left = field.dist[c.tc] * CELL + dist(c.x, c.y, cellX(c.tc) + c.ox, cellY(c.tc) + c.oy);
}

function walk(c) {
  const speed = speedOf(c);
  const to = c.def.fly ? grid.goal : c.tc;             // flyers ignore the field and head straight for the castle
  const tx = cellX(to) + c.ox, ty = cellY(to) + c.oy;
  const dx = tx - c.x, dy = ty - c.y, d = sqrt(dx * dx + dy * dy);
  if (d > speed) {
    c.vx = dx / d * speed;                             // kept so that shots can aim ahead (see aim.js)
    c.vy = dy / d * speed;
    c.x += c.vx;
    c.y += c.vy;
    return;
  }
  c.x = tx;
  c.y = ty;
  if (to === grid.goal) { getIn(c); return; }
  const next = field.next[c.tc];                       // arrived at a cell: ask the flow field where to go now
  if (next >= 0) c.tc = next;
}

// It reached the castle.
function getIn(c) {
  game.lives -= c.def.lives;
  game.leaks++;
  game.hurtT = 30;
  shake(c.def.boss ? 6 : 2, 12);
  blip('leak', 6);
  burst(c.x, c.y, [C.RED, C.ORANGE], 8, { speed: 1.2, life: 20 });
  creeps.free(c);
}

function heal(c) {
  const h = c.def.heal;
  let any = false;
  for (const o of creeps.items) {
    if (!o.on || o === c || o.hp <= 0 || o.hp >= o.max || dist(o.x, o.y, c.x, c.y) > h.r) continue;
    o.hp = min(o.max, o.hp + ceil(o.max * h.pct));
    any = true;
  }
  if (any) ring(c.x, c.y, h.r, C.GREEN, 18);
}

export function updateCreeps() {
  for (const c of creeps.items) {
    if (!c.on || c.hp <= 0) continue;
    if (c.flash > 0) c.flash--;
    tickEffects(c);
    if (c.def.heal && --c.healT <= 0) { c.healT = c.def.heal.every; heal(c); }
    // a clam that is left alone for four seconds blows a new bubble
    if (c.def.shield && c.shield < c.def.shield && ++c.shieldT >= 240) { c.shield++; c.shieldT = 0; }
    walk(c);
    if (c.on) measure(c);
  }
}

// Take away everything that has run out of hp. Done once, at the end of
// a tick, so that no tower is left aiming at something half removed.
export function reapCreeps() {
  for (let i = 0; i < creeps.items.length; i++) {
    const c = creeps.items[i];
    if (c.on && c.hp <= 0) pop(c);
  }
}

function pop(c) {
  const def = c.def, x = c.x, y = c.y, tc = c.tc, mul = c.mul;   // copy BEFORE free(): the pool may hand c out again at once
  earn(def.bounty, x, y);
  game.score += def.bounty * 10;
  game.kills++;
  burst(x, y, def.boss ? [C.WHITE, C.YELLOW, C.PURPLE] : [C.WHITE, C.ORANGE, C.RED], def.boss ? 40 : 5 + def.size * 2, { speed: def.boss ? 2 : 1, life: 22 });
  if (def.boss) shake(5, 20);
  blip(def.boss ? 'boom' : 'pop', 3);
  creeps.free(c);
  if (def.split) {
    for (let i = 0; i < def.split.n; i++) {
      spawnCreep(def.split.kind, 0, mul, { x: x + (i - 1) * 5, y: y + (i % 2) * 4 - 2, tc });
    }
  }
}

// Ground creatures are drawn under the shots and flyers over them, so this is called twice.
export function drawCreeps(air) {
  for (const c of creeps.items) {
    if (!c.on || !!c.def.fly !== air) continue;
    const d = c.def, half = d.size * 4;
    const pace = clamp(round(3.6 / d.spd), 4, 18);       // quick creatures move their legs quickly
    const o = { pal: c.flash > 0 ? PAL.FLASH : PAL.CREEP, frame: flr((game.tick + c.uid * 5) / pace) };
    let y = c.y;
    if (air) {
      circfill(c.x, c.y + 4, 3, C.SAND_DARK);            // its shadow on the sand
      y -= 7;
      o.rot = atan2(c.vy, c.vx) + PI / 2;                // the picture faces up; turn it to face the way it flies
    } else if (c.vx < -0.01) o.flipX = true;
    aspr(d.anim, c.x - half, y - half, o);
    if (c.shield > 0) {
      circ(c.x, y, half + 1, C.FOAM);
      for (let i = 0; i < c.shield; i++) pset(c.x - c.shield + 1 + i * 2, y - half - 3, C.WHITE);
    }
    if (c.slowT > 0) { pset(c.x - 2, y + half - 1, C.TEAL); pset(c.x + 2, y + half, C.TEAL); }
    if (c.dotT > 0) pset(c.x + (game.tick >> 3) % 3 - 1, y - half + 1 - (game.tick >> 2) % 3, C.GREEN);
    if (c.hp < c.max || d.boss) {
      const w = d.size * 5, x = c.x - w / 2, top = y - half - 2;
      rectfill(x, top, w, 2, C.INK);
      rectfill(x, top, max(1, w * c.hp / c.max), 2, c.dotT > 0 ? C.GREEN : C.RED);
    }
    hitbox(c.x - d.r, c.y - d.r, d.r * 2, d.r * 2);
  }
}
`;

export const SHOTS = String.raw`
// shots.js: things that fly from a tower to a creature.
//
// A shot does not chase. When it is fired, aim.js works out where the
// creature WILL be, and the shot flies there in a straight line, taking
// a known number of ticks. When the ticks run out it lands:
//
//   a splash shot hurts everything within its radius of that point;
//   a plain shot hits its creature if it is still close to that point
//   (or any creature that is). Otherwise it missed, which can happen when
//   the creature was slowed or turned a corner while the shot was flying.

import { makePool } from './pool.js';
import { game, C } from './state.js';
import { creeps } from './creeps.js';
import { canHit } from './targeting.js';
import { strike } from './damage.js';
import { intercept } from './aim.js';
import { ring, blip } from './fx.js';

const HIT = 5;             // a plain shot hits anything this close to where it lands (plus the creature's own size)

const shots = makePool(() => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, life: 0, total: 1, s: null, target: null, uid: 0, c: 0 }));

export function clearShots() { shots.clear(); }

export function fireShot(t, s, target) {
  const o = shots.spawn();
  const meet = intercept(t.x, t.y, target.x, target.y, target.vx, target.vy, s.speed);
  o.ax = meet ? meet.x : target.x;            // no meeting point: aim straight at it and hope
  o.ay = meet ? meet.y : target.y;
  o.total = o.life = max(1, ceil(dist(t.x, t.y, o.ax, o.ay) / s.speed));
  o.x = t.x;
  o.y = t.y;
  o.vx = (o.ax - t.x) / o.life;               // so that after "life" ticks it is exactly on the point
  o.vy = (o.ay - t.y) / o.life;
  o.s = s;
  o.target = target;
  o.uid = target.uid;
  o.c = t.def.shot;
  game.shots++;
}

function land(o) {
  const s = o.s;
  if (s.splash) {
    ring(o.ax, o.ay, s.splash, o.c, 12);
    burst(o.ax, o.ay, [C.WHITE, o.c], 6, { speed: 1, life: 14 });
    blip('boom', 6);
    for (const c of creeps.items) {
      if (c.on && c.hp > 0 && canHit(s, c) && dist(c.x, c.y, o.ax, o.ay) <= s.splash + c.def.r) strike(c, s);
    }
    return;
  }
  // Is the creature we aimed at still the same one (pooled objects get reused), alive, and where we expected?
  let c = o.target;
  if (!(c.on && c.uid === o.uid && c.hp > 0 && dist(c.x, c.y, o.ax, o.ay) <= HIT + c.def.r)) {
    c = null;
    for (const other of creeps.items) {
      if (other.on && other.hp > 0 && canHit(s, other) && dist(other.x, other.y, o.ax, o.ay) <= HIT + other.def.r) { c = other; break; }
    }
  }
  if (c) { strike(c, s); burst(o.ax, o.ay, o.c, 2, { speed: 0.6, life: 8 }); }
  else { game.misses++; burst(o.ax, o.ay, C.TAN, 3, { speed: 0.5, life: 10 }); }    // a puff of sand
}

export function updateShots() {
  for (const o of shots.items) {
    if (!o.on) continue;
    o.x += o.vx;
    o.y += o.vy;
    if (--o.life <= 0) { land(o); shots.free(o); }
  }
}

export function drawShots() {
  for (const o of shots.items) {
    if (!o.on) continue;
    if (o.s.splash) {
      // lobbed: a shadow on the ground and the shot up on an arc above it
      const up = sin((1 - o.life / o.total) * PI) * 12;
      pset(o.x, o.y, C.SAND_DARK);
      circfill(o.x, o.y - up, 2, C.INK);
      pset(o.x - 1, o.y - up - 1, o.c);
    } else {
      circfill(o.x, o.y, 1, o.c);
      pset(o.x - o.vx, o.y - o.vy, C.WHITE);
    }
  }
}
`;

export const TOWERS = String.raw`
// towers.js: building, upgrading, selling and firing.
//
// A tower is a small object: where it is, which entry of
// data/towers.json it was built from ("def"), how far it has been
// upgraded, and "stats", the set of numbers it fights with right now.
// Upgrading swaps "stats" for the next set. Nothing else changes.
//
// Towers are NOT pooled: there are a few dozen at most and they last for
// minutes. A pool is for things made and thrown away many times a second.

import defs from './data/towers.json';
import { game, cellX, cellY, PAL, C } from './state.js';
import { grid } from './grid.js';
import { creeps } from './creeps.js';
import { pickTarget, canHit } from './targeting.js';
import { fireShot } from './shots.js';
import { strike } from './damage.js';
import { ring, beam, blip } from './fx.js';

export const TYPES = defs;
export const towers = [];

export function clearTowers() { towers.length = 0; }

export function buildTower(def, cell) {
  const t = {
    def, cell, x: cellX(cell), y: cellY(cell),
    tier: 0, path: -1,                 // path: -1 until a level 3 is chosen, then 0 or 1
    stats: def.tiers[0],
    spent: def.tiers[0].cost,          // everything paid for it so far (selling gives part of this back)
    fresh: game.mode === 'prep',       // built between waves: can be sold for the full price until the wave starts
    mode: 'first',
    cd: 10,                            // ticks until it may attack again ("cooldown")
    kick: 0, pop: 1.4,                 // for drawing: recoil, and a little bounce when built or upgraded
  };
  tween(t, { pop: 1 }, 14, 'back');
  towers.push(t);
  grid.tower[cell] = t;
  return t;
}

// What can this tower become next? One thing, two things (the paths), or nothing.
export function upgradesOf(t) {
  const d = t.def;
  if (t.path >= 0) return [];
  if (t.tier + 1 < d.tiers.length) return [{ to: d.tiers[t.tier + 1], path: -1 }];
  return (d.paths || []).map((p, i) => ({ to: p, path: i }));
}

export const levelOf = (t) => t.tier + 1 + (t.path >= 0 ? 1 : 0);

export function upgradeTower(t, up) {
  if (up.path >= 0) t.path = up.path; else t.tier++;
  t.stats = up.to;
  t.spent += up.to.cost;
  t.pop = 1.5;
  tween(t, { pop: 1 }, 16, 'back');
}

export function removeTower(t) {
  towers.splice(towers.indexOf(t), 1);
  grid.tower[t.cell] = null;
}

// ---- firing: one function per KIND of tower ----
// Each returns true if it attacked (so the cooldown should start).
const FIRE = {
  // a thing that flies: aim ahead, let shots.js do the rest
  shot(t, s) {
    const c = pickTarget(t, s);
    if (!c) return false;
    fireShot(t, s, c);
    blip(s.splash ? 'thump' : 'shoot', 5);
    return true;
  },
  // hits at once
  beam(t, s) {
    const c = pickTarget(t, s);
    if (!c) return false;
    strike(c, s);
    beam(t.x, t.y - 5, c.x, c.y, C.YELLOW);
    blip('zap', 6);
    return true;
  },
  // everything in range at once
  pulse(t, s) {
    let any = false;
    for (const c of creeps.items) {
      if (!c.on || c.hp <= 0 || !canHit(s, c) || dist(c.x, c.y, t.x, t.y) > s.range) continue;
      strike(c, s);
      any = true;
    }
    if (any) { ring(t.x, t.y, s.range, C.TEAL, 16); blip('swish', 20); }
    return any;
  },
};

export function updateTowers() {
  for (const t of towers) {
    if (t.kick > 0) t.kick--;
    const s = t.stats;
    if (!s.rate || --t.cd > 0) continue;      // walls have no rate; the rest wait out their cooldown
    if (FIRE[t.def.kind](t, s)) { t.cd = s.rate; t.kick = 5; }
    else t.cd = 5;                            // nothing in range: look again in 5 ticks, not every tick
  }
}

export function drawTowers() {
  for (const t of towers) {
    const pal = t.path === 0 ? PAL.PATH_A : t.path === 1 ? PAL.PATH_B : PAL.TOWER;
    // squash a little just after firing: the picture is drawn 1 pixel lower and a touch shorter
    spr(t.def.tile, t.x - 8, t.y - 8 + (t.kick > 2 ? 1 : 0), { w: 2, h: 2, pal, scaleX: t.pop, scaleY: t.pop * (t.kick > 2 ? 0.92 : 1) });
    for (let i = 1; i < levelOf(t); i++) rectfill(t.x - 8 + i * 3, t.y + 6, 2, 2, C.YELLOW);    // one pip per upgrade
    hitbox(t.x - 8, t.y - 8, 16, 16, C.BLUE);
  }
}
`;

export const ECONOMY = String.raw`
// economy.js: shells, the game's money.
//
// Money comes in three ways and each pushes the player a different way:
//
//   BOUNTY    for every creature popped. Rewards killing, obviously.
//   BONUS     for clearing a wave. It grows each wave, so even a wave of
//             a few tough creatures pays.
//   INTEREST  a share of the shells you did NOT spend, paid when a wave
//             is cleared. It rewards getting by with less. The cap stops
//             "never build anything" from becoming the best plan.
//
// Every number is in data/economy.json, next to the difficulty curve
// that decides how much hp the creatures of each wave have.

import eco from './data/economy.json';
import { game, C } from './state.js';
import { word } from './fx.js';

export const ECO = eco;

export function earn(n, x, y) {
  game.shells += n;
  if (x !== undefined) word(x, y - 8, '+' + n, C.YELLOW);
}

// Take the money if there is enough. Says whether it worked.
export function spend(n) {
  if (game.shells < n) return false;
  game.shells -= n;
  return true;
}

// A tower built since the last wave goes back for the full price, so trying
// a maze costs nothing. Anything older gives back a share.
export function sellValue(t) {
  return t.fresh && game.mode === 'prep' ? t.spent : flr(t.spent * eco.sellBack);
}

// What clearing wave w pays: [bonus, interest].
export function waveReward(w) {
  const bonus = eco.clearBase + eco.clearPerWave * w;
  const interest = min(eco.interestCap, flr(game.shells * eco.interest));
  return [bonus, interest];
}

// THE DIFFICULTY CURVE. Every creature's hp is multiplied by this.
// "Times 1.13 each wave" is exponential growth: wave 7 is about twice
// wave 1, wave 20 about ten times. Past the last written wave it
// climbs faster still, so endless mode always ends.
export function hpMul(w, lastWave) {
  const base = eco.hpGrowth ** (w - 1);
  return w > lastWave ? base * eco.endlessGrowth ** (w - lastWave) : base;
}
`;

export const WAVES = String.raw`
// waves.js: who comes, when.
//
// data/waves.json has a list of waves for each map. A wave is a list of
// GROUPS, and a group is "this many of this kind, one every so often":
//
//   { "kind": "flea", "n": 12, "gap": 16, "delay": 200 }
//
// Each group runs its own little clock, so groups overlap: a wall of
// slow hermits with fleas pouring through it. On a map with two burrows
// the groups take turns between them unless a group names its "lane".

import all from './data/waves.json';
import { game, reseed, rand } from './state.js';
import { grid } from './grid.js';
import { creeps, spawnCreep, KIND } from './creeps.js';
import { towers } from './towers.js';
import { ECO, hpMul } from './economy.js';
import { blip, banner } from './fx.js';

export const wave = { groups: [], live: false };

export const lastWave = () => all[grid.def.id].length;

// The groups of wave number w: from the data, or made up once the data runs out.
export function waveDef(w) {
  const list = all[grid.def.id];
  return w <= list.length ? list[w - 1] : endless(w, list.length);
}

// ENDLESS MODE shops for a wave. It has a budget of "threat" points that
// grows each wave, and every kind has a price (its threat in creeps.json).
// A seeded generator does the choosing, so the same wave number always
// gives the same wave.
function endless(w, last) {
  reseed(w * 7919 + game.map * 131);
  const kinds = Object.values(KIND).filter((k) => !k.child && !k.boss);
  const groups = [];
  let budget = ECO.endlessBudget + ECO.endlessStep * (w - last);
  const parts = 3 + flr(rand() * 2);
  for (let i = 0; i < parts; i++) {
    const k = kinds[flr(rand() * kinds.length)];
    const n = max(2, round(budget / parts / k.threat));
    groups.push({ kind: k.id, n, gap: max(8, round(14 / k.spd)), delay: i * 160 });
  }
  if (w % 5 === 0) groups.push({ kind: 'king', n: 1 + flr((w - last) / 10), gap: 300, delay: 60 });
  return groups;
}

// For the "next wave" strip in the top bar: [{ kind, n }], one entry per kind.
export function preview(w) {
  const out = [];
  for (const g of wave.live ? wave.groups : waveDef(w)) {
    const n = wave.live ? g.left : g.n;
    if (n <= 0) continue;
    const seen = out.find((o) => o.kind === g.kind);
    if (seen) seen.n += n; else out.push({ kind: g.kind, n });
  }
  return out;
}

export function startWave() {
  wave.groups = waveDef(game.wave).map((g, i) => ({ kind: g.kind, left: g.n, gap: g.gap, t: g.delay || 0, lane: g.lane === undefined ? i : g.lane }));
  wave.live = true;
  game.mode = 'wave';
  for (const t of towers) t.fresh = false;       // the full-price refund ends when the wave begins
  blip('horn', 30);
  banner('WAVE ' + game.wave);
}

// The button in the corner: send the wave, or (during one) change the speed.
export function go() {
  if (game.mode === 'prep') startWave();
  else if (game.mode === 'wave') { game.speed = game.speed % 3 + 1; blip('tick', 4); }
}

// Once a tick. Returns true on the tick the wave is over: every group
// has sent everyone, and nobody is left on the beach.
export function updateWaves() {
  if (!wave.live) return false;
  let waiting = 0;
  const mul = hpMul(game.wave, lastWave());
  for (const g of wave.groups) {
    if (g.left <= 0) continue;
    if (--g.t <= 0) { spawnCreep(g.kind, g.lane, mul); g.left--; g.t = g.gap; }
    waiting += g.left;
  }
  if (waiting > 0 || creeps.live > 0) return false;
  wave.live = false;
  return true;
}
`;

export const SIM = {
  'fx.js': FX,
  'damage.js': DAMAGE,
  'effects.js': EFFECTS,
  'targeting.js': TARGETING,
  'aim.js': AIM,
  'creeps.js': CREEPS,
  'shots.js': SHOTS,
  'towers.js': TOWERS,
  'economy.js': ECONOMY,
  'waves.js': WAVES,
};
