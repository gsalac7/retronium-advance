// =====================================================================
//  hollowlight-code-hero.js: the game code of "Hollowlight", part 4
// ---------------------------------------------------------------------
//  The lamplighter and the things they pick up: player.js and
//  pickups.js. Each constant is one file of the finished project, as
//  text (no backticks or dollar-braces inside).
// =====================================================================

export const PLAYER = String.raw`
// player.js: the lamplighter. Walking, rolling, firing, getting hurt.
//
// The hero is the point (hero.x, hero.y): the middle of their body.
// Their hitbox is tiny (5 pixels across) and their sprite is 16, which
// is the oldest kindness in shooting games: shots that LOOK like a near
// miss ARE a miss.

import { hero, run, stats, world, ROOM, T, PAL, C } from './state.js';
import { pad } from './input.js';
import { slide } from './walls.js';
import { fireVolley, nova } from './shots.js';
import { placeBomb } from './bombs.js';
import { emit, useActive } from './items.js';
import { enemies, nearest } from './enemies/base.js';
import { syn } from './synergies.js';
import { hitstop, flash, snd, ring, floatText } from './fx.js';

export function resetHero() {
  Object.assign(hero, {
    x: ROOM.CX, y: ROOM.CY, fx: 0, fy: 1,     // fx, fy: the way they last walked
    kx: 0, ky: 0,                             // being shoved
    roll: 0, rx: 0, ry: 0, rollCd: 0,         // frames of roll left, its direction, frames until the next
    inv: 0,                                   // frames of "cannot be hurt" left
    fireCd: 0, aim: 0, target: null, step: 0, moving: false, kick: 0,
  });
}

export function updateHero() {
  const h = hero;
  if (h.inv > 0) h.inv--;
  if (h.rollCd > 0) h.rollCd--;
  if (h.fireCd > 0) h.fireCd--;
  if (h.kick > 0) h.kick--;
  if (run.rush > 0) run.rush--;
  if (run.slowT > 0) run.slowT--;

  if (h.kx || h.ky) {                         // knocked back by a hit
    slide(h, h.kx, h.ky, 3, false);
    h.kx *= 0.7; h.ky *= 0.7;
    if (abs(h.kx) + abs(h.ky) < 0.1) h.kx = h.ky = 0;
  }

  if (h.roll > 0) {
    // THE DODGE ROLL: 14 frames, fast, in one direction, and nothing can hurt you
    h.roll--;
    slide(h, h.rx * 2.9, h.ry * 2.9, 3, false);
    if (h.roll % 3 === 0) burst(h.x, h.y + 4, [C.CREAM, C.GREY], 2, { speed: 0.5, life: 12 });
  } else {
    let mx = pad.x, my = pad.y;
    if (mx && my) { mx *= 0.7071; my *= 0.7071; }      // diagonals are not faster
    h.moving = !!(mx || my);
    if (h.moving) {
      const sp = stats.move * (run.rush > 0 ? 1.15 : 1);
      slide(h, mx * sp, my * sp, 3, false);
      const len = sqrt(mx * mx + my * my);
      h.fx = mx / len; h.fy = my / len;
      h.step += 0.16;
    }
    if (pad.dodge > 0 && h.rollCd <= 0) {
      pad.dodge = 0;
      h.roll = 14;
      h.rx = h.fx; h.ry = h.fy;
      h.rollCd = stats.dodgeCd;
      h.inv = max(h.inv, 17);                 // a few frames longer than the roll itself: generous
      snd('roll', 6);
      burst(h.x, h.y + 4, [C.CREAM, C.GREY], 6, { speed: 1, life: 14 });
      emit('dodge', { x: h.x, y: h.y, gen: 0 });       // items that answer to a roll
    }
  }

  // AIMING. With the mouse: at the pointer. Without: at the nearest creature, and if
  // the room is empty, the way the hero is facing.
  h.target = null;
  if (pad.mouse) {
    h.aim = atan2(pad.my - h.y, pad.mx - h.x);
  } else {
    h.target = nearest(h.x, h.y, 999);
    h.aim = h.target ? atan2(h.target.y - h.target.lift - h.y, h.target.x - h.x) : atan2(h.fy, h.fx);
  }
  if (pad.fire && h.fireCd <= 0 && h.roll <= 0) {
    fireVolley(h.x + cos(h.aim) * 5, h.y - 1 + sin(h.aim) * 5, h.aim);
    h.fireCd = stats.rate * (run.rush > 0 ? 0.6 : 1);
    h.kick = 3;                               // the sprite leans back for 3 frames: recoil
  }
  if (pad.bomb) {
    if (run.bombs > 0) { run.bombs--; placeBomb(h.x, h.y + 2); }
    else snd('nope', 6);
  }
  if (pad.use) useActive();
}

// Something wants to hurt the hero. Gives back true if it did.
// (fromX, fromY) is where the blow came from, for the knock-back.
export function hurtHero(n, fromX, fromY) {
  const h = hero;
  if (h.inv > 0 || run.dead || run.won || world.trans) return false;
  if (run.shield > 0) {
    // the Glass Bell's shield soaks this one
    run.shield = 0;
    h.inv = 45;
    snd('shield', 6);
    ring(h.x, h.y, 6, 28, 12, C.SKY);
    if (syn.choir) {                          // synergy: Bell Choir
      nova(h.x, h.y, 12, 1, 1);
      for (const e of enemies) if (!e.gone) e.stun = max(e.stun, e.boss ? 25 : 90);
      floatText('RING!', h.x, h.y - 16, C.SKY);
    }
    return true;
  }
  run.hp -= n;
  run.hurts++;
  h.inv = stats.iframes;                      // a second of safety, so one mistake is one heart
  const a = atan2(h.y - fromY, h.x - fromX);
  h.kx = cos(a) * 3; h.ky = sin(a) * 3;
  hitstop(8);
  shake(5, 14);
  flash(0.45, 31, 6, 6);
  snd('hurt', 5);
  snd('ouch', 6);
  burst(h.x, h.y, [C.CREAM, C.RED, C.RED], 10, { speed: 2, life: 16 });
  emit('hurt', { x: h.x, y: h.y, gen: 0 });
  if (run.hp <= 0) {
    run.hp = 0;
    run.dead = true;
    run.deadT = 80;
    hitstop(24);
    music();
    snd('die', 4);
    burst(h.x, h.y, [C.CREAM, C.YELLOW, C.ORANGE, C.RED], 40, { speed: 3, life: 40, size: 2 });
  }
  return true;
}

export function drawHero() {
  const h = hero;
  if (run.dead) return;
  rectfill(h.x - 4, h.y + 6, 8, 2, C.SHADOW);
  if (h.roll > 0) {
    spr(T.ROLL, h.x - 8, h.y - 9, { w: 2, h: 2, rot: (14 - h.roll) * 0.9 * (h.rx < 0 ? -1 : 1), z: h.y + 6 });
    return;
  }
  if (h.inv > 0 && frame() % 4 < 2) return;   // blinking: "you are safe for now"
  // which way to look: where the sparks are going while firing, otherwise where the feet are going
  const dx = pad.fire ? cos(h.aim) : h.fx, dy = pad.fire ? sin(h.aim) : h.fy;
  const frameNo = h.moving ? flr(h.step) % 2 : 0;
  let tile = T.HERO, flip = false;
  if (abs(dx) > abs(dy)) { tile = T.HERO + 8; flip = dx < 0; }
  else if (dy < 0) tile = T.HERO + 4;
  const back = h.kick > 0 ? 1 : 0;
  spr(tile + frameNo * 2, h.x - 8 - cos(h.aim) * back, h.y - 10 - sin(h.aim) * back - (h.moving ? frameNo : 0), {
    w: 2, h: 2, flipX: flip, z: h.y + 6, pal: run.rush > 0 && frame() % 6 < 2 ? PAL.TELL : PAL.HERO,
  });
}

// Drawn over the creatures: the shield bubble, and little corners round whatever the
// sparks will fly at (so auto-aim never feels like guesswork).
export function drawHeroTop() {
  const h = hero;
  if (run.dead) return;
  if (run.shield > 0) circ(h.x, h.y - 1, 10 + sin(t() * 6), C.SKY);
  const e = h.target;
  if (e && !e.dead && pad.fire) {
    const r = e.r + 3, y = e.y - e.lift;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      pset(e.x + sx * r, y + sy * r, C.CREAM);
      pset(e.x + sx * (r - 1), y + sy * r, C.CREAM);
      pset(e.x + sx * r, y + sy * (r - 1), C.CREAM);
    }
  }
}
`;

export const PICKUPS = String.raw`
// pickups.js: things on the floor. Coins, hearts, sparkpots, items on
// pedestals, and the stairs down.
//
// Small pickups POP out of a creature, slow down, and then FLY to the
// hero when they come close (or from anywhere, once the room is clear).
// Walking over every coin by hand is a chore; watching them rush to you
// is a reward. Same coins, different feeling.

import { hero, run, stats, world, ROOM, T, PAL, C } from './state.js';
import { rng } from './rng.js';
import { give, ITEM } from './items.js';
import { nextFloor } from './rooms.js';
import { snd, ring, floatText, hitstop } from './fx.js';
import { hud } from './hud.js';

export const pickups = [];

// kind: 'coin', 'heart', 'bomb', 'item' or 'stairs'. o adds fields:
//   item:   { id, price, cost: 'heart' (the shrine's price), group: n (take one, the others vanish) }
//   others: { price } when sold by the shop, { still: true } to stay put
export function drop(kind, x, y, o) {
  if (pickups.length >= 70) return null;
  const a = rnd(PI * 2), v = 1 + rnd(1.6);
  const p = { kind, x, y, vx: cos(a) * v, vy: sin(a) * v, t: 0, pull: 0, price: 0, away: true };
  if (kind === 'item' || kind === 'stairs' || (o && (o.price || o.still))) p.vx = p.vy = 0;
  Object.assign(p, o);
  pickups.push(p);
  return p;
}

// What a creature leaves behind.
export function dropLoot(e) {
  if (e.parent || e.small) return;                   // hatched or split creatures drop nothing
  if (e.boss) {
    for (let i = 0; i < 12; i++) drop('coin', e.x, e.y);
    drop('heart', e.x, e.y);
    return;
  }
  const n = rng.roll.int(e.d.coins + 1);
  for (let i = 0; i < n; i++) drop('coin', e.x, e.y);
  if (rng.roll.chance(0.04)) drop('heart', e.x, e.y);
  else if (rng.roll.chance(0.03)) drop('bomb', e.x, e.y);
}

function collect(p) {
  if (p.kind === 'coin') { run.coins++; snd('coin', 4); }
  else if (p.kind === 'heart') {
    if (run.hp >= run.maxHp) return false;           // full: leave it for later
    run.hp++;
    snd('heart', 4);
    floatText('+1', hero.x, hero.y - 14, C.RED);
  } else if (p.kind === 'bomb') { run.bombs++; snd('coin', 4); }
  burst(p.x, p.y, [C.CREAM, C.YELLOW], 4, { speed: 1, life: 10 });
  return true;
}

// Can the hero afford this? Takes the payment if so.
function pay(p) {
  if (p.cost === 'heart') {
    // the shrine asks for a heart of health. Down to your last one, it takes pity.
    if (run.hp > 1) { run.hp--; snd('ouch', 6); flash2(); }
    return true;
  }
  if (run.coins < p.price) return false;
  run.coins -= p.price;
  if (p.price) snd('buy', 6);
  return true;
}

function flash2() {
  floatText('-1', hero.x, hero.y - 14, C.RED);
}

export function updatePickups() {
  hud.hint = null;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t++;
    const d = dist(p.x, p.y, hero.x, hero.y);

    if (p.kind === 'stairs') {
      if (d < 9 && p.t > 30) { nextFloor(); return; }
      continue;
    }
    if (p.kind === 'item' || p.price) {
      // things that stand still and are taken by walking into them
      if (d < 30) hud.hint = p;
      if (d > 14) p.away = true;                     // "away" stops a refused sale buzzing every frame
      if (d < 11 && p.away && p.t > 20) {
        p.away = false;
        if (p.kind === 'heart' && run.hp >= run.maxHp) { snd('nope', 6); continue; }
        if (!pay(p)) { snd('nope', 6); floatText('NEED ' + p.price, p.x, p.y - 20, C.RED); continue; }
        pickups.splice(i, 1);
        if (p.kind === 'item') {
          give(p.id);
          // one of a group taken: the rest fade away
          if (p.group) for (let j = pickups.length - 1; j >= 0; j--) {
            if (pickups[j].group === p.group) { ring(pickups[j].x, pickups[j].y - 8, 10, 2, 12, C.GREY); pickups.splice(j, 1); }
          }
          return;                                    // the list changed under us: carry on next frame
        }
        p.price = 0;
        collect(p);
      }
      continue;
    }

    // loose coins, hearts and pots: pop, slow, then fly home
    p.x = clamp(p.x + p.vx, ROOM.L + 4, ROOM.R - 4);
    p.y = clamp(p.y + p.vy, ROOM.T + 4, ROOM.B - 4);
    p.vx *= 0.86; p.vy *= 0.86;
    const wanted = p.kind !== 'heart' || run.hp < run.maxHp;
    if (p.t > 18 && wanted && (d < stats.magnet || !world.locked)) {
      p.pull = min(4.5, p.pull + 0.25);              // faster and faster
      p.x += (hero.x - p.x) / (d || 1) * p.pull;
      p.y += (hero.y - p.y) / (d || 1) * p.pull;
    } else p.pull = 0;
    if (d < 7 && p.t > 10 && collect(p)) pickups.splice(i, 1);
  }
}

const SMALL = { coin: T.COIN, heart: T.HEART, bomb: T.POT_ICON };

export function drawPickups() {
  for (const p of pickups) {
    if (p.kind === 'stairs') { spr(T.STAIRS, p.x - 8, p.y - 8, { w: 2, h: 2 }); continue; }
    const bob = sin(t() * 4 + p.x) * 1.5;
    if (p.kind === 'item' || p.price) {
      spr(T.PEDESTAL, p.x - 8, p.y - 8, { w: 2, h: 2 });
      const tile = p.kind === 'item' ? T.ICON + ITEM[p.id].icon : SMALL[p.kind];
      if (frame() % 40 < 3) circ(p.x, p.y - 8 + bob, 7, C.CREAM);       // a glint now and then
      spr(tile, p.x - 4, p.y - 12 + bob);
      // the price tag: coins, or a heart at the shrine
      if (p.cost === 'heart') spr(T.HEART, p.x - 4, p.y + 9);
      else if (p.price) {
        const label = '' + p.price;
        print(label, p.x - textw(label) / 2 + 3, p.y + 10, run.coins >= p.price ? C.YELLOW : C.RED, { shadow: C.INK });
        spr(T.COIN, p.x - textw(label) / 2 - 6, p.y + 8);
      }
      continue;
    }
    rectfill(p.x - 2, p.y + 3, 4, 1, C.SHADOW);
    spr(SMALL[p.kind], p.x - 4, p.y - 4 + (p.pull ? 0 : bob), { pal: p.t < 6 ? PAL.WHITE : PAL.UI });
  }
}
`;
