// =====================================================================
//  deepwell-code-bosses.js: the game code of "Deepwell", part 6
// ---------------------------------------------------------------------
//  The three bosses. Each one is an exam on the charm found just before
//  it: Mossback on the wall grip, Old Pincer on the dash, the Stopper on
//  the stomp and the second jump. No backticks or dollar-braces inside.
// =====================================================================

export const COMMON = String.raw`
// bosses/common.js: what the three bosses share.
//
// A boss is a creature with more states, one life bar and a locked
// room. The lock is the interesting part: the fight starts only when
// Wren is properly inside (so she is never hit in the doorway), the
// "g" blocks of the room become gates, and winning sets a flag in the
// save record that opens the "G" gates for good.

import { game, hero, T, C, PAL } from '../state.js';
import { give } from '../record.js';
import { damage } from '../hero/core.js';
import { paintAll } from '../blocks.js';
import { banner, hitStop } from '../fx.js';
import { areaSong } from '../backdrop.js';

const BOSSES = {};
export function boss(name, def) { BOSSES[name] = def; }
export const waves = [];           // shock waves running along the floor

export function spawnBoss(name, x, y) {
  const def = BOSSES[name];
  const b = { name, def, x, y: y + 16 - def.h, w: def.w, h: def.h, vx: 0, vy: 0, hp: def.hp, max: def.hp, state: 'wait', t: 0, face: -1, flash: 0, alt: false, dying: 0, ground: false, safe: false };
  b.floor = b.y + b.h;             // the arena's floor, remembered for later
  waves.length = 0;
  game.boss = b;
}

export function set(b, state) { b.state = state; b.t = 0; }

export function wave(x, y, dir) {
  waves.push({ x, y: y - 10, w: 8, h: 10, vx: dir * 2.4, life: 120 });
}

// Returns true if the hit counted. Each boss may refuse some kinds of hit.
export function hitBoss(dmg, how) {
  const b = game.boss;
  if (!b || b.dying || b.state === 'wait') return false;
  if (b.def.takes && !b.def.takes(b, how)) { sfx('ting'); burst(hero.x + 5 + hero.face * 12, hero.y + 4, [C.WHITE, C.GREY], 5, { speed: 1.5, life: 10 }); return false; }
  b.hp -= dmg;
  b.flash = 8;
  sfx('hit');
  burst(b.x + b.w / 2, b.y + b.h / 2, [C.WHITE, C.YELLOW], 8, { speed: 2, life: 16 });
  if (b.hp <= 0) { b.dying = 1; sfx('roar'); hitStop(20); }
  return true;
}

export function updateBoss() {
  const b = game.boss;
  if (!b) return;
  if (b.state === 'wait') {
    // the fight begins once Wren has walked right in
    if (hero.x > 30 && hero.x < game.room.pw - 40 && hero.ground) {
      game.locked = true;
      paintAll('g', T.GATE);
      music('boss');
      sfx('roar');
      banner(b.def.title, '', 150);
      set(b, 'idle');
    }
    return;
  }
  b.t++;
  if (b.flash > 0) b.flash--;
  if (b.dying) {
    // a long, loud goodbye, then the room opens
    b.dying++;
    if (b.dying % 6 === 0) { burst(b.x + rnd(b.w), b.y + rnd(b.h), [C.WHITE, C.YELLOW, C.ORANGE], 10, { speed: 2.4, life: 26 }); sfx('boom'); shake(2, 6); }
    if (b.dying > 90) {
      give(game.room.gives.B.flag);
      game.boss = null; game.locked = false; waves.length = 0;
      paintAll('g', 0); paintAll('G', 0);
      sfx('door');
      music(areaSong(game.room.area));
      banner(b.def.title + ' is beaten', 'The way is open', 200);
    }
    return;
  }
  b.def.update(b);
  if (!b.safe && overlap(hero, b)) damage(1, b.x + b.w / 2);
  for (const w of waves) {
    w.x += w.vx; w.life--;
    if (solid(w.x + 4, w.y + 4)) w.life = 0;
    if (overlap(hero, w)) damage(1, w.x);
    if (w.life % 3 === 0) burst(w.x + 4, w.y + 8, [C.PALE, C.STONE], 1, { angle: -PI / 2, spread: 1, speed: 1, life: 10 });
  }
  for (let i = waves.length - 1; i >= 0; i--) if (waves[i].life <= 0) waves.splice(i, 1);
}

export function drawBoss() {
  const b = game.boss;
  if (!b) return;
  if (b.dying && b.dying % 4 < 2) return;
  let x = flr(b.x) + b.w / 2 - 16, y = flr(b.y) + b.h - 32;
  if (b.state === 'tell') x += b.t % 4 < 2 ? -1 : 1;
  spr(T.BOSS + (b.def.frame + (b.alt ? 1 : 0)) * 4, x, y, { w: 4, h: 4, flipX: b.face > 0, pal: b.flash > 0 ? PAL.FLASH : b.def.pal });
  for (const w of waves) { rectfill(w.x, w.y + 2, 8, 8, C.PALE); rectfill(w.x + 2, w.y, 4, 10, C.WHITE); }
  hitbox(b.x, b.y, b.w, b.h, 4);
}

export function drawBossBar() {
  const b = game.boss;
  if (!b || b.state === 'wait') return;
  panel(50, 146, 140, 10, C.DARK, C.CREAM);
  rectfill(53, 149, max(0, flr(134 * b.hp / b.max)), 4, b.flash > 0 ? C.WHITE : C.RED);
}
`;

export const MOSSBACK = String.raw`
// bosses/mossback.js: a toad the size of a doorway. The exam on WALL GRIP.
//   idle -> tell (crouch) -> leap (aimed at where Wren stands) -> land -> idle
// Every landing sends three shock waves each way along the floor. One
// jump clears one wave and lands in the next; hanging on a wall clears
// all three. Nobody is told this. The room has two tall walls and
// nothing else, which is the hint.

import { hero } from '../state.js';
import { boss, set, wave } from './common.js';
import { fallAndSlide } from '../mover.js';

boss('mossback', {
  title: 'Mossback', hp: 14, w: 28, h: 22, frame: 0, pal: 3,
  update(b) {
    const angry = b.hp <= b.max / 2;
    if (b.state === 'idle') {
      b.alt = false; b.vx = 0;
      b.face = hero.x < b.x ? -1 : 1;
      if (b.t >= (angry ? 34 : 56)) { set(b, 'tell'); sfx('tell'); }
    } else if (b.state === 'tell') {
      b.alt = true;
      if (b.t >= 34) {
        // a throw that lands on Wren: the leap is 43 frames long, so cover the gap in 43 steps
        b.vx = clamp((hero.x + 5 - b.x - b.w / 2) / 43, -2.6, 2.6);
        b.vy = -5.2; b.ground = false;
        set(b, 'leap');
      }
    } else if (b.state === 'leap') {
      b.alt = false;
      if (b.ground && b.t > 4) { set(b, 'land'); b.vx = 0; b.waves = 3; shake(4, 14); sfx('boom'); }
    } else if (b.state === 'land') {
      if (b.t % 16 === 1 && b.waves > 0) { b.waves--; wave(b.x - 8, b.floor, -1); wave(b.x + b.w, b.floor, 1); }
      if (b.t >= 50) set(b, 'idle');
    }
    fallAndSlide(b, 0.24);
  },
});
`;

export const PINCER = String.raw`
// bosses/pincer.js: a crab in a corridor too low to jump over. The exam on DASH.
//   idle -> tell (claws up) -> charge (wall to wall) -> stunned -> idle
// The dash makes Wren untouchable for ten frames, which is exactly long
// enough to pass through a crab. After it hits the wall it sees stars:
// that is when to use the ladle.

import { hero } from '../state.js';
import { boss, set } from './common.js';
import { moveX } from '../mover.js';

boss('pincer', {
  title: 'Old Pincer', hp: 20, w: 30, h: 26, frame: 2, pal: 5,
  update(b) {
    const angry = b.hp <= b.max / 2;
    b.safe = false;
    if (b.state === 'idle') {
      b.alt = false;
      b.face = hero.x < b.x ? -1 : 1;
      if (b.t >= (angry ? 30 : 50)) { set(b, 'tell'); sfx('tell'); b.runs = angry ? 2 : 1; }
    } else if (b.state === 'tell') {
      b.alt = true;
      if (b.t >= 40) set(b, 'charge');
    } else if (b.state === 'charge') {
      b.alt = b.t % 8 < 4;
      if (moveX(b, b.face * (angry ? 3.8 : 3.3))) {
        shake(4, 12); sfx('boom');
        if (--b.runs > 0) { b.face = -b.face; set(b, 'turn'); }
        else set(b, 'stunned');
      }
    } else if (b.state === 'turn') {
      if (b.t >= 26) set(b, 'charge');
    } else {
      b.alt = false; b.safe = true;                 // stunned: touching it is safe, hitting it is easy
      if (b.t % 10 === 0) burst(b.x + b.w / 2, b.y, [6, 2], 2, { angle: -PI / 2, spread: 2, speed: 1, life: 20 });
      if (b.t >= 80) set(b, 'idle');
    }
  },
});
`;

export const STOPPER = String.raw`
// bosses/stopper.js: the stone that plugs the spring. The exam on STOMP and the SECOND JUMP.
//   hover (follow) -> tell -> slam -> rest on the floor -> rise -> hover
// The ladle only rings off it. The crystal on top is the soft part, and
// the only way to hit a thing on top is to come down on it. While it
// hovers the top is higher than one jump can reach.

import { hero } from '../state.js';
import { boss, set, wave } from './common.js';
import { shoot } from '../foes/base.js';

const HOVER = 50;       // how far above the floor it floats

boss('stopper', {
  title: 'The Stopper', hp: 24, w: 28, h: 28, frame: 4, pal: 4,
  takes(b, how) { return how === 'pound'; },
  update(b) {
    const angry = b.hp <= b.max / 2, high = b.floor - HOVER - b.h;
    if (b.state === 'idle') {
      // drift over Wren's head, bobbing
      b.alt = false;
      b.x += clamp(hero.x + 5 - b.x - b.w / 2, -0.9, 0.9);
      b.y = lerp(b.y, high + sin(b.t * 0.08) * 3, 0.1);
      if (angry && b.t % 40 === 20) { const a = atan2(hero.y - b.y - 14, hero.x - b.x - 14); shoot(b.x + 11, b.y + 20, cos(a) * 1.6, sin(a) * 1.6, 0); }
      if (b.t >= (angry ? 90 : 120)) { set(b, 'tell'); sfx('tell'); }
    } else if (b.state === 'tell') {
      if (b.t >= 36) { set(b, 'slam'); b.vy = 1; }
    } else if (b.state === 'slam') {
      b.vy = min(b.vy + 0.5, 6);
      b.y += b.vy;
      if (b.y + b.h >= b.floor) {
        b.y = b.floor - b.h;
        shake(5, 16); sfx('boom');
        wave(b.x - 8, b.floor, -1); wave(b.x + b.w, b.floor, 1);
        set(b, 'rest');
      }
    } else if (b.state === 'rest') {
      b.alt = true;                                  // eyes shut
      if (b.t >= (angry ? 70 : 100)) set(b, 'rise');
    } else {
      b.alt = false;
      b.y -= 1.2;
      if (b.y <= high) set(b, 'idle');
    }
  },
});
`;
