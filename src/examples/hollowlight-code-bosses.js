// =====================================================================
//  hollowlight-code-bosses.js: the game code of "Hollowlight", part 6
// ---------------------------------------------------------------------
//  The four bosses: bosses/common.js and one file each. Each constant is
//  one file of the finished project, as text (no backticks or
//  dollar-braces inside).
// =====================================================================

export const COMMON = String.raw`
// bosses/common.js: what the four bosses share.
//
// A boss is an ordinary creature (see enemies/base.js) with more health
// and a LIST OF MOVES per phase. It works like a playlist:
//
//   rest  ->  next move in the list  ->  rest  ->  the one after  -> ...
//
// Each move is a state with its own tell at the front. When health
// drops past a mark, phase() switches to the next, harder list: the
// boss roars, its shots are wiped (a breath for the player), and it
// starts that list from the top.

import { go } from '../enemies/base.js';
import { clearEshots } from '../eshots.js';
import { ROOM, C } from '../state.js';
import { snd, ring, flash, hitstop } from '../fx.js';

export function startBoss(e) {
  e.phase = 0;
  e.i = -1;                // which move of the list we are on
  rest(e, 80);
}

// Call first in update(). cuts are the health fractions where phases change, e.g. [0.5].
// Gives back true on the frame the phase changes.
export function phase(e, cuts) {
  let p = 0;
  for (const c of cuts) if (e.hp / e.maxHp <= c) p++;
  if (p <= e.phase) return false;
  e.phase = p;
  e.i = -1;
  e.gone = e.air = false;
  e.lift = 0; e.jx = 0;
  clearEshots(true);
  shake(5, 20);
  hitstop(10);
  flash(0.5, 31, 31, 31);
  snd('roar', 6);
  ring(e.x, e.y, e.r, 90, 24, C.CREAM);
  rest(e, 70);
  return true;
}

export function rest(e, frames) {
  go(e, 'rest');
  e.restFor = frames;
  e.sx = e.sy = 1;
}

// Rested long enough? Then start the next move of the list (with its tell showing).
export function nextMove(e, moves) {
  if (e.t <= e.restFor) return;
  e.i = (e.i + 1) % moves.length;
  go(e, moves[e.i], true);
  snd('tell', 6);
}

// Drift toward a point, staying inside the room. Bosses float; they do not bump into things.
export function hover(e, x, y, spd) {
  const d = dist(e.x, e.y, x, y);
  if (d > 1) { e.x += (x - e.x) / d * min(spd, d); e.y += (y - e.y) / d * min(spd, d); }
  e.x = clamp(e.x, ROOM.L + e.r, ROOM.R - e.r);
  e.y = clamp(e.y, ROOM.T + e.r, ROOM.B - e.r);
}

// The dotted "I am about to charge along here" line, shared with the Ratchet's look.
export function tellLine(e) {
  for (let d = 16; d < 220; d += 8) {
    if ((d / 8 + flr(frame() / 4)) % 2) rectfill(e.x + cos(e.a) * d - 1, e.y + sin(e.a) * d - 1, 3, 3, C.EB + 7);
  }
}
`;

export const CUCKOO = String.raw`
// bosses/cuckoo.js: the Grand Cuckoo, boss of the Bell Loft.
//
//   leap   crouch (30 frames) while a red circle marks the landing, fly
//          there, and stamp: a ring of shots goes out
//   fan    open wide and glow (36 frames), then volleys of feathers
//   call   (phase 2) rattle, and two Dustmotes arrive
//
// Phase 2 starts at half health: bigger rings, wider fans, more leaps.

import { toHero, spawn, enemies, clock } from '../enemies/base.js';
import { startBoss, phase, rest, nextMove } from './common.js';
import { efan, ering, drawWarn, slam } from '../eshots.js';
import { hero, ROOM } from '../state.js';
import { snd } from '../fx.js';

const MOVES = [
  ['leap', 'fan', 'leap'],
  ['leap', 'call', 'fan', 'leap', 'leap'],
];
const CROUCH = 30, AIR = 28;

export const cuckoo = {
  init(e) { startBoss(e); },

  update(e) {
    if (phase(e, [0.5])) return;
    const hard = e.phase > 0;
    if (e.state === 'rest') {
      e.sy = 1 + sin(e.t * 0.15) * 0.03;
      nextMove(e, MOVES[e.phase]);
    } else if (e.state === 'leap') {
      if (e.n === 0) {                                   // first frame: choose where to land
        e.n = 1;
        e.x0 = e.x; e.y0 = e.y;
        e.x1 = clamp(hero.x, ROOM.L + 16, ROOM.R - 16); e.y1 = clamp(hero.y, ROOM.T + 16, ROOM.B - 16);
      }
      e.c += clock();
      if (e.c < CROUCH) { e.sx = 1.15; e.sy = 0.75; }
      else if (e.c < CROUCH + AIR) {
        const p = (e.c - CROUCH) / AIR;
        e.tell = false;
        e.gone = e.air = true;
        e.x = lerp(e.x0, e.x1, p); e.y = lerp(e.y0, e.y1, p);
        e.lift = sin(p * PI) * 46;
        e.sx = 0.95; e.sy = 1.1;
      } else {
        e.gone = e.air = false;
        e.lift = 0;
        e.x = e.x1; e.y = e.y1;
        slam(e.x, e.y, 20);
        ering(e.x, e.y, hard ? 12 : 8, 1.15, e.t);
        rest(e, hard ? 28 : 45);
      }
    } else if (e.state === 'fan') {
      if (e.t < 36) { e.sx = e.sy = 1 + e.t / 36 * 0.12; return; }
      e.tell = false;
      e.sx = e.sy = 1;
      const volley = flr((e.t - 36) / 16);              // one volley every 16 frames
      if (volley >= e.n) {
        e.n = volley + 1;
        // every other volley leans the other way, so standing still between two feathers does not work twice
        efan(e.x, e.y - 4, toHero(e) + (volley % 2 ? 0.1 : -0.1), hard ? 7 : 5, hard ? 1.5 : 1.1, 1.5);
        snd('shot', 6);
      }
      if (e.n >= (hard ? 4 : 3)) rest(e, 50);
    } else if (e.state === 'call') {
      e.jx = sin(e.t * 2) * 2;
      if (e.t > 40) {
        e.jx = 0;
        for (const side of [-1, 1]) {
          if (enemies.length < 7) spawn('dust', clamp(e.x + side * 24, ROOM.L + 8, ROOM.R - 8), e.y + 6, { parent: e });
        }
        rest(e, 60);
      }
    }
  },

  under(e) {
    if (e.state === 'leap' && e.n) drawWarn(e.x1, e.y1, 20, e.c / (CROUCH + AIR));
  },
};
`;

export const REGENT = String.raw`
// bosses/regent.js: the Wax Regent, boss of the Gearworks.
//
//   spiral  its flame flares (30 frames), then two arms of slow drips
//           wind outward for two and a half seconds
//   lob     red circles mark where blobs of wax will land
//   dash    (phase 2) a dotted line, then it slides across the room,
//           leaving pools of hot wax behind it
//
// Phase 2 starts at half health: three spiral arms that pause and then
// turn the other way, five lobs, and the dash.

import { toHero } from '../enemies/base.js';
import { startBoss, phase, rest, nextMove, hover, tellLine } from './common.js';
import { eshoot, ering, hazard } from '../eshots.js';
import { slide } from '../walls.js';
import { hero, run, ROOM } from '../state.js';
import { rng } from '../rng.js';
import { snd } from '../fx.js';

const MOVES = [
  ['spiral', 'lob', 'spiral', 'lob'],
  ['spiral', 'dash', 'lob', 'dash'],
];

export const regent = {
  init(e) { startBoss(e); e.sa = 0; e.dir = 1; },

  update(e, k) {
    if (phase(e, [0.5])) return;
    const hard = e.phase > 0;
    if (e.state === 'rest') {
      // wander slowly round the middle of the room
      hover(e, ROOM.CX + sin(run.frames * 0.011) * 60, ROOM.CY - 14 + cos(run.frames * 0.017) * 22, 0.45 * k);
      nextMove(e, MOVES[e.phase]);
    } else if (e.state === 'spiral') {
      if (e.t < 30) { e.sy = 1 + e.t / 30 * 0.15; return; }
      e.sy = 1;
      // phase 2: stop half way, glow again, and wind the other way (e.c remembers that we have turned)
      const pause = hard && e.t > 100 && e.t < 124;
      e.tell = pause;
      if (hard && e.t >= 124 && e.c === 0) { e.c = 1; e.dir = -e.dir; }
      const step = flr((e.t - 30) / 7);                  // one puff every 7 frames
      if (step >= e.n) {
        e.n = step + 1;
        if (!pause) {
          const arms = hard ? 3 : 2;
          for (let j = 0; j < arms; j++) eshoot(e.x, e.y, e.sa + j * PI * 2 / arms, 1.05);
          e.sa += e.dir * 0.28;
        }
      }
      if (e.t > 180) rest(e, 45);
    } else if (e.state === 'lob') {
      if (e.t < 24) { e.sx = e.sy = 1 + e.t / 24 * 0.12; return; }
      e.tell = false;
      e.sx = e.sy = 1;
      const shot = flr((e.t - 24) / 12);
      if (shot >= e.n) {
        e.n = shot + 1;
        // the first lands on the hero; the rest scatter around them
        const spread = shot === 0 ? 0 : 38;
        const x = clamp(hero.x + (rng.roll.next() - 0.5) * 2 * spread, ROOM.L + 10, ROOM.R - 10);
        const y = clamp(hero.y + (rng.roll.next() - 0.5) * 2 * spread, ROOM.T + 10, ROOM.B - 10);
        hazard(x, y, 17, 55, 8);
        snd('tell', 6);
      }
      if (e.n >= (hard ? 5 : 3)) rest(e, 55);
    } else if (e.state === 'dash') {
      if (e.n === 0) { e.n = 1; e.a = toHero(e); }
      if (e.t < 40) { e.jx = sin(e.t * 2.4) * 1.5; return; }
      e.tell = false;
      e.jx = 0;
      const hit = slide(e, cos(e.a) * 3 * k, sin(e.a) * 3 * k, e.r - 1, true);
      const puddle = flr((e.t - 40) / 9);
      if (puddle >= e.n) { e.n = puddle + 1; hazard(e.x, e.y, 11, 18, 150); }
      if (hit || e.t > 110) {
        shake(4, 10);
        snd('land', 5);
        ering(e.x, e.y, 10, 1.1, e.t);
        rest(e, 55);
      }
    }
  },

  under(e) {
    if (e.state === 'dash' && e.t < 40 && e.n) tellLine(e);
  },
};
`;

export const ESCAPEMENT = String.raw`
// bosses/escapement.js: the Escapement, boss of the Pendulum Vault.
//
// A great wheel with two arms of hammer bobs that never stop turning.
// The arms are not shots: they are drawn in over() and checked against
// the hero in update(). The far left and right of the room are out of
// their reach, and the other moves are there to flush you out.
//
//   reverse  the arms glow and slow to a stop (40 frames), then turn the other way
//   burst    glow (30 frames), then quick lines of three aimed shots
//   roll     a dotted line; the arms fold in and the wheel charges along it
//   rings    (phase 2) rings of shots with one gap to slip through
//
// Phase 2 starts at half health: a fourth bob on each arm, faster turning.

import { toHero } from '../enemies/base.js';
import { startBoss, phase, rest, nextMove, hover, tellLine } from './common.js';
import { eshoot, ering } from '../eshots.js';
import { slide } from '../walls.js';
import { hurtHero } from '../player.js';
import { hero, ROOM, T, PAL, C } from '../state.js';
import { snd } from '../fx.js';

const MOVES = [
  ['burst', 'reverse', 'burst', 'roll'],
  ['rings', 'reverse', 'burst', 'roll'],
];

// Where bob i (1, 2, 3...) of arm j (0 or 1) is right now.
function bobAt(e, j, i) {
  const r = (10 + i * 14) * e.reach, a = e.arm + j * PI;
  return [e.x + cos(a) * r, e.y + sin(a) * r];
}

export const escapement = {
  init(e) { startBoss(e); e.arm = 0; e.armDir = 1; e.armV = 0; e.reach = 1; },

  update(e, k) {
    if (phase(e, [0.5])) return;
    const hard = e.phase > 0, s = e.state;
    // the arms: always turning, easing toward the speed they should have
    const stopped = (s === 'reverse' && e.t < 40) || s === 'roll';
    e.armV = lerp(e.armV, stopped ? 0 : (hard ? 0.022 : 0.018) * e.armDir, 0.06);
    e.arm += e.armV * k;
    e.reach = lerp(e.reach, s === 'roll' ? 0.3 : 1, 0.08);
    for (let j = 0; j < 2; j++) for (let i = 1; i <= (hard ? 4 : 3); i++) {
      const [x, y] = bobAt(e, j, i);
      if (dist(x, y, hero.x, hero.y) < 6) hurtHero(1, x, y);
    }

    if (s === 'rest') {
      hover(e, ROOM.CX, ROOM.CY, 0.35 * k);
      nextMove(e, MOVES[e.phase]);
    } else if (s === 'reverse') {
      if (e.t > 40) { e.armDir = -e.armDir; rest(e, 25); }
    } else if (s === 'burst') {
      if (e.t < 30) return;
      e.tell = false;
      const step = flr((e.t - 30) / 5);                  // a slot every 5 frames...
      if (step >= e.n) {
        e.n = step + 1;
        if (step % 6 === 0) e.a = toHero(e);             // ...aim at the start of each group of six...
        if (step % 6 < 3) { eshoot(e.x, e.y, e.a, 1.6); snd('shot', 6); }   // ...and fire in the first three
      }
      if (e.n >= (hard ? 24 : 18)) rest(e, 40);
    } else if (s === 'rings') {
      if (e.t < 30) return;
      e.tell = false;
      const wave = flr((e.t - 30) / 34);
      if (wave >= e.n) {
        e.n = wave + 1;
        ering(e.x, e.y, 24, 1, 0, e.seed * 6 + wave * 2.1, 4);         // 24 shots, 4 left out
        snd('tell', 6);
      }
      if (e.n >= 3) rest(e, 50);
    } else if (s === 'roll') {
      if (e.n === 0) { e.n = 1; e.a = toHero(e); }
      if (e.t < 40) { e.jx = sin(e.t * 2.4) * 1.5; return; }
      e.tell = false;
      e.jx = 0;
      const hit = slide(e, cos(e.a) * 2.8 * k, sin(e.a) * 2.8 * k, e.r - 1, true);
      if (hit || e.t > 100) {
        shake(4, 10);
        snd('land', 5);
        ering(e.x, e.y, 12, 1.1, e.t);
        rest(e, 55);
      }
    }
  },

  under(e) {
    if (e.state === 'roll' && e.t < 40 && e.n) tellLine(e);
  },

  over(e) {
    const glow = e.state === 'reverse' && frame() % 6 < 3;
    const last = e.phase > 0 ? 4 : 3;
    for (let j = 0; j < 2; j++) {
      const [ex, ey] = bobAt(e, j, last);
      line(e.x, e.y, ex, ey, C.BROWN);
      for (let i = 1; i < last; i++) {
        const [x, y] = bobAt(e, j, i);
        circfill(x, y, 3, glow ? C.ORANGE : C.BROWN);
        circfill(x - 1, y - 1, 1, glow ? C.CREAM : C.TAN);
      }
      spr(T.BOB, ex - 8, ey - 8, { w: 2, h: 2, pal: glow ? PAL.TELL : PAL.BRASS });
    }
  },
};
`;

export const HOUR = String.raw`
// bosses/hour.js: the Hollow Hour, the last boss.
//
//   hands    thin red lines right across the room show where the clock
//            hands will strike; most of a second later they do
//   ring     glow (30 frames), then circles of shots, each turned a
//            little from the last
//   chimes   red circles keep landing where the hero stands: keep walking
//   blink    (phase 2 on) it fades, a ring shows where it will return
//
// Three phases, at two thirds and one third health. Each brings two
// Blink Wisps, more hands, more rings and more chimes.

import { toHero, spawn, enemies } from '../enemies/base.js';
import { startBoss, phase, rest, nextMove, hover } from './common.js';
import { ering, hazard, beam } from '../eshots.js';
import { hero, run, ROOM, C } from '../state.js';
import { rng } from '../rng.js';
import { snd } from '../fx.js';

const MOVES = [
  ['hands', 'ring', 'chimes'],
  ['blink', 'hands', 'ring', 'blink', 'chimes'],
  ['blink', 'hands', 'chimes', 'ring', 'hands'],
];

export const hour = {
  init(e) { startBoss(e); },

  update(e, k) {
    if (phase(e, [0.66, 0.33])) {
      for (const side of [-1, 1]) if (enemies.length < 6) spawn('wisp', ROOM.CX + side * 70, ROOM.CY + 30, { parent: e });
      return;
    }
    const s = e.state, ph = e.phase;
    e.lift = 3 + sin(run.frames * 0.07) * 2;
    if (s === 'rest') {
      hover(e, ROOM.CX + sin(run.frames * 0.009) * 50, ROOM.CY - 22, 0.3 * k);
      nextMove(e, MOVES[ph]);
    } else if (s === 'hands') {
      const warn = ph === 2 ? 42 : 52, every = warn + 30, sets = ph ? 2 : 1;
      if (e.n < sets && e.t >= e.n * every) {
        const count = ph === 2 ? 3 : 2, a = toHero(e) + e.n * 0.4;
        for (let i = 0; i < count; i++) beam(e.x, e.y, a + i * PI / count, warn, 20, 9);
        e.n++;
        snd('tell', 6);
      }
      e.tell = e.t % every < warn;
      if (e.t > sets * every) rest(e, 40);
    } else if (s === 'ring') {
      if (e.t < 30) return;
      e.tell = false;
      const wave = flr((e.t - 30) / 28);
      if (wave >= e.n) {
        e.n = wave + 1;
        ering(e.x, e.y - e.lift, 14, 1.1, e.seed * 6 + (wave % 2) * PI / 14);
        snd('shot', 6);
      }
      if (e.n >= 2 + ph) rest(e, 40);
    } else if (s === 'chimes') {
      const chime = flr(e.t / (ph === 2 ? 13 : 16));
      if (chime >= e.n) {
        e.n = chime + 1;
        hazard(clamp(hero.x, ROOM.L + 6, ROOM.R - 6), clamp(hero.y, ROOM.T + 6, ROOM.B - 6), 15, 45, 8);
      }
      if (e.n >= 6 + ph * 2) rest(e, 50);
    } else if (s === 'blink') {
      if (e.t < 18) { e.sx = e.sy = max(0.15, 1 - e.t / 18); return; }
      if (e.n === 0) {
        e.n = 1;
        e.gone = true;
        e.tell = false;
        for (let i = 0; i < 14; i++) {
          const x = ROOM.L + 24 + rng.roll.next() * (ROOM.R - ROOM.L - 48), y = ROOM.T + 24 + rng.roll.next() * (ROOM.B - ROOM.T - 48);
          if (dist(x, y, hero.x, hero.y) > 60) { e.x = x; e.y = y; break; }
        }
        snd('blink', 6);
      }
      if (e.t > 52) {
        e.gone = false;
        e.sx = e.sy = 1;
        if (ph === 2) ering(e.x, e.y, 8, 1, e.t);
        rest(e, 30);
      }
    }
  },

  under(e) {
    if (e.state !== 'blink' || !e.gone) return;
    circ(e.x, e.y, 20 - (e.t - 18) / 34 * 8, frame() % 4 < 2 ? C.CREAM : C.PURPLE);
    pset(e.x, e.y, C.CREAM);
  },
};
`;
