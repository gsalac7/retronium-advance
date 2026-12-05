// =====================================================================
//  terrarium-code-life.js: the game code of "Moffhollow", part 4
// ---------------------------------------------------------------------
//  Lives and stories: friendships, families, names, the moff itself,
//  the two other animals (each with a different kind of brain), the
//  chronicle, the numbers for the graph, and the book of discoveries.
// =====================================================================

export const SOCIAL = String.raw`
// sim/social.js: who likes whom.
//
// Each moff remembers the others as one number each, from -1 (can't
// stand them) to 1 (devoted): m.rel[id].v. Things done together push
// the number up or down (see the bond and squabble words in effects.js).
//
// Friendship is not a switch somebody sets. It is what we CALL two
// moffs once both numbers have drifted above 0.5, and the story lines
// ("became friends", "fell out", "made up") are written when a pair
// crosses a line. HYSTERESIS (a different line for going back) stops a
// pair on the edge from flickering between friend and not-friend.

import { world } from '../state.js';
import { tell, note, emit } from './chronicle.js';

export const FRIEND = 0.5, UNFRIEND = 0.3, RIVAL = -0.4, UNRIVAL = -0.2;
const REMEMBER = 14;          // a moff keeps track of this many others

export function rel(m, id) { return m.rel[id] || (m.rel[id] = { v: 0, s: 0 }); }
export function relOf(m, id) { const r = m.rel[id]; return r ? r.v : 0; }
export function met(m, id) { return m.rel[id] !== undefined; }

// Change how a and b feel about each other by dv, and see if that makes news.
export function bump(a, b, dv, quiet) {
  const ra = rel(a, b.id), rb = rel(b, a.id);
  ra.v = clamp(ra.v + dv, -1, 1);
  rb.v = clamp(rb.v + dv * 0.9, -1, 1);       // feelings are nearly, not exactly, mutual
  const both = (ra.v + rb.v) / 2, was = ra.s;
  let s = was;
  if (was === 1 && both < UNFRIEND) s = 0;
  if (was === -1 && both > UNRIVAL) s = 0;
  if (s === 0 && both >= FRIEND) s = 1;
  if (s === 0 && both <= RIVAL) s = -1;
  if (s === was) return;
  ra.s = rb.s = s;
  if (quiet) return;
  if (s === 1) {
    world.flags.friend = 1;
    if (ra.fell) {
      world.flags.madeup = 1;
      tell(a.name + ' and ' + b.name + ' made up, and are friends now.', 'friend', a.id);
    } else if (!a.hadFriend || !b.hadFriend) tell(a.name + ' and ' + b.name + ' became friends.', 'friend', a.id);
    a.hadFriend = b.hadFriend = 1;
    note(a, 'Made friends with ' + b.name + '.');
    note(b, 'Made friends with ' + a.name + '.');
    emit('heart', (a.x + b.x) / 2, a.y - 10);
  } else if (s === -1) {
    world.flags.rival = 1;
    ra.fell = rb.fell = 1;                     // remembered, so making up can be noticed later
    tell(a.name + ' and ' + b.name + ' fell out.', 'rival', a.id);
    note(a, 'Fell out with ' + b.name + '.');
    note(b, 'Fell out with ' + a.name + '.');
  } else if (was === 1) {
    note(a, 'Drifted apart from ' + b.name + '.');
    note(b, 'Drifted apart from ' + a.name + '.');
  }
}

// Once a day: feelings fade a little toward indifference, and the faintest are forgotten.
export function fadeFeelings(m) {
  const ids = Object.keys(m.rel);
  for (const id of ids) {
    const r = m.rel[id];
    if (+id !== m.mate && +id !== m.pa && +id !== m.pb) r.v *= 0.985;
  }
  while (ids.length > REMEMBER) {
    let faint = -1, least = 9;
    for (let i = 0; i < ids.length; i++) {
      const r = m.rel[ids[i]];
      if (r.s === 0 && abs(r.v) < least && +ids[i] !== m.mate) { least = abs(r.v); faint = i; }
    }
    if (faint < 0) break;
    delete m.rel[ids[faint]];
    ids.splice(faint, 1);
  }
}

export function friendsOf(m) {
  const out = [];
  for (const id in m.rel) if (m.rel[id].s === 1) out.push(+id);
  return out;
}
export function rivalsOf(m) {
  const out = [];
  for (const id in m.rel) if (m.rel[id].s === -1) out.push(+id);
  return out;
}
`;

export const NAMES = String.raw`
// sim/names.js: names from syllables.
//
// A name is a start, sometimes a middle, and an end, each picked from a
// short list in data/syllables.json: Mo + li + n, Bim + wick, Tu + ff.
// 22 x 11 x 14 gives over 3000 names from 46 scraps of sound.
//
// A child often takes one syllable from a parent, so families SOUND
// related: Wimlo and Wimkin, daughters of Wimsh.

import { world } from '../state.js';
import { rand, rpick, chance } from '../rng.js';
import syl from '../data/syllables.json';

export function joinName(parts) { return parts[0] + parts[1] + parts[2]; }

export function makeName(pa, pb) {
  for (let tries = 0; tries < 8; tries++) {
    const parts = [rpick(syl.start), chance(0.3) ? rpick(syl.mid) : '', rpick(syl.end)];
    if (pa && chance(0.5)) parts[0] = pa.np[0];
    else if (pb && chance(0.5)) parts[2] = pb.np[2];
    const name = joinName(parts);
    if (!world.moffs.some((m) => m.name === name)) return parts;
  }
  return [rpick(syl.start), rpick(syl.mid), rpick(syl.end)];
}
`;

export const FAMILY = String.raw`
// sim/family.js: pairs, eggs, children, growing old.
//
// INHERITANCE: for each trait a child takes ONE parent's number (a coin
// toss decides whose), plus a small random MUTATION:
//
//   child = (mother or father) + bell() * MUTATE
//
// The first version BLENDED the two parents (halfway between). It
// sounds fair and it is a trap: every child is more average than its
// parents, and after three generations the whole hollow had the same
// personality. Copying one parent keeps the variety; mutation adds new
// variety. Nothing here says which traits are good. The hollow decides
// that by who lives to have young.

import { world, DAY, N, TR, STAGE, CELL, TERR, BIOME } from '../state.js';
import { rand, randi, chance, rrange, bell } from '../rng.js';
import { now, dayOf } from './clock.js';
import { obj, addObj, countKind } from './objects.js';
import { cellOf, cellX, cellY } from './terrain.js';
import { moff, makeMoff, removeMoff } from './moffs.js';
import { rel, relOf, bump, friendsOf } from './social.js';
import { makeName, joinName } from './names.js';
import { tell, note, emit } from './chronicle.js';
import { endAction } from './actions.js';
import { countNear } from './grid.js';
import { spotNear } from './worldgen.js';

export const tune = {
  LIFE_MIN: 36, LIFE_MAX: 48,   // days a moff lives
  YOUNG: 1.5, GROWN: 4,         // age in days to stop being a baby, and to be grown
  ELDER_LEFT: 4,                // an elder for its last days
  EGG_DAYS: 1,                  // days for an egg to hatch
  EGG_GAP: 1.5,                 // days a pair waits between eggs
  MAX_KIDS: 5,
  POP_CAP: 64,                  // no eggs at all above this many moffs
  CROWD: 10,                    // no eggs with this many moffs around the burrow
  MUTATE: 0.12,                 // size of the random change to each trait
};

export function ageIn(m) { return (world.tick - m.born) / DAY; }

export function stageOf(m) {
  const age = ageIn(m);
  if (age < tune.YOUNG) return STAGE.BABY;
  if (age < tune.GROWN) return STAGE.YOUNG;
  return world.tick - m.born > m.life - tune.ELDER_LEFT * DAY ? STAGE.ELDER : STAGE.ADULT;
}

export function isKin(a, b) {
  if (a.pa === b.id || a.pb === b.id || b.pa === a.id || b.pb === a.id) return true;
  return a.pa !== 0 && (a.pa === b.pa || a.pa === b.pb || a.pb === b.pa || a.pb === b.pb);
}

export function canCourt(m, o) {
  return m.stage === STAGE.ADULT && o.stage === STAGE.ADULT && !m.mate && !o.mate && relOf(m, o.id) > 0.45 && !isKin(m, o);
}

export function pairUp(a, b) {
  if (a.mate || b.mate) return;
  a.mate = b.id; b.mate = a.id;
  world.count.pairs++;
  world.flags.pair = 1;
  // a home: one of theirs if it has room, or a new one dug where they stand
  let home = obj(a.home) || obj(b.home);
  if (!home || residents(home.id) >= 4) {
    const c = spotNear(cellOf((a.x + b.x) / 2, (a.y + b.y) / 2), 3);
    if (c >= 0) {
      home = addObj('burrow', cellX(c), cellY(c));
      note(a, 'Dug a burrow with ' + b.name + '.');
      emit('dig', home.x, home.y);
    }
  }
  if (home) a.home = b.home = home.id;
  tell(a.name + ' and ' + b.name + ' became a pair' + (home ? ', at home in the ' + BIOME[world.terr[cellOf(home.x, home.y)]] + '.' : '.'), 'pair', a.id);
  note(a, 'Paired with ' + b.name + '.');
  note(b, 'Paired with ' + a.name + '.');
}

function residents(homeId) {
  let n = 0;
  for (const m of world.moffs) if (m.home === homeId) n++;
  return n;
}

// Is this the moment for an egg? Every line here is a brake on the
// population: remove one and watch the lab's numbers change.
export function canNest(m) {
  if (!m.mate || m.stage !== STAGE.ADULT || now.season === 3 || now.night) return false;
  if (m.kids >= tune.MAX_KIDS || world.tick - m.lastEgg < tune.EGG_GAP * DAY) return false;
  if (m.n[N.FOOD] < 0.3 || m.hp < 0.7) return false;
  const p = moff(m.mate), home = obj(m.home);
  if (!p || !home || p.stage !== STAGE.ADULT || p.n[N.FOOD] < 0.2) return false;
  if (dist(m.x, m.y, p.x, p.y) > 140 || p.in) return false;
  if (world.moffs.length + countKind('egg') >= tune.POP_CAP) return false;
  return countNear(home.x, home.y, 80) < tune.CROWD;
}

export function layEgg(m) {
  const p = moff(m.mate), home = obj(m.home);
  if (!p || !home) return false;
  const egg = addObj('egg', home.x + 9, home.y + 5);
  egg.pa = m.id; egg.pb = p.id;
  egg.due = world.tick + flr(tune.EGG_DAYS * DAY);
  egg.tr = inherit(m, p);
  egg.coat = chance(0.5) ? m.coat : p.coat;
  if (chance(0.08)) egg.coat = randi(4);                 // now and then a surprise
  egg.gen = max(m.gen, p.gen) + 1;
  egg.np = makeName(m, p);
  egg.home = home.id;
  m.lastEgg = p.lastEgg = world.tick;
  note(m, 'Laid an egg with ' + p.name + '.');
  emit('egg', egg.x, egg.y);
}

export function inherit(a, b) {
  const tr = [];
  for (let i = 0; i < 6; i++) tr.push(clamp((chance(0.5) ? a.tr[i] : b.tr[i]) + bell() * tune.MUTATE, 0.02, 0.98));
  return tr;
}

export function hatch(egg) {
  const m = makeMoff(egg.x, egg.y, null, null);
  m.tr = egg.tr; m.coat = egg.coat; m.gen = egg.gen; m.np = egg.np; m.name = joinName(egg.np);
  m.pa = egg.pa; m.pb = egg.pb; m.home = obj(egg.home) ? egg.home : 0;
  m.n = [0.7, 0.8, 0.8, 0.6, 0.6, 0.6];
  m.stage = STAGE.BABY;
  m.notes = [];
  const a = moff(egg.pa), b = moff(egg.pb);
  for (const p of [a, b]) {
    if (!p) continue;
    p.kids++;
    rel(m, p.id).v = 0.8; rel(m, p.id).s = 1;
    rel(p, m.id).v = 0.8; rel(p, m.id).s = 1;
    note(p, m.name + ' hatched.');
    if (p.kids >= 3) world.flags.family = 1;
  }
  // brothers and sisters start off fond of each other
  for (const s of world.moffs) if (s !== m && s.pa === m.pa && s.pa !== 0 && !m.rel[s.id]) bump(m, s, 0.3, true);
  world.count.born++;
  world.flags.hatch = 1;
  if (m.gen >= 3) world.flags.gen3 = 1;
  const whose = a && b ? ', child of ' + a.name + ' and ' + b.name : '';
  note(m, 'Hatched' + (m.home ? ' in the ' + BIOME[world.terr[cellOf(egg.x, egg.y)]] : '') + whose + '.');
  tell(m.name + ' hatched' + whose + '.', 'born', m.id);
  emit('hatch', m.x, m.y);
}

// Growing up, growing old and dying. Called for a few moffs each tick.
export function checkLife(m) {
  const s = stageOf(m);
  if (s !== m.stage) {
    m.stage = s;
    if (s === STAGE.YOUNG) note(m, 'Left babyhood behind.');
    if (s === STAGE.ADULT) note(m, 'Is fully grown.');
    if (s === STAGE.ELDER) {
      note(m, 'Has grown old.');
      if (!world.flags.elder) tell(m.name + ' has grown old and grey.', 'age', m.id);
      world.flags.elder = 1;
    }
  }
  if (world.tick - m.born > m.life) return die(m, 'age');
  if (m.hp <= 0) return die(m, m.hurt || 'hunger');
}

const CAUSE = {
  age: (n, d) => 'Old ' + n + ' died peacefully, aged ' + d + ' days.',
  cold: (n, d) => n + ' froze, aged ' + d + ' days.',
  hunger: (n, d) => n + ' starved, aged ' + d + ' days.',
  hoom: (n, d) => n + ' was carried off by a hoom.',
};

export function die(m, why) {
  endAction(m);
  const days = flr(ageIn(m));
  tell(CAUSE[why](m.name, days), 'death', m.id);
  const p = moff(m.mate);
  if (p) { p.mate = 0; p.joy = max(0, p.joy - 0.3); note(p, 'Lost ' + m.name + '.'); }
  for (const id of friendsOf(m)) {
    const f = moff(id);
    if (f && f !== p) { f.joy = max(0, f.joy - 0.12); note(f, 'Mourned ' + m.name + '.'); }
  }
  world.count.died++;
  world.count[why] = (world.count[why] || 0) + 1;
  emit('die', m.x, m.y, m.id);
  removeMoff(m);
}

// A safety net, not a rule of nature: if the hollow is nearly empty,
// strangers arrive. A toy should never leave the player with nothing to watch.
export function wanderersArrive() {
  if (world.moffs.length >= 4) return;
  for (let i = 0; i < 3; i++) {
    const c = spotNear(world.home, 5);
    if (c < 0) continue;
    const m = makeMoff(cellX(c), cellY(c), null, null);
    m.born = world.tick - flr(rrange(4, 8) * DAY);
    m.stage = STAGE.ADULT;
    note(m, 'Wandered in from over the hill.');
  }
  world.count.moved++;
  tell('Wanderers came over the hill to settle.', 'world');
}
`;

export const MOFFS = String.raw`
// sim/moffs.js: making a moff, and the loop that runs them all.
//
// The loop is where TIME-SLICING lives. Walking and getting hungrier
// happen to every moff on every tick, because they are cheap and must
// be smooth. THINKING is dear, so it is rationed:
//
//   - a moff with nothing to do thinks, but only THINK_BUDGET of them
//     per tick; the rest wait a tick (nobody notices a 1/20 s pause)
//   - a busy moff reconsiders once every RECONSIDER ticks, and each
//     moff's turn comes on a different tick (its id decides which)
//   - growing up and dying are checked for one sixteenth of them a tick
//
// So the cost of a tick stays flat instead of spiking when sixty moffs
// all finish breakfast at once.

import { world, DAY, STAGE, N } from '../state.js';
import { rand, randi, rrange, bell } from '../rng.js';
import { decay } from './needs.js';
import { think, reconsider } from './brain.js';
import { runAction, endAction } from './actions.js';
import { separate, rescue } from './move.js';
import { makeName, joinName } from './names.js';
import { checkLife, tune as famTune, stageOf } from './family.js';
import { note } from './chronicle.js';
import actions from '../data/actions.json';

export const tune = { THINK_BUDGET: 4, RECONSIDER: 30 };
export const load_ = { thinks: 0, waits: 0 };       // for the lab: how often did someone have to wait?

const byId = new Map();
export function moff(id) { return byId.get(id); }
export function reindexMoffs() {
  byId.clear();
  for (const m of world.moffs) byId.set(m.id, m);
}

export function makeMoff(x, y) {
  const np = makeName(null, null);
  const m = {
    id: world.nextId++, name: joinName(np), np,
    x, y, px: x, py: y, face: rand() < 0.5 ? 1 : -1,
    born: world.tick, life: flr(rrange(famTune.LIFE_MIN, famTune.LIFE_MAX) * DAY), stage: STAGE.ADULT, hp: 1,
    n: [rrange(0.5, 0.9), rrange(0.6, 1), 0.8, rrange(0.4, 0.8), rrange(0.4, 0.8), rrange(0.4, 0.8)],     // the six needs
    tr: [0, 0, 0, 0, 0, 0].map(() => clamp(0.5 + bell() * 0.33, 0.04, 0.96)),                            // the six traits
    coat: randi(4),
    act: null, think: world.tick + randi(20), did: '', stuck: 0,
    rel: {}, mate: 0, home: 0, pa: 0, pb: 0, kids: 0, gen: 1, lastEgg: -99999, hadFriend: 0,
    joy: 0.6, fear: 0, fx: 0, fy: 0, hurt: '',
    in: 0, asleep: false, held: false, pose: 'idle',
    notes: [],
  };
  world.moffs.push(m);
  byId.set(m.id, m);
  note(m, 'Was one of the first in the hollow.');
  return m;
}

export function removeMoff(m) {
  const i = world.moffs.indexOf(m);
  if (i >= 0) world.moffs.splice(i, 1);
  byId.delete(m.id);
}

export function updateMoffs() {
  const ms = world.moffs, tick = world.tick;
  let thinks = 0;
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    m.px = m.x; m.py = m.y;              // where it was, so the screen can draw in-between positions
    decay(m);
    if (m.held) continue;                // in the player's hand: it can only dangle
    if (!m.act) {
      if (tick >= m.think && thinks < tune.THINK_BUDGET) { think(m); thinks++; load_.thinks++; }
      else { m.pose = 'idle'; if (tick >= m.think) load_.waits++; }
    } else if ((tick + m.id * 7) % tune.RECONSIDER === 0) reconsider(m);
    if (m.act) runAction(m);
    if (!m.in) {
      // shuffle apart on alternate ticks, unless sitting together on purpose
      if (((tick + m.id) & 1) === 0 && !(m.act && m.act.w && m.pose !== 'walk')) separate(m);
      rescue(m);
    }
  }
  // backwards, because checkLife can remove a moff from the list
  for (let i = ms.length - 1; i >= 0; i--) if (((i + tick) & 15) === 0) checkLife(ms[i]);
}

export function actName(m) { return m.act ? m.act.a : 'idle'; }
export function actTrait(m) { const a = m.act ? m.act.a : m.did; return a && actions[a] ? actions[a].trait : -1; }
`;

export const SNIBS = String.raw`
// sim/snibs.js: the beetles. The middle of the food chain.
//
// A snib eats clover, and with a full belly it splits in two. Left
// alone they multiply until the clover is gone. (Hooms eat them.)
//
// A snib does not need a clever brain, so it gets the simplest one: a
// STATE MACHINE with three states.
//
//   ROAM  fly to a spot  --arrived, clover here-->  EAT
//   EAT   munch a while  --done-->                  ROAM
//   any   --a moff comes close-->                   FLIT (dart away), then ROAM
//
// One number (s) says which state it is in, and each state has a few
// lines saying what to do and when to leave. Compare this file with
// sim/brain.js: a snib has 3 things it might do and a moff has 25, and
// that difference is the whole reason they are built differently.

import { world, CELL, CW, CH, NCELL, WPX, HPX, DAY } from '../state.js';
import { rand, randi, chance } from '../rng.js';
import { now } from './clock.js';
import { cellOf, cellX, cellY } from './terrain.js';
import { cropClover } from './plants.js';
import { countNear } from './grid.js';

const ROAM = 0, EAT = 1, FLIT = 2;
export const tune = {
  MAX: 70,
  BITE: 12,           // clover eaten per meal
  MEALS: 7,           // meals before it can split
  SPLIT: 0.5,         // chance that it does
  STARVE: 600,        // ticks without a meal before it dies
  FROST: 0.004,       // chance per tick of dying in winter
  FEW: 8,             // below this many, eggs left in the clover hatch
};

export function addSnib(x, y) {
  world.snibs.push({ x, y, px: x, py: y, tx: x, ty: y, s: ROAM, t: 0, fed: 0, empty: 0 });
}

// Three random spots nearby; fly to the greenest. Cheap, and good enough:
// snibs drift toward clover without anyone working out where "the best" is.
function pickSpot(b) {
  let best = -1, bestV = -1;
  for (let i = 0; i < 3; i++) {
    const x = clamp(flr(b.x / CELL) + randi(11) - 5, 0, CW - 1), y = clamp(flr(b.y / CELL) + randi(11) - 5, 0, CH - 1);
    const c = x + y * CW;
    if (world.clo[c] > bestV) { best = c; bestV = world.clo[c]; }
  }
  b.tx = cellX(best) + randi(9) - 4;
  b.ty = cellY(best) + randi(9) - 4;
}

export function updateSnibs() {
  const list = world.snibs, phase = world.tick & 1;
  // eggs in the clover: when hardly any snibs are left and it is not winter, a few hatch
  if (world.tick % 150 === 0 && list.length < tune.FEW && now.season !== 3) {
    const c = randi(NCELL);
    if (world.clo[c] > 100) addSnib(cellX(c), cellY(c));
  }
  for (let i = list.length - 1; i >= 0; i--) {
    if ((i & 1) !== phase) continue;          // half of them each tick, taking double steps
    const b = list[i];
    b.px = b.x; b.py = b.y;
    b.empty += 2;
    if (b.empty > tune.STARVE || (now.season === 3 && list.length > 5 && chance(tune.FROST * 2))) { list.splice(i, 1); continue; }

    if (b.s === EAT) {
      b.t -= 2;
      if (b.t <= 0) {
        if (cropClover(cellOf(b.x, b.y), tune.BITE) >= tune.BITE) { b.fed++; b.empty = 0; }
        if (b.fed >= tune.MEALS) {
          b.fed = 0;
          if (list.length < tune.MAX && now.season !== 3 && chance(tune.SPLIT)) addSnib(b.x, b.y);
        }
        b.s = ROAM;
        pickSpot(b);
      }
      continue;
    }
    // ROAM and FLIT both fly toward (tx, ty); FLIT is just faster and does not stop to eat
    const dx = b.tx - b.x, dy = b.ty - b.y, d = sqrt(dx * dx + dy * dy), speed = b.s === FLIT ? 4.4 : 1.8;
    if (d <= speed) {
      b.x = b.tx; b.y = b.ty;
      if (b.s === ROAM && world.clo[cellOf(b.x, b.y)] >= 30) { b.s = EAT; b.t = 44; }
      else { b.s = ROAM; pickSpot(b); }
    } else { b.x += dx / d * speed; b.y += dy / d * speed; }
    // startled by a moff walking past (checked now and then: it is only for show)
    if (b.s !== FLIT && ((world.tick + i) & 14) === 0 && countNear(b.x, b.y, 12) > 0) {
      b.s = FLIT;
      b.tx = clamp(b.x + randi(81) - 40, 4, WPX - 4);
      b.ty = clamp(b.y + randi(81) - 40, 4, HPX - 4);
    }
  }
}
`;

export const HOOMS = String.raw`
// sim/hooms.js: the night gliders. The top of the food chain.
//
// A hoom sleeps by day, hunts snibs by night, and if it is starving it
// will swoop at a moff that is out alone. It has more to weigh up than
// a snib and less than a moff, and its choices have a strict ORDER OF
// IMPORTANCE. That is what a BEHAVIOUR TREE is good at:
//
//   SELECTOR  "try each child in order until one works"
//     SEQUENCE  scared?   -> fly home
//     SEQUENCE  daytime?  -> fly home -> sleep
//     SEQUENCE  hungry?   -> SELECTOR
//                              SEQUENCE  find a snib -> chase it -> eat it
//                              SEQUENCE  starving? -> find a lone moff -> swoop
//     prowl
//
// A SEQUENCE runs its children in order and gives up at the first that
// fails. The tree is walked again from the top EVERY tick, so a higher
// branch (dawn breaks, a brave moff charges) takes over at once without
// any "interrupt" code. Each node answers OK, FAIL or RUN (still at it).

import { world, WPX, HPX, DAY, CELL, TR, STAGE, NCELL, TERR } from '../state.js';
import { rand, randi, chance } from '../rng.js';
import { now } from './clock.js';
import { cellX, cellY } from './terrain.js';
import { near, countNear } from './grid.js';
import { tell, note, emit } from './chronicle.js';

const OK = 1, FAIL = 0, RUN = 2;
export const tune = {
  MAX: 4,
  MEAL: DAY / 5,        // ticks of life one snib is worth: a hoom needs five a day to break even
  FULL: 2.2 * DAY,      // fat above this: not hungry
  BROOD: 2 * DAY,       // fat above this: raises a young one (which costs a day of fat)
  STARVING: 0.3 * DAY,  // fat below this: desperate enough to swoop at a moff
  NIP: 0.22,            // health a swoop costs the moff
  PER: 18,              // one more hoom is drawn in for every this many snibs
};
const around = [];

// ---- the two kinds of branch ----
const selector = (...kids) => (h) => {
  for (const k of kids) { const r = k(h); if (r !== FAIL) return r; }
  return FAIL;
};
const sequence = (...kids) => (h) => {
  for (const k of kids) { const r = k(h); if (r !== OK) return r; }
  return OK;
};

// ---- the leaves: questions (OK or FAIL) and jobs (OK when done, RUN while at it) ----
function flyTo(h, x, y, speed) {
  const dx = x - h.x, dy = y - h.y, d = sqrt(dx * dx + dy * dy);
  if (abs(dx) > 1) h.face = dx > 0 ? 1 : -1;
  if (d <= speed) { h.x = x; h.y = y; return OK; }
  h.x += dx / d * speed; h.y += dy / d * speed;
  return RUN;
}
const scared = (h) => (h.scared > 0 ? (h.scared--, OK) : FAIL);
const daytime = () => (now.light > 0.45 ? OK : FAIL);
const flyHome = (h) => { h.mode = h.scared > 0 ? 'flee' : 'home'; return flyTo(h, h.hx, h.hy, h.scared > 0 ? 2.6 : 1.6); };
const sleep = (h) => { h.mode = 'sleep'; return RUN; };
const hungry = (h) => (h.fat < tune.FULL ? OK : FAIL);
const starving = (h) => (h.fat < tune.STARVING && world.tick - h.swooped > DAY * 0.8 ? OK : FAIL);

function findSnib(h) {
  let best = -1, bestD = 150;
  for (let i = 0; i < world.snibs.length; i++) {
    const d = dist(h.x, h.y, world.snibs[i].x, world.snibs[i].y);
    if (d < bestD) { best = i; bestD = d; }
  }
  h.prey = best;
  return best >= 0 ? OK : FAIL;
}
function chaseSnib(h) {
  const b = world.snibs[h.prey];
  h.mode = 'hunt';
  return flyTo(h, b.x, b.y, 2.3);
}
function eatSnib(h) {
  world.snibs.splice(h.prey, 1);
  h.fat = min(h.fat + tune.MEAL, 2.5 * DAY);
  emit('snap', h.x, h.y);
  return OK;
}
function findMoff(h) {
  let best = null, bestD = 220;
  for (const m of world.moffs) {
    if (m.in || m.held || m.stage === STAGE.BABY) continue;
    const d = dist(h.x, h.y, m.x, m.y);
    if (d < bestD && countNear(m.x, m.y, 40) < 3) { best = m; bestD = d; }      // only one out alone
  }
  h.moff = best;
  return best ? OK : FAIL;
}
function swoop(h) {
  const m = h.moff;
  h.mode = 'stalk';
  if (flyTo(h, m.x, m.y, 1.7) !== OK && dist(h.x, h.y, m.x, m.y) > 7) return RUN;
  m.hp -= tune.NIP;
  m.hurt = 'hoom';
  m.fear = 1; m.fx = h.x; m.fy = h.y;
  h.swooped = world.tick;               // one swoop a night is its limit
  h.scared = 300;                       // and it flaps off home
  note(m, 'Was nipped by a hoom.');
  tell('A hungry hoom swooped at ' + m.name + '.', 'hoom', m.id);
  emit('nip', m.x, m.y);
  return OK;
}
function prowl(h) {
  h.mode = 'prowl';
  if (flyTo(h, h.tx, h.ty, 1.1) === OK || h.tx === 0) { h.tx = 20 + randi(WPX - 40); h.ty = 20 + randi(HPX - 40); }
  return RUN;
}

const tree = selector(
  sequence(scared, flyHome),
  sequence(daytime, flyHome, sleep),
  sequence(hungry, selector(
    sequence(findSnib, chaseSnib, eatSnib),
    sequence(starving, findMoff, swoop),
  )),
  prowl,
);

export function addHoom() {
  // a den: by some reeds if there are any, else anywhere dry
  const reeds = world.objs.filter((o) => o.k === 'reed');
  const den = reeds.length ? reeds[randi(reeds.length)] : { x: 20 + randi(WPX - 40), y: 20 + randi(HPX - 40) };
  world.hooms.push({ id: world.nextId++, x: den.x, y: den.y - 6, px: den.x, py: den.y - 6, hx: den.x, hy: den.y - 6, face: 1, mode: 'sleep', fat: DAY, scared: 0, swooped: -9999, tx: 0, ty: 0 });
}

export function updateHooms() {
  const list = world.hooms;
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i];
    h.px = h.x; h.py = h.y;
    h.fat--;
    tree(h);
    h.prey = -1; h.moff = null;                // the tree finds them afresh each tick; nothing stale is kept
    // moffs that see a hunting hoom get a fright (the brave ones less so)
    if ((h.mode === 'hunt' || h.mode === 'stalk') && (world.tick & 7) === 0) {
      for (const m of near(h.x, h.y, 48, around)) {
        m.fear = max(m.fear, (h.mode === 'stalk' ? 0.9 : 0.55) - m.tr[TR.BRAVE] * 0.4);
        m.fx = h.x; m.fy = h.y;
      }
    }
    if (h.fat > tune.BROOD && list.length < tune.MAX) { h.fat -= DAY; addHoom(); }
    if (h.fat <= 0) list.splice(i, 1);                   // nothing to eat here: it moves on
  }
  // an empty sky with plenty of beetles below soon draws a new hoom
  if (world.tick % (DAY / 2) === 0 && list.length < min(tune.MAX, flr(world.snibs.length / tune.PER)) && chance(0.5)) addHoom();
}
`;

export const CHRONICLE = String.raw`
// sim/chronicle.js: the story so far.
//
// The simulation never draws or makes a sound. When something happens
// it says so in one of three ways, and the screen decides what to do:
//
//   tell(text)   a line in the CHRONICLE: the notable events, kept and saved
//   note(m, t)   a line in one moff's own LIFE HISTORY
//   emit(type)   a passing EVENT (a munch, a splash, a heart): view/fx.js
//                turns these into sounds and sparkles, then forgets them
//
// Events are not part of the world: they are not saved, and with the
// screen off they pile up to a limit and are ignored.

import { world } from '../state.js';

export const events = [];

export function tell(text, kind, id) {
  world.chron.push({ t: world.tick, s: text, k: kind || 'world', id: id || 0 });
  if (world.chron.length > 80) world.chron.shift();
  emit('tell', 0, 0, text);
}

export function note(m, text) {
  m.notes.push([world.tick, text]);
  if (m.notes.length > 9) m.notes.splice(1, 1);      // keep the first line: how it came into the world
}

export function emit(type, x, y, a) {
  if (events.length < 100) events.push({ type, x, y, a });
}
`;

export const STATS = String.raw`
// sim/stats.js: numbers over time.
//
// Eight times a day the world is counted and the counts are kept, 160
// of each (twenty days). The graph page draws them, and the lab reads
// them to tell a steady world from one that explodes or dies out.

import { world, DAY } from '../state.js';
import { averageClover, totalFruit } from './plants.js';

const KEEP = 160;
export const EVERY = DAY / 8;

export function sample() {
  const h = world.hist;
  push(h.pop, world.moffs.length);
  push(h.clover, round(averageClover()));
  push(h.fruit, totalFruit());
  push(h.snibs, world.snibs.length);
  push(h.hooms, world.hooms.length);
  world.count.peak = max(world.count.peak, world.moffs.length);
}
function push(list, v) {
  list.push(v);
  if (list.length > KEEP) list.shift();
}
`;

export const BOOK = String.raw`
// sim/book.js: discoveries and wishes.
//
// There is no way to lose and nothing to win, so the book is where
// direction comes from: a list of things that CAN happen, ticked off
// the first time each one does. It never tells the player what to do
// next; it just notices.
//
// Each row of data/book.json names a test WORD; the table below turns
// the word into a question about the world.

import { world, YEAR, TERR } from '../state.js';
import { now } from './clock.js';
import { cellOf } from './terrain.js';
import { friendsOf } from './social.js';
import { tell, emit } from './chronicle.js';
import book from '../data/book.json';

const flag = (name) => () => !!world.flags[name];
const TESTS = {
  friend: flag('friend'), rival: flag('rival'), madeup: flag('madeup'), pair: flag('pair'), hatch: flag('hatch'),
  gen3: flag('gen3'), family: flag('family'), elder: flag('elder'), poke: flag('poke'), shoo: flag('shoo'), stars: flag('stars'),
  winter: flag('winter'),
  pop20: () => world.moffs.length >= 20,
  pop30: () => world.moffs.length >= 30,
  year: () => now.day >= YEAR,
  biomes: () => {
    let seen = 0;
    for (const o of world.objs) if (o.k === 'burrow') seen |= 1 << world.terr[cellOf(o.x, o.y)];
    return (seen & 30) === 30;         // bits 1-4: sand, grass, moss, rock
  },
};

export const STATS = {
  pop: () => world.moffs.length,
  burrows: () => world.objs.filter((o) => o.k === 'burrow').length,
  gen: () => world.moffs.reduce((g, m) => max(g, m.gen), 0),
  popular: () => world.moffs.reduce((n, m) => max(n, friendsOf(m).length), 0),
  friendships: () => world.moffs.reduce((n, m) => n + friendsOf(m).length, 0) / 2,
};

export function checkBook() {
  for (const d of book.discoveries) {
    if (world.book[d.id] !== undefined || !TESTS[d.test]()) continue;
    world.book[d.id] = world.tick;
    tell('Discovery: ' + d.name + '.', 'book');
    emit('discover', 0, 0, d.name);
  }
  for (const w of book.wishes) {
    if (world.wishes[w.id] !== undefined || STATS[w.stat]() < w.goal) continue;
    world.wishes[w.id] = world.tick;
    world.maxEnergy += 10;                 // a wish come true makes the hand a little stronger
    tell('A wish came true: ' + w.text + '.', 'book');
    emit('discover', 0, 0, w.text);
  }
  if (!world.thriving && Object.keys(world.book).length === book.discoveries.length) {
    world.thriving = true;
    tell('Every discovery made. The hollow is thriving.', 'book');
    emit('thriving', 0, 0);
  }
}

export function foundCount() { return Object.keys(world.book).length; }
`;
