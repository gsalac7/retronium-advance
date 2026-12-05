// =====================================================================
//  skyfire-code-bullets.js: the game code of "Emberwing", part 2
// ---------------------------------------------------------------------
//  Everything that flies in a line or a curve: the bullet patterns, the
//  emitters that call them from data, the enemy bullets themselves, the
//  paths creatures follow, and the player's own shots.
// =====================================================================

export const PATTERNS = String.raw`
// patterns.js: bullet patterns built from maths.
//
// Every pattern is a small function that calls shoot() a few times with
// different ANGLES. An angle is in radians: 0 points right, PI / 2
// points down (y grows downwards on a screen), PI points left, and a
// whole turn is 2 * PI. shoot() turns an angle and a speed into a
// velocity with the two lines every shooter has somewhere:
//
//     vx = cos(angle) * speed
//     vy = sin(angle) * speed

import { shoot } from './bullets.js';
import { ship } from './state.js';

const TURN = PI * 2;

// The angle from (x, y) to the bird. atan2 takes the y difference FIRST.
export function aimAngle(x, y) {
  return atan2(ship.y - y, ship.x - x);
}

// FAN: n bullets spread evenly across "width" radians, centred on "centre".
// i / (n - 1) runs from 0 to 1 across the fan; taking away 0.5 makes it
// run from -0.5 to +0.5, so the middle bullet flies along the centre.
// A fan of one bullet is an AIMED SHOT: fan(x, y, 1, 0, aimAngle(x, y), ...).
export function fan(x, y, n, width, centre, spd, kind, pal) {
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0 : i / (n - 1) - 0.5;
    shoot(x, y, centre + k * width, spd, kind, pal);
  }
}

// RING: n bullets all the way round. One turn shared out between n
// bullets is TURN / n each; "offset" turns the whole ring.
export function ring(x, y, n, spd, offset, kind, pal) {
  const step = TURN / n;
  for (let i = 0; i < n; i++) shoot(x, y, offset + i * step, spd, kind, pal);
}

// SPIRAL: a small ring ("arms" bullets) whose offset moves on a little
// every time it fires. The emitter remembers the angle between calls.
export function spiral(em, x, y, arms, step, spd, kind, pal) {
  em.ang += step;
  ring(x, y, arms, spd, em.ang, kind, pal);
}

// SINE STREAM: bullets that weave. Each one flies straight along
// "angle", and is then pushed SIDEWAYS by sin(age * freq) * amp. Fired
// one after another they make a snake. (bullets.js does the sideways push.)
export function stream(x, y, angle, spd, amp, freq, kind, pal) {
  const b = shoot(x, y, angle, spd, kind, pal);
  b.wamp = amp;
  b.wfreq = freq;
}

// RUSH: a fan that starts slow and speeds up. Slow bullets are easy to
// read; the acceleration is what catches you.   speed += acc, every frame
export function rush(x, y, n, width, centre, spd, acc, top, kind, pal) {
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0 : i / (n - 1) - 0.5;
    const b = shoot(x, y, centre + k * width, spd, kind, pal);
    b.acc = acc;
    b.top = top;
  }
}

// HOOK: a ring whose bullets turn as they fly: angle += turn for the
// first "frames" frames, then straight on. The ring becomes a pinwheel.
export function hook(x, y, n, spd, turn, frames, offset, kind, pal) {
  const step = TURN / n;
  for (let i = 0; i < n; i++) {
    const b = shoot(x, y, offset + i * step, spd, kind, pal);
    b.turn = turn;
    b.turnT = frames;
  }
}

// WALL WITH A GAP: a column of bullets from top to bottom, all flying
// left, with a hole of "gap" pixels centred on gapY. No aiming at all:
// the only question it asks is "are you in the gap?"
export function wall(x, gapY, gap, spd, kind, pal) {
  for (let y = 5; y < H; y += 10) {
    if (abs(y - gapY) > gap / 2) shoot(x, y, PI, spd, kind, pal);
  }
}
`;

export const EMITTERS = String.raw`
// emitters.js: from data to bullets.
//
// A creature's "fire" list in data/enemies.json (or a boss phase's in
// data/bosses.json) is a list of entries like
//
//     { "p": "fan", "n": 3, "width": 0.5, "spd": 1.4, "every": 110, "first": 50 }
//
// An EMITTER is the little bit of memory that goes with one entry on
// one creature: a countdown, how many shots of a burst are left, and an
// angle for spirals. runEmitter() counts down, warns, and then calls
// the pattern named by "p".
//
//   every   frames between volleys            first   frames before the first one
//   burst   shots in a volley (default 1)     gap     frames between those shots
//   tell    frames of warning before a volley (the creature glows orange)

import { G, ship } from './state.js';
import { aimAngle, fan, ring, spiral, stream, rush, hook, wall } from './patterns.js';
import { spread } from './rng.js';
import { snd } from './fx.js';

export function newEmitter() { return { t: 0, left: 0, ang: 0, told: false, aim: 0, gy: 80 }; }

export function resetEmitter(em, f) {
  em.t = f.first === undefined ? f.every : f.first;
  em.left = 0;
  em.ang = 0;
  em.told = false;
}

// which way a volley points: at the bird (locked when the warning began) or along a fixed angle
function centre(e, em, f) {
  if (f.aim === false) return PI + (f.ang || 0);
  return em.told ? em.aim : aimAngle(e.x, e.y);
}

const FIRE = {
  fan(e, em, f, x, y) { fan(x, y, f.n || 1, f.width || 0, centre(e, em, f), f.spd, f.kind, f.pal); },
  ring(e, em, f, x, y) { em.ang += f.twist || 0; ring(x, y, f.n, f.spd, em.ang, f.kind, f.pal); },
  spiral(e, em, f, x, y) { spiral(em, x, y, f.arms || 1, f.step, f.spd, f.kind, f.pal); },
  stream(e, em, f, x, y) { stream(x, y, centre(e, em, f), f.spd, f.amp, f.freq, f.kind, f.pal); },
  rush(e, em, f, x, y) { rush(x, y, f.n || 1, f.width || 0, centre(e, em, f), f.spd, f.acc, f.top, f.kind, f.pal); },
  hook(e, em, f, x, y) { em.ang += f.twist || 0; hook(x, y, f.n, f.spd, f.turn, f.frames, em.ang, f.kind, f.pal); },
  wall(e, em, f) { wall(W + 4, em.gy, f.gap, f.spd, f.kind, f.pal); },
};
export const PATTERN_NAMES = Object.keys(FIRE);

// Count one emitter down by a frame. Returns true on the frame its volley ends.
export function runEmitter(e, em, f) {
  em.t--;
  const tell = f.tell === undefined ? 12 : f.tell;
  if (!em.told && em.left === 0 && em.t <= tell) {
    // THE TELEGRAPH. Decide now where the volley will go, and show it:
    // from here on the player can read the attack before it exists.
    em.told = true;
    em.aim = aimAngle(e.x, e.y);
    em.gy = clamp(ship.y + spread(70), 28, H - 28);
    if (e.tell < em.t) e.tell = em.t;
    if (tell >= 24) snd('tell', 20);
  }
  if (em.t > 0) return false;
  FIRE[f.p](e, em, f, e.x - e.nose, e.y);
  if (em.left === 0) em.left = f.burst || 1;
  if (--em.left > 0) { em.t = f.gap || 6; return false; }
  em.t = flr(f.every * G.fireRate);      // rank shortens the wait (see rank.js)
  em.told = false;
  return true;
}
`;

export const BULLETS = String.raw`
// bullets.js: the enemy bullets. Up to LIMIT.BULLETS of them, in a pool.
//
// A bullet is plain numbers. Most fly straight, so most frames a bullet
// costs two additions. The fancy ones switch on extra fields:
//
//   acc, top       speed += acc each frame, up to top   (the "rush")
//   turn, turnT    angle += turn for turnT frames       (the "hook")
//   wamp, wfreq    pushed sideways by a sine wave       (the "stream")
//
// (bx, by) is where the bullet is along its straight line; (x, y) is
// where it is drawn and can hit, which differs only for wavy ones.

import { makePool } from './pool.js';
import { G, ship, T, PAL, LIMIT, TUNE } from './state.js';
import { graze, addScore } from './scoring.js';
import { puff } from './fx.js';

const make = () => ({ x: 0, y: 0, bx: 0, by: 0, vx: 0, vy: 0, ang: 0, spd: 0, acc: 0, top: 0, turn: 0, turnT: 0, wamp: 0, wfreq: 0, t: 0, kind: 0, pal: 0, r: 2, grazed: false });
export const bullets = makePool(LIMIT.BULLETS, make);

// When the pool is full shoot() hands back this one, which belongs to
// nobody. Patterns can set fields on it without checking for "no bullet".
const spare = make();

// How big each kind's hitbox is (pellet, orb, diamond, big orb). All are
// smaller than their pictures: see "The hitbox is not the picture" in the tutorial.
const RADIUS = [1.5, 2.5, 2, 3.5];

export function shoot(x, y, ang, spd, kind, pal) {
  const b = bullets.spawn() || spare;
  spd *= G.bulletSpeed;                 // rank makes every bullet a little faster
  b.x = b.bx = x;
  b.y = b.by = y;
  b.ang = ang;
  b.spd = spd;
  b.vx = cos(ang) * spd;
  b.vy = sin(ang) * spd;
  b.acc = 0; b.top = 0; b.turn = 0; b.turnT = 0; b.wamp = 0; b.wfreq = 0;
  b.t = 0;
  b.kind = kind || 0;
  b.pal = pal ? PAL.VIOLET : PAL.PINK;
  b.r = RADIUS[b.kind];
  b.grazed = false;
  return b;
}

// Move every bullet. Returns true if one of them hit the bird this frame.
export function updateBullets() {
  let hit = false;
  const sx = ship.x, sy = ship.y, alive = ship.dead === 0;
  const grazeR2 = TUNE.GRAZE_R * TUNE.GRAZE_R;
  for (let i = bullets.live - 1; i >= 0; i--) {
    const b = bullets.items[i];
    b.t++;
    if (b.acc !== 0 || b.turnT > 0) {
      // only bullets that change speed or direction pay for sin and cos again
      if (b.acc !== 0) b.spd = min(b.top * G.bulletSpeed, b.spd + b.acc);
      if (b.turnT > 0) { b.ang += b.turn; b.turnT--; }
      b.vx = cos(b.ang) * b.spd;
      b.vy = sin(b.ang) * b.spd;
    }
    b.bx += b.vx;
    b.by += b.vy;
    if (b.wamp !== 0) {
      // sideways is the flight direction turned a quarter turn: (-sin, cos)
      const s = sin(b.t * b.wfreq) * b.wamp;
      b.x = b.bx - sin(b.ang) * s;
      b.y = b.by + cos(b.ang) * s;
    } else { b.x = b.bx; b.y = b.by; }

    if (b.bx < -12 || b.bx > W + 12 || b.by < -12 || b.by > H + 12) { bullets.kill(i); continue; }
    if (!alive) continue;

    // Circle against circle, without a square root: compare SQUARED distances.
    const dx = b.x - sx, dy = b.y - sy, d2 = dx * dx + dy * dy;
    const reach = b.r + TUNE.HIT_R;
    if (d2 < reach * reach) {
      hit = true;
      bullets.kill(i);
    } else if (!b.grazed && d2 < grazeR2 && ship.inv === 0) {
      b.grazed = true;                   // each bullet pays out once
      graze(b.x, b.y);
    }
  }
  return hit;
}

// Wipe every bullet off the screen (a bomb, a boss changing phase, losing a life).
// With pay = true each one becomes a few points and a pink puff.
export function cancelBullets(pay) {
  for (let i = 0; i < bullets.live; i++) {
    const b = bullets.items[i];
    puff(b.x, b.y, 2, 1, 1, 14);
    if (pay) addScore(20);
  }
  bullets.clear();
}

// One options object per palette, made once. Writing spr(n, x, y, { pal: 8 })
// in the loop would make 400 small objects a frame: the very rubbish the pool avoids.
const LOOK = [];
LOOK[PAL.PINK] = { pal: PAL.PINK };
LOOK[PAL.VIOLET] = { pal: PAL.VIOLET };

export function drawBullets() {
  for (let i = 0; i < bullets.live; i++) {
    const b = bullets.items[i];
    spr(T.BULLET + b.kind, b.x - 4, b.y - 4, LOOK[b.pal]);
  }
}
`;

export const PATHS = String.raw`
// paths.js: where is a creature at time t?
//
// Creatures in this game do not steer. Each follows a PATH: a function
// that takes the frames since it appeared (t) and gives back a place.
// Because the place depends only on t, a wave of five creatures started
// 12 frames apart flies in a perfect line, and a stage plays the same
// every time. The paths themselves are data (data/paths.json); this
// file knows the five KINDS of path:
//
//   line     x = x0 + vx*t          y = y0 + vy*t
//   sine     the same, plus         y += sin(t * freq) * amp
//   bezier   one smooth curve between two end points, bent by two "handles"
//   spline   a smooth curve that passes THROUGH a list of points
//   perch    fly in, hover a while, fly away again (swoop and leave)
//
// "y0" comes from the timeline; "flip" mirrors a path top to bottom, so
// one curve gives two waves.

const START_X = 252;          // just off the right edge of the screen
const out = { x: 0, y: 0, done: false };

// CUBIC BEZIER: four points. The curve starts at p0, ends at p3, and is
// pulled toward p1 and p2 without touching them. For u from 0 to 1:
//
//   B(u) = (1-u)^3 p0 + 3 (1-u)^2 u p1 + 3 (1-u) u^2 p2 + u^3 p3
//
// The four weights always add up to 1, so B(u) is a blend of the points.
function bezier(a, b, c, d, u) {
  const v = 1 - u;
  return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d;
}

// CATMULL-ROM SPLINE: the curve between p1 and p2, shaped by their
// neighbours p0 and p3 so that it leaves and arrives smoothly. Chain the
// segments and the creature passes through every point in the list.
function catmull(p0, p1, p2, p3, u) {
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (3 * p1 - p0 - 3 * p2 + p3) * u3);
}

const KINDS = {
  line(p, t, y0) {
    out.x = START_X + p.vx * t;
    out.y = y0 + (p.vy || 0) * t;
  },
  sine(p, t, y0) {
    out.x = START_X + p.vx * t;
    out.y = y0 + sin(t * p.freq) * p.amp;
  },
  bezier(p, t, y0) {
    const u = min(1, t / p.frames), q = p.pts;
    out.x = bezier(q[0][0], q[1][0], q[2][0], q[3][0], u);
    out.y = bezier(q[0][1], q[1][1], q[2][1], q[3][1], u) + y0;
    out.done = u >= 1;
  },
  spline(p, t, y0) {
    const q = p.pts, last = q.length - 1;
    const s = min(last - 0.0001, t / p.per), i = flr(s), u = s - i;      // which segment, and how far along it
    const a = q[max(0, i - 1)], b = q[i], c = q[min(last, i + 1)], d = q[min(last, i + 2)];
    out.x = catmull(a[0], b[0], c[0], d[0], u);
    out.y = catmull(a[1], b[1], c[1], d[1], u) + y0;
    out.done = t >= last * p.per;
  },
  perch(p, t, y0) {
    // in: ease out from the edge to the perch. hold: bob gently. out: speed away.
    if (t < p.in) {
      const k = 1 - t / p.in;
      out.x = p.x + (START_X - p.x) * k * k;
    } else if (t < p.in + p.hold) {
      out.x = p.x + sin((t - p.in) * 0.05) * 3;
    } else {
      const k = t - p.in - p.hold;
      out.x = p.x + k * k * p.leave * 0.02;
    }
    out.y = y0 + sin(t * 0.04) * 6;
  },
};
export const PATH_KINDS = Object.keys(KINDS);

// Fill in and return the shared "out" (no new object per creature per frame).
export function pathAt(p, t, y0, flip) {
  out.done = false;
  KINDS[p.kind](p, t, y0);
  if (flip) out.y = H - out.y;
  if (out.x < -24 || out.x > START_X + 4 || out.y < -40 || out.y > H + 40) out.done = t > 30;
  return out;
}
`;

export const SHOTS = String.raw`
// shots.js: Emberwing's own shots, and the four weapons.
//
// A weapon is DATA (data/weapons.json): for each level, how often it
// fires and a list of shots, each with an offset, an angle in degrees,
// a speed and a damage. fireWeapon() just reads the list. To invent a
// weapon you add an entry to the file; no code changes.
//
//   "pierce": true    the shot goes through creatures (the lance)
//   "home": 0.09      it turns toward the nearest creature by up to
//                     this many radians a frame (the seekers)

import { makePool } from './pool.js';
import { ship, T, LIMIT, PAL } from './state.js';
import { pad } from './input.js';
import { enemies, hurtEnemy } from './enemies.js';
import { puff, snd } from './fx.js';
import weapons from './data/weapons.json';

export const shots = makePool(LIMIT.SHOTS, () => ({ x: 0, y: 0, vx: 0, vy: 0, ang: 0, spd: 0, dmg: 1, kind: 0, pierce: false, home: 0, last: null, t: 0 }));
export { weapons };

const DEG = PI / 180;
const FOCUS_SQUEEZE = 0.35;      // holding focus pulls a spread weapon in to a third of its width

export function fireWeapon() {
  if (ship.fireT > 0) { ship.fireT--; return; }
  const lv = weapons[ship.weapon].levels[ship.level];
  ship.fireT = lv.every;
  const squeeze = pad.focus ? FOCUS_SQUEEZE : 1;
  for (let i = 0; i < lv.shots.length; i++) {
    const d = lv.shots[i], s = shots.spawn();
    if (!s) break;
    s.ang = (d.ang || 0) * DEG * (d.home ? 1 : squeeze);
    s.spd = d.spd;
    s.x = ship.x + 8;
    s.y = ship.y + (d.dy || 0) * squeeze;
    s.vx = cos(s.ang) * s.spd;
    s.vy = sin(s.ang) * s.spd;
    s.dmg = d.dmg;
    s.kind = d.kind || 0;
    s.pierce = !!d.pierce;
    s.home = d.home || 0;
    s.last = null;
    s.t = 0;
  }
  snd('shot', 5);
}

// HOMING. Find the nearest creature, find the angle to it, and turn
// toward that angle by a limited amount. The one subtle step is the
// DIFFERENCE between two angles: plain subtraction can say "turn 350
// degrees left" when "10 degrees right" is meant. Wrapping it through
// sin and cos always gives the short way round, from -PI to PI.
function steer(s) {
  let best = null, bestD = 1e9;
  for (let k = 0; k < enemies.live; k++) {
    const e = enemies.items[k];
    if (e.dead || e.x > W + 4) continue;
    const dx = e.x - s.x, dy = e.y - s.y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = e; }
  }
  if (!best) return;
  const want = atan2(best.y - s.y, best.x - s.x);
  const diff = atan2(sin(want - s.ang), cos(want - s.ang));
  s.ang += clamp(diff, -s.home, s.home);
  s.vx = cos(s.ang) * s.spd;
  s.vy = sin(s.ang) * s.spd;
}

export function updateShots() {
  for (let i = shots.live - 1; i >= 0; i--) {
    const s = shots.items[i];
    s.t++;
    if (s.home && s.t > 6 && s.t < 120) steer(s);
    s.x += s.vx;
    s.y += s.vy;
    if (s.x > W + 8 || s.x < -8 || s.y < -8 || s.y > H + 8) { shots.kill(i); continue; }
    for (let k = enemies.live - 1; k >= 0; k--) {
      const e = enemies.items[k];
      if (e.dead || e === s.last) continue;
      // Your shots are generous the other way round: the creature's hit
      // circle is its whole body, plus 3 pixels for the shot.
      const dx = e.x - s.x, dy = e.y - s.y, reach = e.r + 3;
      if (dx * dx + dy * dy >= reach * reach) continue;
      hurtEnemy(e, s.dmg);
      puff(s.x, s.y, 2, 0, 1.2, 8);
      if (!s.pierce) { shots.kill(i); break; }
      s.last = e;                        // a piercing shot hurts each creature once, not every frame
    }
  }
}

const LOOK = { pal: PAL.WARM };

export function drawShots() {
  for (let i = 0; i < shots.live; i++) {
    const s = shots.items[i];
    spr(T.SHOT + s.kind, s.x - 4, s.y - 4, LOOK);
  }
}
`;
