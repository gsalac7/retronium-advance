// =====================================================================
//  hollowlight-code-items.js: the game code of "Hollowlight", part 2
// ---------------------------------------------------------------------
//  The item rules engine: items.js, effects.js and synergies.js. Each
//  constant is one file of the finished project, as text (no backticks
//  or dollar-braces inside).
// =====================================================================

export const ITEMS_FILE = String.raw`
// items.js: picking items up, and adding them all together.
//
// THE IDEA. An item is not code. It is a row in data/items.json with up
// to four small parts:
//
//   add    numbers ADDED to the hero's stats        { "pierce": 2 }
//   mul    numbers the stats are MULTIPLIED by      { "dmg": 1.7 }
//   gain   things handed over once                  { "maxHp": 1 }
//   on     things to do when something happens      { "kill": [ { "do": "nova", "n": 5 } ] }
//
// recompute() starts from BASE and folds every held item in. Nothing
// else in the game asks "does the hero have the Needle?": the spark code
// asks "how much pierce?", and it does not care which items the number
// came from. That is the whole trick behind items that combine: two
// items never need to know about each other, because they only ever
// meet as numbers on the same spark.

import ITEMS from './data/items.json';
import { run, stats, meta, saveMeta, hero, C } from './state.js';
import { ACTIONS, USES } from './effects.js';
import { checkSynergies } from './synergies.js';
import { banner, snd, ring, hitstop } from './fx.js';

// find an item by its id
export const ITEM = {};
for (const it of ITEMS) ITEM[it.id] = it;
export const ALL_ITEMS = ITEMS;

// The lamplighter with empty pockets.
//   dmg      damage of one spark            rate     frames between volleys (smaller = faster)
//   speed    pixels a frame                 range    frames a spark lives
//   size     extra radius                   shots    sparks in a volley; back: extra ones fired behind
//   pierce, bounce, split, homing, burn, chill, chain, boomerang, trail: the spark's tricks (0 = off)
//   orbit    how many motes circle the hero
const BASE = {
  dmg: 3, rate: 15, speed: 3.3, range: 44, size: 0, shots: 1, back: 0, knock: 1, crit: 0,
  pierce: 0, bounce: 0, split: 0, homing: 0, burn: 0, chill: 0, chain: 0, boomerang: 0, trail: 0, orbit: 0,
  move: 1.25, dodgeCd: 38, iframes: 60, magnet: 30, bombDmg: 22, bombR: 30,
};

export function recompute() {
  Object.assign(stats, BASE);
  // every "add" first, then every "mul": that way the order you found things in never matters
  for (const id of run.items) {
    const add = ITEM[id].add;
    if (add) for (const k in add) stats[k] += add[k];
  }
  for (const id of run.items) {
    const mul = ITEM[id].mul;
    if (mul) for (const k in mul) stats[k] *= mul[k];
  }
  stats.rate = max(5, stats.rate);       // a floor, so stacking can never make the game unplayable
  stats.dmg = max(1, stats.dmg);
  stats.speed = min(6, stats.speed);
}

export function has(id) {
  return run.items.includes(id) || run.active === id;
}

// Hand an item to the hero.
export function give(id) {
  const it = ITEM[id];
  if (it.active) {
    run.active = id;                     // you hold one active item: a new one replaces it
    run.charge = it.active.charge;       // and arrives ready to use
  } else {
    run.items.push(id);
  }
  if (it.gain) {
    if (it.gain.maxHp) run.maxHp = min(8, run.maxHp + it.gain.maxHp);
    if (it.gain.hp) run.hp = min(run.maxHp, run.hp + it.gain.hp);
    if (it.gain.bombs) run.bombs += it.gain.bombs;
  }
  recompute();
  if (!meta.found.includes(id)) {        // remembered for the title screen's "found" row
    meta.found.push(id);
    saveMeta();
  }
  banner(it.name, it.text, C.YELLOW);
  snd('item', 4);
  hitstop(10);                           // the world holds its breath for a moment
  ring(hero.x, hero.y, 4, 30, 16, C.YELLOW);
  burst(hero.x, hero.y - 8, [C.CREAM, C.YELLOW, C.ORANGE], 16, { speed: 2, life: 26 });
  for (const s of checkSynergies()) {
    banner('SYNERGY: ' + s.name, s.text, C.SKY);
    snd('syn', 6);
  }
}

// Something happened ("kill", "hit", "dodge", "clear", "hurt"): let every held item answer.
// ctx says where: { x, y } and, when there is one, the creature e and the spark's gen.
export function emit(event, ctx) {
  for (const id of run.items) {
    const list = ITEM[id].on && ITEM[id].on[event];
    if (!list) continue;
    for (const a of list) ACTIONS[a.do](a, ctx);
  }
}

// The L button.
export function useActive() {
  const it = run.active && ITEM[run.active];
  if (!it) return;
  if (run.charge < it.active.charge) { snd('nope', 6); return; }
  run.charge = 0;
  snd('active', 4);
  USES[it.active.do]();
}

// Pick n items the hero does not hold and has not been offered on this floor.
// r is a seeded generator, so the same seed offers the same things.
export function offer(r, n, offered) {
  const pool = [];
  for (const it of ITEMS) if (!has(it.id) && !offered.includes(it.id)) pool.push(it.id);
  r.shuffle(pool);
  const got = pool.slice(0, n);
  for (const id of got) offered.push(id);
  return got;
}
`;

export const EFFECTS = String.raw`
// effects.js: what the "do" words in data/items.json mean.
//
// An item says   "on": { "kill": [ { "do": "nova", "n": 5, "dmg": 0.5 } ] }
// and emit("kill", ctx) in items.js looks "nova" up in ACTIONS below.
// To invent a new kind of effect, add one function here; every item can
// then use it on any event.
//
// Notice that the effects fire ORDINARY SPARKS and ORDINARY BLASTS.
// A Bellows ring is made of real sparks, so it pierces if you hold the
// Needle, burns if you hold the Tinderbox, and so on. Nobody wrote
// "Bellows + Tinderbox": it falls out of the parts.

import { run, stats, hero, C } from './state.js';
import { rng } from './rng.js';
import { nova, fireShot } from './shots.js';
import { queueBlast } from './bombs.js';
import { drop } from './pickups.js';
import { enemies } from './enemies/base.js';
import { hitEnemy } from './enemies/damage.js';
import { clearEshots } from './eshots.js';
import { snd, ring, flash, floatText } from './fx.js';

export const ACTIONS = {
  // a ring of n sparks. gen counts how many effects deep we are: see shots.js
  nova(a, c) { nova(c.x, c.y, a.n, a.dmg, (c.gen || 0) + 1); },
  // an explosion, a few frames later (so chains of them ripple instead of all going at once)
  blast(a, c) { queueBlast(c.x, c.y, a.r, stats.dmg * a.dmg, 6, {}); },
  rush(a) { run.rush = max(run.rush, a.frames); },
  coin(a, c) { if (rng.roll.chance(a.chance)) drop('coin', c.x, c.y); },
  heart(a, c) { if (rng.roll.chance(a.chance)) drop('heart', c.x, c.y); },
  bomb(a) { if (rng.roll.chance(a.chance)) { run.bombs++; floatText('+1 POT', hero.x, hero.y - 14, C.CREAM); } },
  mend() {
    if (run.hp < run.maxHp) { run.hp++; snd('heart', 4); floatText('+1', hero.x, hero.y - 14, C.RED); }
    else { run.coins += 2; floatText('+2', hero.x, hero.y - 14, C.YELLOW); }
  },
  shield() {
    run.shield = 1;
    ring(hero.x, hero.y, 22, 8, 14, C.SKY);
  },
  stun(a, c) { if (c.e && !c.e.boss && rng.roll.chance(a.chance)) c.e.stun = max(c.e.stun, a.frames); },
};

// The four active items.
export const USES = {
  sun() {
    flash(0.7, 31, 28, 12);
    shake(4, 14);
    ring(hero.x, hero.y, 10, 160, 22, C.YELLOW);
    clearEshots(true);
    const n = enemies.length;            // only those here now: not anything this spawns
    for (let i = 0; i < n; i++) hitEnemy(enemies[i], 10 + stats.dmg * 2, { kind: 'sun', burn: stats.burn, chill: stats.chill });
  },
  slow() {
    run.slowT = 240;                     // enemies/base.js and eshots.js run at 40% while this counts down
    ring(hero.x, hero.y, 6, 120, 30, C.SKY);
  },
  tea() {
    if (run.hp < run.maxHp) run.hp++;
    snd('heart', 6);
    floatText('+1', hero.x, hero.y - 14, C.RED);
    burst(hero.x, hero.y - 6, [C.CREAM, C.PINK, C.RED], 12, { speed: 1.2, life: 30, gravity: -0.03 });
  },
  moths() {
    for (let i = 0; i < 6; i++) fireShot(hero.x, hero.y, i * PI / 3, { dmg: 1.3, gen: 1, homing: 0.15, life: 2.6, speed: 0.6 });
  },
};
`;

export const SYNERGIES_FILE = String.raw`
// synergies.js: the NAMED combinations.
//
// Most combining needs no code at all (see items.js). These few are
// extra: hold items with both TAGS of a synergy and something new
// switches on, announced by name. They look for tags, not item ids, so
// a new item tagged "fire" joins Steam Burst and Wildfire for free.
//
// This file only keeps the switches (syn.steam, syn.pinball...). Each
// one is read at the spot in the game where its trick happens:
//
//   steam, shatter       enemies/damage.js   hitEnemy()
//   wildfire             enemies/damage.js   killEnemy()
//   storm                trails.js         updateMotes()
//   pinball, swarm, comet, volley   shots.js
//   choir                player.js         hurtHero()

import SYNERGIES from './data/synergies.json';
import { run } from './state.js';
import { ITEM } from './items.js';

export const ALL_SYNERGIES = SYNERGIES;
export const syn = {};       // syn.steam === true while Steam Burst is active

// Does any held item carry this tag?
function holdsTag(tag) {
  for (const id of run.items) if (ITEM[id].tags.includes(tag)) return true;
  return false;
}

// Work the switches out again. Gives back the synergies that have JUST switched on.
export function checkSynergies() {
  const fresh = [];
  for (const s of SYNERGIES) {
    const on = s.needs.every(holdsTag);
    if (on && !syn[s.id]) fresh.push(s);
    syn[s.id] = on;
  }
  return fresh;
}

export function activeSynergies() {
  return SYNERGIES.filter((s) => syn[s.id]);
}
`;
