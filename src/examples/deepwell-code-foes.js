// =====================================================================
//  deepwell-code-foes.js: the game code of "Deepwell", part 5
// ---------------------------------------------------------------------
//  The nine creatures. foes/base.js is what they share (being hit,
//  knock-back, touching Wren, drawing, their shots); then one small
//  file per kind, each a state machine of three or four states with a
//  warning before every attack. No backticks or dollar-braces inside.
// =====================================================================

export const BASE = String.raw`
// foes/base.js: what every creature shares.
//
// A creature is a plain object: where it is, how fast it moves, its
// hearts, and ONE word saying what it is doing (f.state) with a count
// of frames it has been doing it (f.t). Each kind's file only decides
// how the word changes. Everything else is here, written once:
// being hit, flashing, knock-back, hurting Wren on touch, drawing.

import DEFS from '../data/foes.json';
import { game, hero, T, PAL, roll } from '../state.js';
import { damage } from '../hero/core.js';
import { fallAndSlide } from '../mover.js';
import { spawnDrop } from '../things.js';
import { hitStop } from '../fx.js';

export const foes = [];
export const shots = [];
const KINDS = [];
export function kind(i, k) { KINDS[i] = k; }          // each kind's file signs itself in

export function spawnFoe(i, bx, by) {
  const def = DEFS[i];
  const f = {
    kind: i, def, w: def.w, h: def.h, x: bx + (16 - def.w) / 2, y: by + 16 - def.h,
    vx: 0, vy: 0, hp: def.hp, state: 'idle', t: 0, face: -1, flash: 0, stun: 0, ground: false,
    alt: false, shield: false, dead: false,
  };
  f.ox = f.x; f.oy = f.y;                             // home: where the room file put it
  if (KINDS[i].init) KINDS[i].init(f);
  foes.push(f);
  return f;
}

// Change what a creature is doing. Every kind uses this, so f.t always
// means "frames in this state".
export function set(f, state) { f.state = state; f.t = 0; }

// A warning before an attack: stop, shake, play the "tell" sound.
export function tell(f) { set(f, 'tell'); f.vx = 0; sfx('tell'); }

export const dirTo = (f) => (hero.x + hero.w / 2 < f.x + f.w / 2 ? -1 : 1);
export const near = (f, rx, ry) => abs(hero.x + 5 - f.x - f.w / 2) < rx && abs(hero.y + 7 - f.y - f.h / 2) < ry;
// Is there floor just ahead? Walkers turn round instead of stepping off.
export const floorAhead = (f) => solid(f.x + (f.face > 0 ? f.w + 2 : -3), f.y + f.h + 3);

export function hurtFoe(f, dmg, dir) {
  if (f.dead) return false;
  if (f.shield) { sfx('ting'); return false; }
  f.hp -= dmg;
  f.flash = 8;
  f.stun = 12;                                        // knocked back: its own brain waits
  if (!f.def.heavy) { f.vx = dir * 1.8; if (f.def.walks) f.vy = -1.6; }
  sfx('hit');
  burst(f.x + f.w / 2, f.y + f.h / 2, [PAL.THING * 16 + 8, PAL.THING * 16 + 3], 6, { speed: 1.6, life: 14 });
  if (f.hp <= 0) {
    f.dead = true;
    sfx('kill');
    hitStop(5);
    burst(f.x + f.w / 2, f.y + f.h / 2, [f.def.pal * 16 + 4, f.def.pal * 16 + 3, f.def.pal * 16 + 2], 18, { speed: 2.4, life: 28, gravity: 0.08, size: 2 });
    if (roll() < f.def.drop) spawnDrop(f.x + f.w / 2 - 4, f.y);
  }
  return true;
}

export function updateFoes() {
  for (const f of foes) {
    if (f.dead) continue;
    f.t++;
    if (f.flash > 0) f.flash--;
    if (f.stun > 0) {
      f.stun--;
      if (f.def.walks) fallAndSlide(f); else { f.x += f.vx; f.vx *= 0.8; }
    } else KINDS[f.kind].update(f);
    if (f.y > game.room.ph + 32) f.dead = true;     // fell out of the room
    if (!f.shield && overlap(hero, f)) damage(1, f.x + f.w / 2);
  }
  for (let i = foes.length - 1; i >= 0; i--) if (foes[i].dead) foes.splice(i, 1);
  for (const s of shots) {
    s.vy += s.g; s.x += s.vx; s.y += s.vy; s.life--;
    if (solid(s.x + 3, s.y + 3) || s.life <= 0) { s.life = 0; burst(s.x + 3, s.y + 3, [PAL.THING * 16 + 6, PAL.THING * 16 + 5], 5, { speed: 1, life: 12 }); }
    else if (overlap(hero, s) && damage(1, s.x)) s.life = 0;
  }
  for (let i = shots.length - 1; i >= 0; i--) if (shots[i].life <= 0) shots.splice(i, 1);
}

export function shoot(x, y, vx, vy, g) {
  shots.push({ x, y, w: 6, h: 6, vx, vy, g: g || 0, life: 240 });
  sfx('spit');
}

export function drawFoes() {
  for (const f of foes) {
    const fr = f.def.frame * 2 + (f.alt ? 1 : 0);
    const tile = T.BEAST + (fr % 16) * 2 + flr(fr / 16) * 64;
    // the picture is 16x16 and stands on the bottom middle of the box
    let x = flr(f.x) + f.w / 2 - 8, y = flr(f.y) + f.h - 16 + (f.def.sink || 0);
    if (f.state === 'tell') x += (f.t % 4 < 2 ? -1 : 1);       // the shake that says "look out"
    if (f.shield && f.t % 2) continue;                          // faded: drawn every other frame
    spr(tile, x, y, { w: 2, h: 2, flipX: f.def.faces ? f.face < 0 : false, flipY: !!f.upside, pal: f.flash > 0 ? PAL.FLASH : f.def.pal });
    hitbox(f.x, f.y, f.w, f.h, 4);
  }
  for (const s of shots) spr(s.life % 8 < 4 ? T.SHOT : T.SHOT2, s.x - 1, s.y - 1);
}
`;

export const MOSSLING = String.raw`
// foes/mossling.js: a blob that walks back and forth.
// The simplest brain there is: one state. It is in the first rooms so the
// first thing a player learns to hit holds no surprises.

import { kind, floorAhead } from './base.js';
import { fallAndSlide } from '../mover.js';

kind(0, {
  update(f) {
    f.vx = f.face * 0.4;
    const bumped = fallAndSlide(f);
    if (f.ground && (bumped || !floorAhead(f))) f.face = -f.face;
    f.alt = f.t % 40 < 20;
  },
});
`;

export const SNAPPER = String.raw`
// foes/snapper.js: sits still, then lunges.
//   idle -> (Wren comes near) -> tell 26 frames -> lunge -> rest -> idle
// The open mouth during "tell" is the whole lesson of this creature:
// see the warning, step back, hit it while it rests.

import { kind, set, tell, dirTo, near } from './base.js';
import { fallAndSlide } from '../mover.js';

kind(1, {
  update(f) {
    if (f.state === 'idle') {
      f.vx = 0; f.face = dirTo(f); f.alt = false;
      if (f.t > 30 && near(f, 60, 26)) tell(f);
    } else if (f.state === 'tell') {
      f.alt = true;
      if (f.t >= 26) { set(f, 'lunge'); f.vx = f.face * 2.2; f.vy = -3.2; f.ground = false; }
    } else if (f.state === 'lunge') {
      if (f.ground && f.t > 4) { set(f, 'rest'); f.vx = 0; }
    } else if (f.t >= 44) set(f, 'idle');
    fallAndSlide(f);
  },
});
`;

export const DRIP = String.raw`
// foes/drip.js: hangs from the ceiling and drops when Wren walks under.
//   hang -> tell (wiggle) -> drop -> splat (rest on the floor) -> rise -> hang

import { hero } from '../state.js';
import { kind, set, tell } from './base.js';
import { moveY } from '../mover.js';

kind(2, {
  init(f) { f.y = f.oy = f.oy - (16 - f.h); f.upside = true; set(f, 'hang'); },     // the room file marks the ceiling block
  update(f) {
    const under = abs(hero.x + 5 - f.x - f.w / 2) < 16 && hero.y > f.y && hero.y - f.y < 110;
    if (f.state === 'hang') { if (under) tell(f); }
    else if (f.state === 'tell') { f.alt = true; if (f.t >= 20) { set(f, 'drop'); f.vy = 1; } }
    else if (f.state === 'drop') {
      f.vy = min(f.vy + 0.3, 4.5);
      if (moveY(f, f.vy, false).hit) { set(f, 'splat'); f.upside = false; f.alt = false; sfx('land'); }
    } else if (f.state === 'splat') { if (f.t >= 50) { set(f, 'rise'); f.upside = true; } }
    else { f.y -= 0.7; if (f.y <= f.oy) { f.y = f.oy; set(f, 'hang'); } }
  },
});
`;

export const LAMPFLY = String.raw`
// foes/lampfly.js: hovers, then dives at where Wren WAS.
//   hover -> tell -> dive (in a straight line, 34 frames) -> home -> hover
// It aims once, at the start of the dive, so a moving player is never hit.

import { hero } from '../state.js';
import { kind, set, tell, near } from './base.js';

kind(3, {
  update(f) {
    f.alt = f.t % 8 < 4;                                  // wings
    if (f.state === 'idle') {
      f.x = f.ox + sin(f.t * 0.03) * 20;
      f.y = f.oy + sin(f.t * 0.08) * 5;
      if (f.t > 50 && near(f, 72, 64)) tell(f);
    } else if (f.state === 'tell') {
      if (f.t >= 24) {
        const a = atan2(hero.y + 7 - f.y - 5, hero.x + 5 - f.x - 5);
        f.vx = cos(a) * 2.4; f.vy = sin(a) * 2.4;
        set(f, 'dive');
      }
    } else if (f.state === 'dive') {
      if (solid(f.x + 5 + f.vx, f.y + 5 + f.vy) || f.t >= 34) set(f, 'home');
      else { f.x += f.vx; f.y += f.vy; }
    } else {
      const d = dist(f.x, f.y, f.ox, f.oy);
      if (d < 2) { f.ox = f.x - sin(0) * 20; set(f, 'idle'); }
      else { f.x += (f.ox - f.x) / d * 1.1; f.y += (f.oy - f.y) / d * 1.1; }
    }
  },
});
`;

export const SPITTER = String.raw`
// foes/spitter.js: a rooted plant that lobs a seed in an arc.
//   idle -> tell (it swells) -> spit -> idle
// The seed is thrown, not aimed: design-physics.md has the sums for
// landing a throw on a chosen spot. Here it always throws the same way.

import { kind, set, tell, dirTo, near, shoot } from './base.js';

kind(4, {
  update(f) {
    f.face = dirTo(f);
    if (f.state === 'idle') { f.alt = false; if (f.t > 90 && near(f, 120, 70)) tell(f); }
    else if (f.state === 'tell') {
      f.alt = true;
      if (f.t >= 30) { shoot(f.x + f.w / 2 - 3, f.y, f.face * 1.7, -2.7, 0.12); set(f, 'idle'); }
    }
  },
});
`;

export const PIKE = String.raw`
// foes/pike.js: swims under the surface and leaps at whoever is above.
//   swim -> tell (bubbles) -> leap (a plain throw: up fast, gravity down) -> swim

import { hero } from '../state.js';
import { kind, set, tell, dirTo } from './base.js';

kind(5, {
  init(f) { set(f, 'swim'); f.face = 1; },
  update(f) {
    if (f.state === 'swim') {
      f.y = f.oy; f.x += f.face * 0.6; f.alt = f.t % 16 < 8;
      if (abs(f.x - f.ox) > 28) f.face = f.x > f.ox ? -1 : 1;
      if (f.t > 40 && abs(hero.x + 5 - f.x - 7) < 30 && hero.y < f.y && f.y - hero.y < 90) tell(f);
    } else if (f.state === 'tell') {
      if (f.t % 6 === 0) burst(f.x + 7, f.y, [25], 2, { angle: -PI / 2, spread: 0.6, speed: 1, life: 18 });
      if (f.t >= 22) { set(f, 'leap'); f.face = dirTo(f); f.vy = -4.7; f.vx = f.face * 0.5; sfx('splash'); }
    } else {
      f.vy += 0.2; f.x += f.vx; f.y += f.vy;
      if (f.y >= f.oy && f.vy > 0) { f.y = f.oy; set(f, 'swim'); }
    }
  },
});
`;

export const EMBERHOG = String.raw`
// foes/emberhog.js: walks, sees Wren, paws the ground, charges, hits a wall, sees stars.
//   walk -> tell -> charge -> dizzy -> walk
// The dizzy state is the reward for dodging: fifty safe frames to hit it.

import { hero } from '../state.js';
import { kind, set, tell, dirTo, floorAhead } from './base.js';
import { fallAndSlide } from '../mover.js';

kind(6, {
  update(f) {
    if (f.state === 'idle') {
      f.vx = f.face * 0.5; f.alt = f.t % 20 < 10;
      const ahead = (hero.x - f.x) * f.face;
      if (f.t > 40 && ahead > 0 && ahead < 96 && abs(hero.y + hero.h - f.y - f.h) < 14) tell(f);
    } else if (f.state === 'tell') {
      f.alt = f.t % 8 < 4;
      if (f.t >= 28) { set(f, 'charge'); f.vx = f.face * 2.8; }
    } else if (f.state === 'charge') {
      f.alt = f.t % 6 < 3;
      if (f.t % 5 === 0) burst(f.x + f.w / 2, f.y + f.h, [23, 19], 1, { speed: 0.6, life: 12 });
    } else { f.vx = 0; if (f.t >= 50) { set(f, 'idle'); f.face = dirTo(f); } }
    const bumped = fallAndSlide(f);
    if (f.state === 'charge' && (bumped || !floorAhead(f) || f.t > 70)) { set(f, 'dizzy'); f.vx = 0; if (bumped) { shake(2, 6); sfx('land'); } }
    else if (f.state === 'idle' && f.ground && (bumped || !floorAhead(f))) f.face = -f.face;
  },
});
`;

export const CINDER = String.raw`
// foes/cinder.js: a coal that hops. It squashes (the tell) for ten frames before each hop.
//   sit -> hop -> sit

import { kind, set } from './base.js';
import { fallAndSlide } from '../mover.js';

kind(7, {
  update(f) {
    if (f.state === 'idle') {
      f.vx = 0; f.alt = f.t > 26;                          // leaning: about to go
      if (f.t >= 36 && f.ground) { set(f, 'hop'); f.vy = -3.7; f.vx = f.face * 1.0; f.ground = false; }
    }
    const bumped = fallAndSlide(f, 0.22);
    if (f.state === 'hop') {
      if (bumped) { f.face = -f.face; f.vx = f.face * 1.0; }
      if (f.ground && f.t > 4) set(f, 'idle');
    }
  },
});
`;

export const WISP = String.raw`
// foes/wisp.js: drifts through walls toward Wren, and fades in and out.
//   solid (can hurt, can be hit) -> tell (flicker) -> faded (neither) -> solid
// It only wakes when she is near, so a room of them is not a mob.

import { hero } from '../state.js';
import { kind, set, near } from './base.js';

kind(8, {
  update(f) {
    f.alt = f.t % 24 < 12;
    if (!near(f, 130, 100)) return;
    const d = max(1, dist(f.x, f.y, hero.x, hero.y));
    f.x += (hero.x - f.x) / d * 0.45; f.y += (hero.y - f.y) / d * 0.45;
    if (f.state === 'idle') { f.shield = false; if (f.t >= 150) set(f, 'tell'); }
    else if (f.state === 'tell') { if (f.t >= 18) { set(f, 'faded'); f.shield = true; } }
    else if (f.t >= 80) { set(f, 'idle'); f.shield = false; }
  },
});
`;
