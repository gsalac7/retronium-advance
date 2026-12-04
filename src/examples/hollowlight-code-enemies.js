// =====================================================================
//  hollowlight-code-enemies.js: the game code of "Hollowlight", part 5
// ---------------------------------------------------------------------
//  The creatures: enemies/base.js (what they all share), enemies/kinds.js
//  (the list) and one file per kind. Each constant is one file of the
//  finished project, as text (no backticks or dollar-braces inside).
// =====================================================================

export const BASE = String.raw`
// enemies/base.js: what every creature shares.
//
// A creature is a plain object in the "enemies" list. Its numbers come
// from data/enemies.json; its behaviour comes from a small object in
// its own file (dust.js, ratchet.js...) with these parts, all optional
// except update:
//
//   init(e)        set it up
//   update(e, k)   think and move. k is the speed of time for this
//                  creature: 1 normally, less when chilled or slowed.
//   block(e, src)  true if this hit bounces off (the warden's lid)
//   die(e)         its last act (the gloop splits)
//   under(e)       draw something beneath it (a warning line)
//   over(e)        draw something on top (a lid, dizzy stars)
//
// Every kind is a STATE MACHINE: e.state names what it is doing, e.t
// counts frames in that state, go(e, "next") moves on. And every kind
// follows one rule: an attack is always announced. go(e, "tell", true)
// makes the creature flicker orange until it acts.
//
// This file does spawning, the helpers the kind files use, and the
// shared part of every frame (burning, freezing, being shoved, touching
// the hero). Two neighbours do the rest:
//   damage.js   hitEnemy() and killEnemy(): all damage, and dying well
//   draw.js     drawing them

import ENEMIES from '../data/enemies.json';
import BOSSES from '../data/bosses.json';
import { KINDS } from './kinds.js';
import { hero, run, world, C } from '../state.js';
import { rng } from '../rng.js';
import { slide } from '../walls.js';
import { hurtHero } from '../player.js';
import { hitEnemy } from './damage.js';
import { snd } from '../fx.js';

export const enemies = [];
const INFO = {};
for (const d of ENEMIES) INFO[d.id] = d;
for (const d of BOSSES) INFO[d.id] = Object.assign(d, { boss: true });
let nextId = 1;

export function clearEnemies() {
  enemies.length = 0;
}

// Make a creature. It does not appear at once: for spawnT frames a shimmer
// shows where it WILL be, so nothing ever pops up under your feet.
export function spawn(kind, x, y, opts) {
  if (enemies.length >= 30) return null;
  const d = INFO[kind];
  const e = {
    kind, d, x, y, id: nextId++,
    r: d.r, spd: d.spd, mass: d.mass, fly: !!d.fly, boss: !!d.boss,
    hp: ceil(d.hp * (d.boss ? 1 : world.def.hpMul)),
    state: 'idle', t: 0, n: 0, c: 0, tell: false,
    spawnT: 45, seed: rng.roll.next(),
    kx: 0, ky: 0,                    // being shoved
    flash: 0, shown: 0,              // frames of white flash; frames the health bar stays up
    burn: 0, burnT: 0, chill: 0, cold: 0, frozen: 0, stun: 0, moteT: -99,
    gone: false,                     // true while it cannot be touched (mid-jump, mid-blink)
    air: false,                      // gone, but still drawn (a jump)
    contact: true,                   // does touching it hurt?
    sx: 1, sy: 1, scale: 1, lift: 0, jx: 0, flip: false,   // how it is drawn: squash, stretch, height, jitter
    dead: false,
  };
  Object.assign(e, opts);
  if (KINDS[kind].init) KINDS[kind].init(e);
  e.maxHp = e.hp;
  enemies.push(e);
  return e;
}

// ---- helpers for the kind files ----

export function go(e, state, tell) { e.state = state; e.t = 0; e.n = 0; e.c = 0; e.tell = !!tell; }
// How fast time runs for the whole room: slower while the Windup Key is ticking.
// (e.t also slows with chill; things that must stay in step with a warning use this instead.)
export function clock() { return run.slowT > 0 ? 0.4 : 1; }
export function toHero(e) { return atan2(hero.y - e.y, hero.x - e.x); }
export function heroDist(e) { return dist(e.x, e.y, hero.x, hero.y); }
// walk toward a point, sliding along walls
export function seek(e, tx, ty, spd) {
  const d = dist(e.x, e.y, tx, ty) || 1;
  e.flip = tx < e.x;
  return slide(e, (tx - e.x) / d * spd, (ty - e.y) / d * spd, e.r - 1, e.fly);
}

// The nearest creature to a point that can be hit, within maxD. skip is a list of ids to ignore.
export function nearest(x, y, maxD, skip) {
  let best = null, bestD = maxD;
  for (const e of enemies) {
    if (e.dead || e.gone || e.spawnT > 0 || (skip && skip.includes(e.id))) continue;
    const d = dist(x, y, e.x, e.y);
    if (d < bestD) { best = e; bestD = d; }
  }
  return best;
}

export function updateEnemies() {
  const slow = run.slowT > 0 ? 0.4 : 1;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.dead) continue;
    if (e.spawnT > 0) {
      if (--e.spawnT === 0) { burst(e.x, e.y, [C.CREAM, C.GREY], 8, { speed: 1.4, life: 14 }); snd('spawn', 6); }
      continue;
    }
    if (e.flash > 0) e.flash--;
    if (e.shown > 0) e.shown--;
    if (e.burnT > 0) {
      // BURN: a tick of damage every half second, for three seconds
      e.burnT--;
      if (e.burnT % 30 === 0) { hitEnemy(e, e.burn, { kind: 'burn' }); if (e.dead) continue; }
      if (e.burnT % 5 === 0) burst(e.x + rnd(8) - 4, e.y - e.lift - 2, [C.SPARK + 4, C.SPARK + 6, C.SPARK + 7], 1, { speed: 0.4, life: 14, gravity: -0.05 });
    }
    if (e.chill > 0) e.chill--;
    if (e.kx || e.ky) {
      slide(e, e.kx, e.ky, e.r - 1, e.fly);
      e.kx *= 0.78; e.ky *= 0.78;
      if (abs(e.kx) + abs(e.ky) < 0.1) e.kx = e.ky = 0;
    }
    if (e.frozen > 0) { e.frozen--; continue; }
    if (e.stun > 0) { e.stun--; continue; }
    const k = slow * (e.chill > 0 ? (e.boss ? 0.8 : 0.55) : 1);
    e.t += k;
    KINDS[e.kind].update(e, k);
    if (e.dead) continue;
    if (e.contact && !e.gone && heroDist(e) < e.r + 3) hurtHero(1, e.x, e.y);
  }
  // creatures on foot nudge each other apart, so they never stack into one blob
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (a.boss || a.gone || a.spawnT > 0 || a.mass > 50) continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (b.boss || b.gone || b.spawnT > 0 || b.mass > 50) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = sqrt(dx * dx + dy * dy) || 1, want = a.r + b.r;
      if (d >= want) continue;
      const push = (want - d) * 0.25;
      slide(a, -dx / d * push, -dy / d * push, a.r - 1, a.fly);
      slide(b, dx / d * push, dy / d * push, b.r - 1, b.fly);
    }
  }
  for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);
}
`;

export const DAMAGE = String.raw`
// enemies/damage.js: hurting creatures, and making it feel good.
//
// ALL damage to creatures goes through hitEnemy(): sparks, blasts,
// drips, motes, arcs, burning. That one doorway is why effects combine.
// Burn, chill and chain ride along on whatever did the hitting (the
// "src"), so a Bellows spark or a mote sets things alight exactly as a
// hand-fired spark does. It is also where most of the FEEL is: every
// line marked FEEL below changes nothing about the rules.

import { KINDS } from './kinds.js';
import { enemies } from './base.js';
import { run, stats, C } from '../state.js';
import { emit } from '../items.js';
import { syn } from '../synergies.js';
import { nova } from '../shots.js';
import { queueBlast } from '../bombs.js';
import { clearEshots } from '../eshots.js';
import { dropLoot } from '../pickups.js';
import { fx, hitstop, ring, puff, bolt, snd, flash, floatText } from '../fx.js';

// src says what hit it: { kind: 'shot' | 'blast' | 'drip' | 'mote' | 'arc' | 'burn' | 'steam' | 'sun',
//   dx, dy (which way to shove), burn, chill, chain, gen, crit, knock }
// Gives back false if the hit did not land.
export function hitEnemy(e, dmg, src) {
  if (e.dead || e.gone || e.spawnT > 0) return false;
  const K = KINDS[e.kind];
  if (K.block && K.block(e, src)) {
    snd('ping', 6);
    burst(e.x, e.y, [C.CREAM, C.GREY], 4, { speed: 1.5, life: 8 });
    return false;
  }
  // CHILL slows; enough of it freezes solid (bosses only ever slow)
  if (src.chill) {
    e.chill = 220;
    if (!e.frozen && !e.boss && (e.cold += src.chill) >= 2 + ceil(e.maxHp / 10)) {
      e.frozen = 110; e.cold = -2;
      snd('freeze', 6);
      ring(e.x, e.y, e.r + 6, e.r, 8, C.SPARK + 8);
    }
  }
  // synergy: Shatter. A spark on a frozen creature hits three times as hard and throws ice.
  if (syn.shatter && e.frozen > 0 && src.kind === 'shot') {
    dmg *= 3;
    e.frozen = 0;
    nova(e.x, e.y, 6, 0.5, 2);
    burst(e.x, e.y, [C.SPARK + 2, C.SPARK + 8, C.SPARK + 9], 14, { speed: 2.4, life: 18, size: 2 });
    snd('freeze', 6);
  }
  if (src.burn) { e.burn = max(e.burn, src.burn); e.burnT = 181; }
  // synergy: Steam Burst. Fire and ice on one creature cancel out in a scalding puff.
  if (syn.steam && e.burnT > 0 && e.chill > 0) {
    e.burnT = e.burn = e.chill = 0;
    e.cold = min(e.cold, 0);
    queueBlast(e.x, e.y, 26, stats.dmg * 2 + 4, 4, { kind: 'steam' });
    ring(e.x, e.y, 4, 26, 12, C.CREAM);
    snd('steam', 6);
  }

  e.hp -= dmg;
  e.flash = 5;                       // FEEL: white for 5 frames. The cheapest, most important trick.
  e.shown = 100;
  if (src.dx !== undefined && !e.boss) {           // FEEL: shoved along the spark's path; heavy things less
    const kn = (src.knock || 1) * 2.2 / e.mass;
    e.kx += src.dx * kn; e.ky += src.dy * kn;
  }
  if (src.kind !== 'burn') {
    snd('hit', 6);
    burst(e.x, e.y - e.lift, [C.SPARK + 2, C.SPARK + 4], 3, { speed: 1.4, life: 9 });
  }
  if (src.crit) floatText('CRIT', e.x, e.y - e.r - 8, C.YELLOW);
  if (src.kind === 'shot' || src.kind === 'mote') emit('hit', { x: e.x, y: e.y, e, gen: src.gen || 0 });
  // CHAIN: arc to the nearest others. The arcs carry burn and chill, but never arc again.
  if (src.chain > 0) {
    let left = src.chain;
    for (const o of enemies) {
      if (left <= 0) break;
      if (o === e || o.dead || o.gone || o.spawnT > 0 || dist(o.x, o.y, e.x, e.y) > 56) continue;
      left--;
      bolt(e.x, e.y, o.x, o.y, C.SPARK + 10);
      snd('zap', 6);
      hitEnemy(o, dmg * 0.5, { kind: 'arc', burn: src.burn, chill: src.chill, gen: 1 });
    }
  }
  if (e.hp <= 0 && !e.dead) killEnemy(e, src);
  return true;
}

// FEEL: a kill is seven small things in the same frame.
export function killEnemy(e, src) {
  e.dead = true;
  run.kills++;
  fx.combo++; fx.comboT = 100;
  hitstop(e.boss ? 16 : e.maxHp >= 14 ? 4 : 3);                 // 1. time stops for a blink
  shake(e.boss ? 7 : 1.5 + min(2.5, e.r / 3), e.boss ? 30 : 8);  // 2. the screen jolts, more for big things
  const body = e.d.pal * 16;
  burst(e.x, e.y, [C.SPARK + 2, body + 5, body + 4, body + 3], 8 + e.r, { speed: 2.2, life: 22, size: 2 });   // 3. chunks in its own colours
  burst(e.x, e.y, [C.SPARK + 3, C.SPARK + 5], 8, { speed: 3.2, life: 12 });                               // 4. and fast fine sparks
  ring(e.x, e.y, e.r, e.r * 3.2, 10, C.SPARK + 2);              // 5. a ring pops outward
  puff(e.d.tile, e.x, e.y - e.lift, e.boss ? 4 : 2, e.scale);   // 6. its shape swells, white, and is gone
  snd(e.boss ? 'bigkill' : 'kill', 5);                          // 7. a thump, and over it a note that
  sound(4, 72 + min(12, fx.combo - 1), 0.09, 0.6, { inst: 'blip' });   // climbs with every quick kill
  if (KINDS[e.kind].die) KINDS[e.kind].die(e, src);
  dropLoot(e);
  emit('kill', { x: e.x, y: e.y, e, gen: src.gen || 0 });       // items that answer to a kill
  if (syn.wildfire && e.burnT > 0) queueBlast(e.x, e.y, 28, stats.dmg * 1.5, 5, { burn: 4 });   // synergy: Wildfire
  if (e.boss) {
    // a boss takes its shots and its helpers with it
    clearEshots(true);
    flash(0.8, 31, 31, 31);
    for (const o of enemies) if (!o.dead && !o.boss) killEnemy(o, { kind: 'blast' });
  }
}
`;

export const DRAW = String.raw`
// enemies/draw.js: drawing the creatures.
//
// Each creature has ONE picture. Everything else is done to it here:
// squashed and stretched from its feet, lifted off the ground, flipped,
// and above all RECOLOURED. The same tiles are drawn with an all-white
// palette for a hit flash, an icy one when frozen, and an orange one
// while it winds up an attack. No extra art for any of it.

import { KINDS } from './kinds.js';
import { enemies } from './base.js';
import { PAL, C } from '../state.js';

export function drawEnemies() {
  for (const e of enemies) {
    if (e.spawnT > 0) {
      // the shimmer that says "something is about to be here"
      const p = e.spawnT / 45;
      circ(e.x, e.y, 3 + p * 7, frame() % 4 < 2 ? C.CREAM : C.GREY);
      pset(e.x + cos(e.spawnT * 0.4) * 5, e.y + sin(e.spawnT * 0.4) * 5, C.CREAM);
      continue;
    }
    const K = KINDS[e.kind];
    if (K.under) K.under(e);
    if (e.gone && !e.air) continue;
    const w = e.boss ? 4 : 2, half = w * 4;
    rectfill(e.x - e.r * e.scale, e.y + e.r * e.scale - 1, e.r * 2 * e.scale, 2, C.SHADOW);
    // which palette: the same picture drawn all white (hit), icy (frozen) or orange (about to attack)
    let pal = e.d.pal;
    if (e.flash > 0) pal = PAL.WHITE;
    else if (e.frozen > 0 || (e.chill > 0 && frame() % 10 < 3)) pal = PAL.ICE;
    else if (e.tell && frame() % 6 < 3) pal = PAL.TELL;
    else if (e.stun > 0 && frame() % 8 < 4) pal = PAL.GHOST;
    const o = { w, h: w, pal, flipX: e.flip, z: e.y + e.r };
    const sx = e.sx * e.scale, sy = e.sy * e.scale;
    // squash and stretch from the FEET (oy is the pivot), so a squashed creature stays on the ground
    if (sx !== 1 || sy !== 1) { o.scaleX = sx; o.scaleY = sy; o.oy = half * 2 - 2; }
    spr(e.d.tile, e.x - half + e.jx, e.y - half - e.lift - (e.r < 6 ? 1 : 0), o);
  }
}

// Drawn over the sorted sprites: lids, stars, and small health bars for a moment after a hit.
export function drawEnemyTops() {
  for (const e of enemies) {
    if (e.spawnT > 0) continue;
    const K = KINDS[e.kind];
    if (K.over) K.over(e);
    if (e.shown > 0 && !e.boss && !e.gone) {
      const w = e.r * 2 + 2, x = e.x - w / 2, y = e.y - e.lift - e.r - 7;
      rectfill(x - 1, y - 1, w + 2, 3, C.INK);
      rectfill(x, y, max(1, w * e.hp / e.maxHp), 1, e.hp / e.maxHp > 0.4 ? C.GREEN : C.RED);
    }
  }
}
`;

export const KINDS_FILE = String.raw`
// enemies/kinds.js: the list of creature kinds.
//
// base.js looks a creature's behaviour up here by its "kind". To add a
// creature: write its file, add one import and one name below, give it
// a row in data/enemies.json, and put it in a wave in data/floors.json.

import { dust } from './dust.js';
import { ratchet } from './ratchet.js';
import { sentry } from './sentry.js';
import { gloop } from './gloop.js';
import { warden } from './warden.js';
import { nest } from './nest.js';
import { wisp } from './wisp.js';
import { sootpot } from './sootpot.js';
import { bob } from './bob.js';
import { moth } from './moth.js';
import { jack } from './jack.js';
import { cuckoo } from '../bosses/cuckoo.js';
import { regent } from '../bosses/regent.js';
import { escapement } from '../bosses/escapement.js';
import { hour } from '../bosses/hour.js';

export const KINDS = { dust, ratchet, sentry, gloop, warden, nest, wisp, sootpot, bob, moth, jack, cuckoo, regent, escapement, hour };
`;

export const DUST = String.raw`
// enemies/dust.js: the Dustmote, a chaser.
//
// The simplest creature, and the pattern for all the others:
//
//   idle   waddle toward the hero, weaving a little
//   tell   stop and squash flat for 22 frames      <- the warning
//   hop    spring forward in a straight line       <- the attack
//
// The hop goes where the hero WAS when the tell began. That is what
// makes it fair: see the squash, step sideways, and it sails past.

import { go, toHero, heroDist } from './base.js';
import { slide } from '../walls.js';
import { rng } from '../rng.js';

export const dust = {
  init(e) { e.wait = 50 + e.seed * 70; },

  update(e, k) {
    if (e.state === 'idle') {
      const a = toHero(e) + sin(e.t * 0.08 + e.seed * 6) * 0.6;       // the weave
      slide(e, cos(a) * e.spd * k, sin(a) * e.spd * k, e.r - 1, e.fly);
      e.flip = cos(a) < 0;
      e.sx = 1; e.sy = 1 + sin(e.t * 0.3) * 0.06;                      // breathing
      if (e.t > e.wait && heroDist(e) < 90) {
        go(e, 'tell', true);
        e.a = toHero(e);                                               // the aim is fixed NOW
      }
    } else if (e.state === 'tell') {
      e.sx = 1.25; e.sy = 0.7;
      if (e.t > 22) go(e, 'hop');
    } else if (e.state === 'hop') {
      slide(e, cos(e.a) * 2.3 * k, sin(e.a) * 2.3 * k, e.r - 1, e.fly);
      e.sx = 0.85; e.sy = 1.2;
      e.lift = sin(min(1, e.t / 16) * PI) * 5;
      if (e.t > 16) {
        go(e, 'idle');
        e.lift = 0;
        e.wait = 60 + rng.roll.next() * 60;
      }
    }
  },
};
`;

export const RATCHET = String.raw`
// enemies/ratchet.js: the Ratchet, a charger.
//
//   idle    trundle toward the hero
//   tell    stop and shake; a dotted line shows the path (36 frames)
//   dash    go, fast, until a wall
//   dizzy   sit stunned for a second: the reward for dodging

import { go, toHero, seek } from './base.js';
import { slide } from '../walls.js';
import { hero, C } from '../state.js';
import { rng } from '../rng.js';
import { snd } from '../fx.js';

export const ratchet = {
  init(e) { e.wait = 50 + e.seed * 60; },

  update(e, k) {
    e.jx = 0;
    if (e.state === 'idle') {
      seek(e, hero.x, hero.y, e.spd * k);
      if (e.t > e.wait) { go(e, 'tell', true); e.a = toHero(e); snd('tell', 6); }
    } else if (e.state === 'tell') {
      e.jx = sin(e.t * 2.4) * 1.5;                       // shaking with eagerness
      if (e.t > 36) go(e, 'dash');
    } else if (e.state === 'dash') {
      const hit = slide(e, cos(e.a) * 3.4 * k, sin(e.a) * 3.4 * k, e.r - 1, false);
      if (frame() % 2 === 0) burst(e.x, e.y + 4, [C.CREAM, C.GREY], 1, { speed: 0.4, life: 10 });
      if (hit || e.t > 55) {
        go(e, 'dizzy');
        if (hit) { shake(1.5, 6); snd('land', 5); }
      }
    } else if (e.t > 55) {                               // dizzy
      go(e, 'idle');
      e.wait = 40 + rng.roll.next() * 50;
    }
  },

  // the dotted line, drawn on the floor under everything
  under(e) {
    if (e.state !== 'tell') return;
    for (let d = 10; d < 150; d += 8) {
      if ((d / 8 + flr(frame() / 4)) % 2) rectfill(e.x + cos(e.a) * d - 1, e.y + sin(e.a) * d - 1, 2, 2, C.EB + 7);
    }
  },

  // dizzy stars going round its head
  over(e) {
    if (e.state !== 'dizzy') return;
    for (let i = 0; i < 3; i++) pset(e.x + cos(e.t * 0.2 + i * 2.1) * 6, e.y - 9 + sin(e.t * 0.2 + i * 2.1) * 2, C.YELLOW);
  },
};
`;

export const SENTRY = String.raw`
// enemies/sentry.js: the Candle Sentry, a turret.
//
// It never moves. Its flame swells for half a second (the tell), then
// it fires at where the hero is: one shot on the first floor, a fan of
// two or three further down.

import { go, toHero } from './base.js';
import { efan } from '../eshots.js';
import { run } from '../state.js';
import { snd } from '../fx.js';

export const sentry = {
  init(e) { e.wait = 40 + e.seed * 80; },

  update(e) {
    if (e.state === 'idle') {
      e.sx = 1; e.sy = 1 + sin(e.t * 0.2) * 0.04;
      if (e.t > e.wait) go(e, 'tell', true);
    } else {
      e.sy = 1 + e.t / 30 * 0.25;                        // growing taller: about to fire
      if (e.t > 30) {
        const n = 1 + min(2, run.floor);
        efan(e.x, e.y - 3, toHero(e), n, 0.25 * n, 1.5);
        snd('tell', 6);
        go(e, 'idle');
        e.wait = 85;
      }
    }
  },
};
`;

export const GLOOP = String.raw`
// enemies/gloop.js: the Gloop, a splitter.
//
// It hops (rest, squash, hop). When a big one pops, die() makes two
// Glooplets: the same kind with "small" set, drawn at 60% size. They are
// flung apart and cannot hurt you for a moment, so a split next to you
// is a scare and not a cheap hit.

import { go, toHero, spawn } from './base.js';
import { slide } from '../walls.js';

export const gloop = {
  init(e) {
    e.wait = 25 + e.seed * 30;
    if (e.small) {
      e.r = 4; e.scale = 0.62; e.mass = 0.7;
      e.hp = max(2, ceil(e.hp / 3));
      e.grace = 28; e.contact = false;
    }
  },

  update(e, k) {
    if (e.grace > 0 && (e.grace -= k) <= 0) e.contact = true;
    if (e.state === 'idle') {
      e.sx = 1 + sin(e.t * 0.2) * 0.05; e.sy = 2 - e.sx;       // wobbling like jelly
      if (e.t > e.wait) { go(e, 'tell', true); e.a = toHero(e); }
    } else if (e.state === 'tell') {
      e.sx = 1.3; e.sy = 0.65;
      if (e.t > (e.small ? 10 : 15)) go(e, 'hop');
    } else {
      const v = e.spd * (e.small ? 1.3 : 1) * k;
      slide(e, cos(e.a) * v, sin(e.a) * v, e.r - 1, false);
      e.sx = 0.85; e.sy = 1.25;
      e.lift = sin(min(1, e.t / 20) * PI) * 7;
      if (e.t > 20) { go(e, 'idle'); e.lift = 0; e.wait = e.small ? 18 : 38; }
    }
  },

  die(e) {
    if (e.small) return;
    for (const side of [-1, 1]) {
      const kid = spawn('gloop', e.x + side * 4, e.y, { small: true, spawnT: 0 });
      if (kid) { kid.kx = side * 2.6; kid.ky = -0.8; }
    }
  },
};
`;

export const WARDEN = String.raw`
// enemies/warden.js: the Tin Warden, a shield-bearer.
//
// It holds a pot lid toward the hero, and block() turns away any SPARK
// that arrives from in front. The catch: it can only turn slowly (about
// 75 degrees a second), so running or rolling round it exposes its
// back. Blasts, drips, motes and arcs are not sparks: they ignore the lid.
//
//   idle   plod toward the hero, turning the lid to follow
//   tell   lift the lid and glow (26 frames)
//   bash   a short lunge the way it faces
//   rest   stand still, NOT turning, for most of a second: free hits

import { go, toHero, heroDist } from './base.js';
import { slide, turn } from '../walls.js';
import { T, PAL } from '../state.js';

export const warden = {
  init(e) { e.face = toHero(e); },

  // src.dx, src.dy is the way the spark was flying, so it CAME FROM the opposite way
  block(e, src) {
    if (src.kind !== 'shot') return false;
    return abs(turn(atan2(-src.dy, -src.dx), e.face)) < 1.05;
  },

  update(e, k) {
    const want = toHero(e);
    if (e.state === 'idle' || e.state === 'tell') e.face += clamp(turn(want, e.face), -0.022 * k, 0.022 * k);
    e.flip = cos(e.face) < 0;
    if (e.state === 'idle') {
      slide(e, cos(e.face) * e.spd * k, sin(e.face) * e.spd * k, e.r - 1, false);
      if (e.t > 50 && heroDist(e) < 46 && abs(turn(want, e.face)) < 0.5) go(e, 'tell', true);
    } else if (e.state === 'tell') {
      if (e.t > 26) go(e, 'bash');
    } else if (e.state === 'bash') {
      slide(e, cos(e.face) * 2.6 * k, sin(e.face) * 2.6 * k, e.r - 1, false);
      if (e.t > 12) go(e, 'rest');
    } else if (e.t > 45) go(e, 'idle');
  },

  // the lid: one small tile, turned to face the same way as the warden
  over(e) {
    const d = e.state === 'tell' ? 4 : e.state === 'bash' ? 8 : 6;
    spr(T.LID, e.x + cos(e.face) * d - 4, e.y - 1 + sin(e.face) * d - 4, { rot: e.face, pal: e.tell ? PAL.TELL : PAL.BRASS });
  },
};
`;

export const NEST = String.raw`
// enemies/nest.js: the Cuckoo Nest, a spawner.
//
// It sits still, and every few seconds rattles (the tell) and lets a
// Dustmote out on the side nearest the hero. It keeps at most three out
// at once. Hatched Dustmotes drop no coins, so nests cannot be farmed.

import { go, toHero, spawn, enemies } from './base.js';
import { boxHits } from '../walls.js';
import { snd } from '../fx.js';

export const nest = {
  init(e) { e.wait = 80 + e.seed * 60; },

  update(e) {
    if (e.state === 'idle') {
      e.jx = 0;
      if (e.t > e.wait) {
        let kids = 0;
        for (const o of enemies) if (o.parent === e && !o.dead) kids++;
        if (kids < 3 && enemies.length < 24) go(e, 'tell', true);
        else e.t = 0;
      }
    } else {
      e.jx = sin(e.t * 2) * 1.5;                         // rattling
      if (e.t > 40) {
        const a = toHero(e);
        let x = e.x + cos(a) * 11, y = e.y + sin(a) * 11;
        if (boxHits(x, y, 5, false)) { x = e.x; y = e.y; }
        spawn('dust', x, y, { parent: e, spawnT: 14 });
        snd('spawn', 6);
        go(e, 'idle');
        e.wait = 150;
      }
    }
  },
};
`;

export const WISP = String.raw`
// enemies/wisp.js: the Blink Wisp, a teleporter.
//
//   idle   drift about
//   fade   shrink away (18 frames)
//   ring   it is nowhere; a ring shows where it WILL be (34 frames)
//   tell   it is back, glowing (22 frames)
//          ...then four shots: a plus sign one time, a cross the next
//
// While e.gone is true nothing can touch it, and it can touch nothing.

import { go } from './base.js';
import { slide, boxHits } from '../walls.js';
import { ering } from '../eshots.js';
import { hero, run, ROOM, C } from '../state.js';
import { rng } from '../rng.js';
import { snd } from '../fx.js';

export const wisp = {
  init(e) { e.fly = true; e.wait = 60 + e.seed * 60; e.shots = 0; },

  update(e, k) {
    if (e.state === 'idle') {
      e.sx = e.sy = 1;
      const a = e.t * 0.04 + e.seed * 6;
      slide(e, cos(a) * e.spd * k, sin(a * 1.3) * e.spd * k, e.r - 1, true);
      e.lift = 2 + sin(e.t * 0.1) * 2;
      if (e.t > e.wait) go(e, 'fade');
    } else if (e.state === 'fade') {
      e.sx = e.sy = max(0.15, 1 - e.t / 18);
      if (e.t > 18) {
        // look for a clear spot not too near and not too far from the hero
        for (let i = 0; i < 14; i++) {
          const x = ROOM.L + 12 + rng.roll.next() * (ROOM.R - ROOM.L - 24), y = ROOM.T + 12 + rng.roll.next() * (ROOM.B - ROOM.T - 24);
          const d = dist(x, y, hero.x, hero.y);
          if (d > 48 && d < 110 && !solid(x, y) && !boxHits(x, y, 5, true)) { e.x = x; e.y = y; break; }
        }
        go(e, 'ring');
        e.gone = true;
        snd('blink', 6);
      }
    } else if (e.state === 'ring') {
      if (e.t > 34) { go(e, 'tell', true); e.gone = false; }
    } else {
      e.sx = e.sy = min(1, 0.3 + e.t / 14);
      if (e.t > 22) {
        const n = run.floor >= 2 ? 8 : 4;
        ering(e.x, e.y - e.lift, n, 1.3, n === 4 ? (e.shots++ % 2) * PI / 4 : e.seed);
        snd('tell', 6);
        go(e, 'idle');
        e.wait = 80;
      }
    }
  },

  under(e) {
    if (e.state !== 'ring') return;
    circ(e.x, e.y, 10 - e.t / 34 * 5, frame() % 4 < 2 ? C.CREAM : C.SKY);
    pset(e.x, e.y, C.SKY);
  },
};
`;

export const SOOTPOT = String.raw`
// enemies/sootpot.js: the Sootpot, a bomber.
//
// It keeps its distance: backs off when the hero is near, sidles when
// not. Every couple of seconds it puffs up (the tell) and lobs an ember
// at where the hero is standing. The ember is a "hazard" (see eshots.js):
// a red circle shows exactly where and when it will land.

import { go, toHero, heroDist } from './base.js';
import { slide } from '../walls.js';
import { hazard } from '../eshots.js';
import { hero, ROOM, C } from '../state.js';
import { snd } from '../fx.js';

export const sootpot = {
  init(e) { e.wait = 60 + e.seed * 60; e.side = e.seed < 0.5 ? -1 : 1; },

  update(e, k) {
    if (e.lob && (e.lob.t += k) > 50) e.lob = null;
    if (e.state === 'idle') {
      e.sx = e.sy = 1;
      const d = heroDist(e);
      let a = toHero(e);
      if (d < 56) a += PI;                               // too close: back away
      else if (d < 110) a += PI / 2 * e.side;            // comfortable: circle
      if (slide(e, cos(a) * e.spd * k, sin(a) * e.spd * k, e.r - 1, false)) e.side = -e.side;
      e.flip = hero.x < e.x;
      if (e.t > e.wait) go(e, 'tell', true);
    } else {
      e.sx = e.sy = 1 + e.t / 24 * 0.25;
      if (e.t > 24) {
        const tx = clamp(hero.x, ROOM.L + 8, ROOM.R - 8), ty = clamp(hero.y, ROOM.T + 8, ROOM.B - 8);
        hazard(tx, ty, 15, 50, 8);
        e.lob = { x0: e.x, y0: e.y, x1: tx, y1: ty, t: 0 };   // only for show: the ember in the air
        snd('tell', 6);
        go(e, 'idle');
        e.wait = 110;
      }
    }
  },

  over(e) {
    if (!e.lob) return;
    const p = e.lob.t / 50;
    const x = lerp(e.lob.x0, e.lob.x1, p), y = lerp(e.lob.y0, e.lob.y1, p) - sin(p * PI) * 28;
    circfill(x, y, 2, C.EB + 4);
    pset(x, y, C.EB + 2);
  },
};
`;

export const BOB = String.raw`
// enemies/bob.js: Tick and Tock, an orbiting pair.
//
// Two bobs swing round a shared middle (the "pivot", e.pv) that creeps
// toward the hero. The pair has ONE brain, kept in the pivot: whichever
// bob is updated first each frame runs it, and both then take their
// place on the circle.
//
//   idle    a tight, lazy circle
//   tell    both glow and pull in closer (32 frames)
//   swing   the circle opens wide and fast: keep away
//
// Pop one and the other is "alone": it comes after the hero in hops,
// borrowing the Dustmote's whole brain.

import { go, toHero, heroDist } from './base.js';
import { hero, ROOM, C } from '../state.js';

export const bob = {
  init(e) { e.fly = true; },

  update(e, k) {
    const p = e.pv;
    if (p.alive < 2) return alone(e, k);
    if (p.stamp !== frame()) {
      p.stamp = frame();
      p.t += k;
      const d = dist(p.x, p.y, hero.x, hero.y) || 1;
      p.x = clamp(p.x + (hero.x - p.x) / d * e.spd * k, ROOM.L + 8, ROOM.R - 8);
      p.y = clamp(p.y + (hero.y - p.y) / d * e.spd * k, ROOM.T + 8, ROOM.B - 8);
      if (p.state === 'idle') {
        p.rad = lerp(p.rad, 16, 0.1); p.a += 0.05 * k;
        if (p.t > 130) { p.state = 'tell'; p.t = 0; }
      } else if (p.state === 'tell') {
        p.rad = lerp(p.rad, 9, 0.15); p.a += 0.12 * k;
        if (p.t > 32) { p.state = 'swing'; p.t = 0; }
      } else {
        p.rad = lerp(p.rad, 36, 0.08); p.a += 0.075 * k;
        if (p.t > 100) { p.state = 'idle'; p.t = 0; }
      }
    }
    e.tell = p.state === 'tell';
    // a shove moves the whole pair
    p.x += e.kx * 0.6; p.y += e.ky * 0.6;
    e.kx = e.ky = 0;
    e.x = p.x + cos(p.a + e.phase) * p.rad;
    e.y = p.y + sin(p.a + e.phase) * p.rad;
  },

  die(e) { e.pv.alive--; },

  // the rods from the pivot to each bob
  under(e) {
    const p = e.pv;
    if (p.alive < 2) return;
    line(p.x, p.y, e.x, e.y, C.BROWN);
    circfill(p.x, p.y, 1, C.TAN);
  },
};

// The one left over: float straight at the hero (through anything, it is a ghostly
// weight now) with the Dustmote's squash-then-hop.
function alone(e, k) {
  if (e.state !== 'idle' && e.state !== 'tell' && e.state !== 'hop') go(e, 'idle');
  if (e.state === 'idle') {
    const a = toHero(e);
    e.x += cos(a) * 0.7 * k; e.y += sin(a) * 0.7 * k;
    e.sx = e.sy = 1;
    if (e.t > 70 && heroDist(e) < 90) { go(e, 'tell', true); e.a = a; }
  } else if (e.state === 'tell') {
    e.sx = 1.25; e.sy = 0.7;
    if (e.t > 22) go(e, 'hop');
  } else {
    e.x += cos(e.a) * 2.4 * k; e.y += sin(e.a) * 2.4 * k;
    e.sx = 0.85; e.sy = 1.2;
    if (e.t > 16) go(e, 'idle');
  }
  e.x = clamp(e.x, ROOM.L + 4, ROOM.R - 4);
  e.y = clamp(e.y, ROOM.T + 4, ROOM.B - 4);
}
`;

export const MOTH = String.raw`
// enemies/moth.js: the Lampmoth, a flyer.
//
// It circles the hero at a distance, bobbing, and crosses pits as if
// they were floor (e.fly). Now and then it stops dead and glows (the
// tell), then throws a slow fan of three shots.

import { go, toHero, seek } from './base.js';
import { efan } from '../eshots.js';
import { hero } from '../state.js';
import { snd } from '../fx.js';

export const moth = {
  init(e) { e.fly = true; e.wait = 70 + e.seed * 70; e.side = e.seed < 0.5 ? -1 : 1; },

  update(e, k) {
    e.sx = 1 + sin(e.t * 0.8) * 0.14;                    // wings beating
    e.lift = 3 + sin(e.t * 0.15) * 1.5;
    if (e.state === 'idle') {
      // aim for a point that itself circles the hero, 62 pixels out
      const a = e.t * 0.02 * e.side + e.seed * 6;
      seek(e, hero.x + cos(a) * 62, hero.y + sin(a) * 62, e.spd * k);
      if (e.t > e.wait) go(e, 'tell', true);
    } else if (e.t > 24) {
      efan(e.x, e.y - e.lift, toHero(e), 3, 0.7, 1.2);
      snd('tell', 6);
      go(e, 'idle');
      e.wait = 110;
    }
  },
};
`;

export const JACK = String.raw`
// enemies/jack.js: the Spring Jack, a jumper.
//
//   idle   sit in its box
//   tell   crouch (22 frames)
//   air    leap to where the hero was. A red circle marks the landing,
//          and while it is up it cannot be hit (e.gone) but is still
//          drawn (e.air)
//          ...and on landing, a stamp and a ring of shots
//
// The landing circle is drawn from the jack's own clock (e.c), so the
// warning and the stamp can never disagree, even if time is slowed.

import { go, clock } from './base.js';
import { boxHits } from '../walls.js';
import { ering, drawWarn, slam } from '../eshots.js';
import { hero, run, ROOM } from '../state.js';

const AIR = 40;       // frames in the air

export const jack = {
  init(e) { e.wait = 40 + e.seed * 50; },

  update(e) {
    if (e.state === 'idle') {
      e.sx = e.sy = 1;
      if (e.t > e.wait) go(e, 'tell', true);
    } else if (e.state === 'tell') {
      e.sx = 1.2; e.sy = 0.6;
      if (e.t > 22) {
        go(e, 'air');
        e.gone = e.air = true;
        e.x0 = e.x; e.y0 = e.y;
        e.x1 = clamp(hero.x, ROOM.L + 8, ROOM.R - 8); e.y1 = clamp(hero.y, ROOM.T + 8, ROOM.B - 8);
        if (boxHits(e.x1, e.y1, 5, false)) { e.x1 = e.x; e.y1 = e.y; }     // never land in a pillar or a pit
      }
    } else {
      e.c += clock();
      const p = min(1, e.c / AIR);
      e.x = lerp(e.x0, e.x1, p); e.y = lerp(e.y0, e.y1, p);
      e.lift = sin(p * PI) * 34;
      e.sx = 0.9; e.sy = 1.2;
      if (p >= 1) {
        e.gone = e.air = false;
        e.lift = 0;
        slam(e.x, e.y, 12);
        ering(e.x, e.y, run.floor >= 1 ? 8 : 6, 1.15, e.seed * 6);
        go(e, 'idle');
        e.wait = 75;
      }
    }
  },

  under(e) {
    if (e.state === 'air') drawWarn(e.x1, e.y1, 12, e.c / AIR);
  },
};
`;
