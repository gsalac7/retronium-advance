// =====================================================================
//  hollowlight-code-combat.js: the game code of "Hollowlight", part 3
// ---------------------------------------------------------------------
//  Everything that flies or explodes: shots.js, trails.js, bombs.js and
//  eshots.js. Each constant is one file of the finished project, as text
//  (no backticks or dollar-braces inside).
// =====================================================================

export const SHOTS = String.raw`
// shots.js: the lamplighter's sparks.
//
// A spark is born with a COPY of the hero's trick numbers (pierce,
// bounce, split...). From then on it only looks at its own copy, so each
// trick is a few lines in updateShots() that never mention any item.
// Stack three items and all three blocks of lines simply run on the
// same spark.
//
// "gen" is how many effects deep a spark is: 0 was fired by hand, 1 came
// from a split or a ring, 2 from one of those. Sparks of gen 2 neither
// split nor start more rings, which is what stops a chain reaction from
// filling the screen for ever.
//
// PERFORMANCE: the sparks are a fixed list of 90 objects made once and
// reused ("a pool"). Firing never creates anything, so the game never
// pauses to tidy up memory in the middle of a fight.

import { stats, hero, run, C } from './state.js';
import { rng } from './rng.js';
import { turn } from './walls.js';
import { enemies, nearest } from './enemies/base.js';
import { hitEnemy } from './enemies/damage.js';
import { addDrip } from './trails.js';
import { syn } from './synergies.js';
import { snd } from './fx.js';

const MAX = 90;
const shots = [];
for (let i = 0; i < MAX; i++) shots.push({ on: false, hit: [] });
let next = 0;      // where to start looking for a free one

export function clearShots() {
  for (const s of shots) s.on = false;
}

// Fire one spark from (x, y) at angle a. o can change it: { dmg, speed, life } multiply
// the hero's numbers, gen is described above, homing adds extra curve.
export function fireShot(x, y, a, o) {
  let s = null;
  for (let i = 0; i < MAX; i++) {
    const c = shots[(next + i) % MAX];
    if (!c.on) { s = c; next = (next + i + 1) % MAX; break; }
  }
  if (!s) return null;                   // all 90 in use: this one is simply not fired
  o = o || {};
  const gen = o.gen || 0;
  s.on = true;
  s.x = x; s.y = y;
  s.sp = stats.speed * (o.speed || 1);
  s.vx = cos(a) * s.sp; s.vy = sin(a) * s.sp;
  s.crit = rng.roll.next() < stats.crit;
  s.dmg = stats.dmg * (o.dmg || 1) * (s.crit ? 2.5 : 1);
  s.r = 2 + stats.size * (gen ? 0.5 : 1);
  s.life = stats.range * (o.life || 1);
  s.pierce = stats.pierce;
  s.bounce = stats.bounce;
  s.split = gen < 2 ? stats.split : 0;
  s.homing = stats.homing + (o.homing || 0);
  s.burn = stats.burn; s.chill = stats.chill; s.chain = stats.chain;
  s.boom = stats.boomerang && !gen ? 1 : 0;   // 1 = will come back, 2 = on its way back
  s.trail = stats.trail;
  s.gen = gen;
  s.t = 0;
  s.hit.length = 0;                      // the creatures this spark has already touched
  return s;
}

// A ring of n sparks. Used by on-kill, on-dodge and on-hurt items and by synergies.
export function nova(x, y, n, dmg, gen) {
  if (gen > 2) return;
  const off = rnd(PI * 2);
  for (let i = 0; i < n; i++) fireShot(x, y, off + i * PI * 2 / n, { dmg, gen: max(1, gen), life: 0.6 });
}

// What pressing fire does: a fan of "shots" sparks, plus any fired backward.
export function fireVolley(x, y, a) {
  const n = stats.shots;
  for (let i = 0; i < n; i++) fireShot(x, y, a + (i - (n - 1) / 2) * 0.17);
  for (let i = 0; i < stats.back; i++) fireShot(x, y, a + PI + i * 0.2);
  run.volley++;
  if (syn.volley && run.volley % 5 === 0) nova(x, y, 8, 0.6, 1);     // synergy: Clockwork Volley
  snd('shot', 7);
}

export function updateShots() {
  for (const s of shots) {
    if (!s.on) continue;
    s.t++;

    // HOMING: turn a little toward the nearest creature not yet hit
    if (s.homing > 0 && s.boom < 2) {
      const e = nearest(s.x, s.y, 90, s.hit);
      if (e) {
        const now = atan2(s.vy, s.vx);
        const a = now + clamp(turn(atan2(e.y - s.y, e.x - s.x), now), -s.homing, s.homing);
        s.vx = cos(a) * s.sp; s.vy = sin(a) * s.sp;
      }
    }
    // BOOMERANG, second half: fly straight home, through anything
    if (s.boom === 2) {
      const a = atan2(hero.y - s.y, hero.x - s.x);
      s.vx = cos(a) * s.sp * 1.15; s.vy = sin(a) * s.sp * 1.15;
      if (dist(s.x, s.y, hero.x, hero.y) < 8) {
        s.on = false;
        if (syn.comet) run.rush = max(run.rush, 40);                  // synergy: Comet
        continue;
      }
    }
    s.x += s.vx; s.y += s.vy;

    // TRAIL: leave a hot drip behind every few frames
    if (s.trail && s.t % (s.boom === 2 && syn.comet ? 4 : 8) === 0) addDrip(s.x, s.y, s);

    // WALLS. solid() is true for walls and pillars but not pits: sparks fly over pits.
    if (s.boom < 2 && (solid(s.x, s.y) || s.x < 2 || s.x > 238 || s.y < 2 || s.y > 158)) {
      if (s.bounce > 0) {
        // BOUNCE: step back, then find out which way the wall faces by trying each direction alone
        s.bounce--;
        s.x -= s.vx; s.y -= s.vy;
        const hitX = solid(s.x + s.vx, s.y), hitY = solid(s.x, s.y + s.vy);
        if (hitX || !hitY) s.vx = -s.vx;
        if (hitY || !hitX) s.vy = -s.vy;
        s.hit.length = 0;                                             // it may hit the same creature again
        if (syn.pinball) { s.dmg *= 1.3; s.pierce = stats.pierce; s.life += 12; }   // synergy: Pinball
        burst(s.x, s.y, C.SPARK + 3, 3, { speed: 1, life: 8 });
      } else {
        s.on = false;
        burst(s.x - s.vx, s.y - s.vy, [C.SPARK + 3, C.SPARK + 5], 4, { speed: 1.2, life: 10 });
        continue;
      }
    }

    // CREATURES
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || e.gone || e.spawnT > 0 || s.hit.includes(e.id)) continue;
      const dx = e.x - s.x, dy = e.y - e.lift - s.y, rr = e.r + s.r;
      if (dx * dx + dy * dy > rr * rr) continue;
      s.hit.push(e.id);
      const landed = hitEnemy(e, s.dmg, {
        kind: 'shot', dx: s.vx / s.sp, dy: s.vy / s.sp, gen: s.gen, crit: s.crit,
        burn: s.burn, chill: s.chill, chain: s.chain, knock: stats.knock,
      });
      if (!landed) { s.on = false; break; }                           // it pinged off a shield
      // SPLIT: two smaller sparks fan out from where this one landed
      for (let j = 0; j < s.split; j++) {
        const a = atan2(s.vy, s.vx) + (j - (s.split - 1) / 2) * 0.9 + 0.2;
        const kid = fireShot(s.x, s.y, a, { dmg: syn.swarm ? 1 : 0.5, gen: s.gen + 1, life: 0.6, homing: syn.swarm ? 0.1 : 0 });   // synergy: Swarm
        if (kid) kid.hit.push(e.id);                                  // not the creature we just hit
      }
      // PIERCE: carry on through, or stop here
      if (s.pierce > 0) s.pierce--;
      else { s.on = false; break; }
    }

    // out of breath: turn round (boomerang) or fizzle
    if (s.on && --s.life <= 0) {
      if (s.boom === 1) { s.boom = 2; s.hit.length = 0; s.life = 600; }
      else { s.on = false; burst(s.x, s.y, C.SPARK + 5, 2, { speed: 0.6, life: 8 }); }
    }
  }
}

// The colour says what a spark carries: orange burns, pale blue chills, cyan arcs.
export function drawShots() {
  for (const s of shots) {
    if (!s.on) continue;
    let rim = C.SPARK + 4, core = C.SPARK + 3;
    const kinds = [];
    if (s.burn) kinds.push(0);
    if (s.chill) kinds.push(1);
    if (s.chain) kinds.push(2);
    if (kinds.length) {
      const k = kinds[flr(frame() / 4) % kinds.length];
      rim = C.SPARK + [6, 9, 11][k];
      core = C.SPARK + [5, 8, 10][k];
    }
    line(s.x - s.vx * 1.6, s.y - s.vy * 1.6, s.x, s.y, rim);          // a short tail
    circfill(s.x, s.y, s.r + (s.crit ? 1 : 0), rim);
    circfill(s.x, s.y, s.r - 1, s.crit && frame() % 4 < 2 ? C.SPARK + 2 : core);
    pset(s.x, s.y, C.SPARK + 2);
  }
}
`;

export const TRAILS = String.raw`
// trails.js: two things that hurt creatures without being sparks.
//
//   drips   small hot puddles left by sparks (Dripping Wax). Creatures
//           standing in one are scalded every third of a second.
//   motes   little lights that circle the hero (Halo Motes). They burn
//           what they touch and swallow enemy shots.
//
// Both go through the same hitEnemy() as sparks do, passing along the
// hero's burn and chill. So a Tinderbox makes drips and motes burn too,
// without either knowing the Tinderbox exists.

import { stats, hero, run, C } from './state.js';
import { enemies, nearest } from './enemies/base.js';
import { hitEnemy } from './enemies/damage.js';
import { wipeNear } from './eshots.js';
import { syn } from './synergies.js';
import { bolt, snd } from './fx.js';

const MAX = 28;
const drips = [];
for (let i = 0; i < MAX; i++) drips.push({ on: false });

export function clearDrips() {
  for (const d of drips) d.on = false;
}

export function addDrip(x, y, s) {
  let free = null;
  for (const d of drips) {
    if (!d.on) { free = free || d; continue; }
    // one already here: top it up instead of stacking another
    if (abs(d.x - x) < 6 && abs(d.y - y) < 6) { d.life = max(d.life, 150); return; }
  }
  if (!free) return;
  free.on = true;
  free.x = x; free.y = y; free.t = 0;
  free.life = syn.comet && s.boom === 2 ? 300 : 150;
  free.burn = s.burn; free.chill = s.chill;
}

export function updateDrips() {
  for (const d of drips) {
    if (!d.on) continue;
    d.t++;
    if (--d.life <= 0) { d.on = false; continue; }
    if (d.t % 20 !== 0) continue;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.fly || dist(e.x, e.y, d.x, d.y) > e.r + 6) continue;     // flying creatures are above it
      hitEnemy(e, max(1, stats.dmg * 0.3), { kind: 'drip', burn: d.burn, chill: d.chill, gen: 1 });
    }
  }
}

export function drawDrips() {
  for (const d of drips) {
    if (!d.on) continue;
    if (d.life < 40 && frame() % 4 < 2) continue;                     // flicker before it goes
    const hot = d.chill ? 9 : 6;
    circfill(d.x, d.y, 4 + (frame() + d.t) % 16 / 8, C.SPARK + (d.chill ? 11 : 7));
    circfill(d.x, d.y, 2, C.SPARK + hot);
    if ((frame() + d.t) % 12 < 2) pset(d.x + rnd(6) - 3, d.y - rnd(5), C.SPARK + 3);
  }
}

// ---- motes ----

function motePos(i) {
  const a = run.frames * 0.07 + i * PI * 2 / stats.orbit;
  return [hero.x + cos(a) * 20, hero.y - 2 + sin(a) * 20];
}

export function updateMotes() {
  for (let i = 0; i < stats.orbit; i++) {
    const [x, y] = motePos(i);
    wipeNear(x, y, 5);                                                // eats enemy shots
    for (let j = 0; j < enemies.length; j++) {
      const e = enemies[j];
      // each creature can only be burned by motes every 20 frames, or two motes would melt anything
      if (run.frames - e.moteT < 20 || dist(e.x, e.y, x, y) > e.r + 4) continue;
      e.moteT = run.frames;
      const a = atan2(e.y - hero.y, e.x - hero.x);
      hitEnemy(e, stats.dmg * 0.6, { kind: 'mote', dx: cos(a), dy: sin(a), burn: stats.burn, chill: stats.chill, chain: stats.chain, gen: 1 });
    }
  }
  // synergy: Storm Halo. Every 45 frames the first mote throws a bolt at the nearest creature.
  if (syn.storm && stats.orbit > 0 && run.frames % 45 === 0) {
    const e = nearest(hero.x, hero.y, 70);
    if (e) {
      const [x, y] = motePos(0);
      bolt(x, y, e.x, e.y, C.SPARK + 10);
      snd('zap', 6);
      hitEnemy(e, stats.dmg * 0.8, { kind: 'arc', burn: stats.burn, chill: stats.chill, gen: 1 });
    }
  }
}

export function drawMotes() {
  for (let i = 0; i < stats.orbit; i++) {
    const [x, y] = motePos(i);
    circfill(x, y, 2, C.SPARK + (syn.storm ? 10 : 4));
    pset(x, y, C.SPARK + 2);
    if (frame() % 3 === 0) burst(x, y, C.SPARK + (syn.storm ? 11 : 5), 1, { speed: 0.3, life: 8 });
  }
}
`;

export const BOMBS = String.raw`
// bombs.js: sparkpots, and every other explosion in the game.
//
// blastNow() is the one place an explosion happens. Sparkpots, the
// Powder Keg, Steam Burst and Wildfire all end up here, so they all
// shake the screen the same way and all hurt creatures through the same
// hitEnemy() as everything else.
//
// queueBlast() asks for a blast a few frames from now. That delay is
// what makes a chain reaction ripple across the room, one pop setting
// off the next, instead of everything vanishing in a single frame.

import { stats, T, PAL, C } from './state.js';
import { enemies } from './enemies/base.js';
import { hitEnemy } from './enemies/damage.js';
import { wipeNear } from './eshots.js';
import { ring, snd } from './fx.js';

const bombs = [], queue = [];

export function clearBombs() {
  bombs.length = queue.length = 0;
}

export function placeBomb(x, y) {
  bombs.push({ x, y, t: 0 });
  snd('fuse', 6);
}

// o: { kind, burn, wipe }. kind names the cause; burn sets things alight; wipe clears enemy shots.
export function queueBlast(x, y, r, dmg, delay, o) {
  if (queue.length < 24) queue.push({ x, y, r, dmg, t: delay, o: o || {} });
}

export function blastNow(x, y, r, dmg, o) {
  ring(x, y, r * 0.4, r, 10, C.SPARK + 2);
  ring(x, y, 2, r * 0.8, 14, C.SPARK + 5);
  burst(x, y, [C.SPARK + 2, C.SPARK + 4, C.SPARK + 6, C.SPARK + 7], 16, { speed: 2.6, life: 18, size: 2 });
  shake(min(6, r / 7), 10);
  snd('boom', 5);
  if (o.wipe) wipeNear(x, y, r);
  const n = enemies.length;              // creatures born from this blast (Glooplets) are spared it
  for (let i = 0; i < n; i++) {
    const e = enemies[i];
    const d = dist(e.x, e.y, x, y);
    if (d > r + e.r) continue;
    hitEnemy(e, dmg, { kind: o.kind || 'blast', dx: (e.x - x) / (d || 1), dy: (e.y - y) / (d || 1), burn: o.burn || 0, knock: 1.8, gen: 1 });
  }
}

export function updateBombs() {
  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i];
    if (++b.t % 12 === 0) snd('fuse', 6);
    if (b.t >= 55) {
      bombs.splice(i, 1);
      blastNow(b.x, b.y, stats.bombR, stats.bombDmg + stats.dmg * 2, { wipe: true });
    }
  }
  for (let i = queue.length - 1; i >= 0; i--) {
    const q = queue[i];
    if (--q.t <= 0) {
      queue.splice(i, 1);
      blastNow(q.x, q.y, q.r, q.dmg, q.o);
    }
  }
}

export function drawBombs() {
  for (const b of bombs) {
    // blink white, faster and faster, and swell: you can read the fuse without a number
    const quick = b.t > 30 ? 6 : 14;
    spr(T.POT, b.x - 8, b.y - 10, { w: 2, h: 2, pal: b.t % quick < 3 ? PAL.WHITE : PAL.UI, scale: 1 + b.t / 55 * 0.3, z: b.y });
  }
}
`;

export const ESHOTS = String.raw`
// eshots.js: what the creatures throw, and the red warning shapes.
//
// FAIRNESS lives in this file. Two rules:
//
//   1. Enemy shots are slow, pink, and outlined dark. Nothing else in the
//      game is pink, so you can always tell what will hurt you.
//   2. Anything that hits an AREA (an ember landing, a boss stamping, a
//      clock hand striking) is a "hazard": it first shows its exact shape
//      in red for most of a second, and only then becomes real.
//
// Both kinds are pools of reused objects, like the hero's sparks.

import { hero, world, run, ROOM, C } from './state.js';
import { hurtHero } from './player.js';
import { snd, ring } from './fx.js';

const MAX = 150;
const eshots = [];
for (let i = 0; i < MAX; i++) eshots.push({ on: false });
const hazards = [];
for (let i = 0; i < 40; i++) hazards.push({ on: false });

// One shot from (x, y) at angle a.
export function eshoot(x, y, a, spd) {
  for (const s of eshots) {
    if (s.on) continue;
    const v = spd * world.def.shotMul;           // later floors: a little faster
    s.on = true; s.x = x; s.y = y; s.vx = cos(a) * v; s.vy = sin(a) * v;
    return;
  }
}

// n shots spread evenly over "spread" radians, centred on angle a.
export function efan(x, y, a, n, spread, spd) {
  for (let i = 0; i < n; i++) eshoot(x, y, a + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), spd);
}

// A full circle of n shots. With gapN, that many in a row are left out, centred on gapA: the way through.
export function ering(x, y, n, spd, off, gapA, gapN) {
  for (let i = 0; i < n; i++) {
    const a = off + i * PI * 2 / n;
    if (gapN) {
      let d = (a - gapA) % (PI * 2);
      if (d > PI) d -= PI * 2;
      if (d < -PI) d += PI * 2;
      if (abs(d) < gapN * PI / n) continue;
    }
    eshoot(x, y, a, spd);
  }
}

// A round hazard: red for "warn" frames, then real for "live" frames.
export function hazard(x, y, r, warn, live) {
  for (const h of hazards) {
    if (h.on) continue;
    Object.assign(h, { on: true, beam: false, x, y, r, warn, live, t: 0 });
    return;
  }
}

// A straight hazard right across the room through (x, y) at angle a, w pixels wide.
export function beam(x, y, a, warn, live, w) {
  for (const h of hazards) {
    if (h.on) continue;
    Object.assign(h, { on: true, beam: true, x, y, a, w, warn, live, t: 0 });
    return;
  }
}

export function clearEshots(pop) {
  for (const s of eshots) {
    if (s.on && pop) burst(s.x, s.y, [C.EB + 3, C.EB + 5], 3, { speed: 1, life: 10 });
    s.on = false;
  }
  for (const h of hazards) h.on = false;
}

// Remove enemy shots near a point (sparkpots and Halo Motes do this).
export function wipeNear(x, y, r) {
  for (const s of eshots) {
    if (!s.on || abs(s.x - x) > r || abs(s.y - y) > r) continue;
    s.on = false;
    burst(s.x, s.y, C.EB + 3, 2, { speed: 0.8, life: 8 });
  }
}

export function updateEshots() {
  const k = run.slowT > 0 ? 0.4 : 1;             // the Windup Key slows these too
  for (const s of eshots) {
    if (!s.on) continue;
    s.x += s.vx * k; s.y += s.vy * k;
    if (s.x < ROOM.L - 8 || s.x > ROOM.R + 8 || s.y < ROOM.T - 8 || s.y > ROOM.B + 8 || solid(s.x, s.y)) {
      s.on = false;
      burst(s.x, s.y, C.EB + 5, 2, { speed: 0.6, life: 6 });
      continue;
    }
    if (abs(s.x - hero.x) < 5 && abs(s.y - hero.y) < 5 && dist(s.x, s.y, hero.x, hero.y) < 5) {
      if (hurtHero(1, s.x - s.vx * 4, s.y - s.vy * 4)) s.on = false;
    }
  }
  for (const h of hazards) {
    if (!h.on) continue;
    const before = h.t;
    h.t += k;
    if (h.t < h.warn) continue;
    if (before < h.warn) {                       // the moment it becomes real
      if (h.beam) { snd('beam', 5); shake(2, 8); }
      else if (h.live < 30) { snd('boom', 5); shake(2, 6); burst(h.x, h.y, [C.EB + 2, C.EB + 3, C.EB + 4, C.EB + 6], 12, { speed: 2, life: 14, size: 2 }); }
    }
    if (h.t >= h.warn + h.live) { h.on = false; continue; }
    if (h.beam) {
      // how far is the hero from the line? (the length of the sideways part)
      const off = abs((hero.x - h.x) * sin(h.a) - (hero.y - h.y) * cos(h.a));
      if (off < h.w / 2 + 2) hurtHero(1, hero.x + sin(h.a), hero.y - cos(h.a));
    } else if (dist(hero.x, hero.y, h.x, h.y) < h.r + 1) hurtHero(1, h.x, h.y);
  }
}

// The warning for a round hazard: an outline of the exact size, and a second circle
// growing to meet it (p goes 0 to 1). A clock you can read at a glance.
export function drawWarn(x, y, r, p) {
  circ(x, y, r, frame() % 6 < 3 ? C.EB + 7 : C.EB + 9);
  circ(x, y, r * min(1, p), C.EB + 7);
  pset(x, y, C.EB + 8);
}

// Something heavy lands at (x, y): a thump, and it hurts if the hero is within r.
// Leaping creatures draw their own drawWarn() first and call this when they come down.
export function slam(x, y, r) {
  snd('land', 5);
  shake(min(5, r / 4), 8);
  burst(x, y, [C.EB + 2, C.EB + 3, C.EB + 4, C.EB + 6], 12, { speed: 2, life: 14, size: 2 });
  ring(x, y, r * 0.5, r, 8, C.EB + 2);
  if (dist(hero.x, hero.y, x, y) < r + 1) hurtHero(1, x, y);
}

// Hazards lie on the floor, so they are drawn before the creatures.
export function drawHazards() {
  for (const h of hazards) {
    if (!h.on) continue;
    const live = h.t >= h.warn, blink = frame() % 6 < 3;
    if (h.beam) {
      const dx = cos(h.a) * 300, dy = sin(h.a) * 300, nx = -sin(h.a), ny = cos(h.a);
      if (!live) {
        line(h.x - dx, h.y - dy, h.x + dx, h.y + dy, blink ? C.EB + 7 : C.EB + 9);
      } else {
        for (let i = -h.w / 2; i <= h.w / 2; i++) {
          line(h.x - dx + nx * i, h.y - dy + ny * i, h.x + dx + nx * i, h.y + dy + ny * i, abs(i) < h.w / 4 ? C.EB + 2 : C.EB + 3);
        }
      }
    } else if (!live) {
      drawWarn(h.x, h.y, h.r, h.t / h.warn);
    } else if (h.live >= 30) {
      // long-lived: a pool of hot wax
      circfill(h.x, h.y, h.r, C.EB + 6);
      circfill(h.x, h.y, h.r - 2, blink ? C.EB + 4 : C.EB + 5);
      if (h.t > h.warn + h.live - 30 && frame() % 4 < 2) circfill(h.x, h.y, h.r - 2, C.EB + 6);
    } else {
      circfill(h.x, h.y, h.r, blink ? C.EB + 2 : C.EB + 3);
    }
  }
}

export function drawEshots() {
  for (const s of eshots) {
    if (!s.on) continue;
    circfill(s.x, s.y, 3, C.EB + 1);
    circfill(s.x, s.y, 2, C.EB + 4);
    pset(s.x - 1, s.y - 1, C.EB + 3);
    pset(s.x, s.y, C.EB + 2);
  }
}
`;
