// =====================================================================
//  skyline-code-b.js: "Skyline Courier" code files, part 2
// ---------------------------------------------------------------------
//  The game's own code, kept as text: the hero and the things in the
//  level. (Part 1 has main.js and the scenes, part 3 the camera, the
//  backdrop and the HUD.) No backticks or dollar-braces inside.
// =====================================================================

const hero = String.raw`
// hero.js: the courier.
//
// The pictures are 16x24 (2x3 tiles) in the ART tab, joined into three
// animations there: "hero idle", "hero run" and "hero jump".
// x, y, w, h is the box that bumps into walls. It is a little smaller
// than the picture (10x20), which feels fairer near edges.

const GRAVITY = 0.25;       // added to the falling speed every frame
const JUMP = -4.5;          // the upward speed of a jump (minus is up): about 5 tiles high
const RUN = 1.7;            // top running speed, pixels per frame
const PUSH = 0.2;           // how quickly the run builds up...
const GRIP = 0.25;          // ...and how quickly it stops
const KIND = 6;             // frames of kindness for jumps (see below)

export const hero = {
  x: 0, y: 0, w: 10, h: 20, vx: 0, vy: 0,
  face: 1,                  // 1 looking right, -1 looking left
  ground: false,
  sinceGround: 99,          // frames since the feet last touched a roof
  sinceJumpPress: 99,       // frames since A was last pressed
  hearts: 3,
  hurt: 0,                  // frames of blinking left: nothing can hurt while this counts down
  stun: 0,                  // frames with no control, right after a knock
  flash: 0,                 // the red screen flash, 1 fading to 0
  safeX: 0, safeY: 0,       // the last spot that was solidly on a roof
  anim: "hero idle", animStart: 0,
};

export function resetHero(x, y) {
  Object.assign(hero, { x, y, vx: 0, vy: 0, face: 1, ground: false, sinceGround: 99, sinceJumpPress: 99,
    hearts: 3, hurt: 0, stun: 0, flash: 0, safeX: x, safeY: y, anim: "hero idle", animStart: frame() });
}

// control is false after the mailbox: the courier just slows down and lands.
export function updateHero(control) {
  // ---- left and right ----
  const want = control && hero.stun === 0 ? (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0) : 0;
  if (want !== 0) {
    hero.vx = clamp(hero.vx + want * PUSH, -RUN, RUN);
    hero.face = want;
  } else if (hero.stun === 0) {
    hero.vx = abs(hero.vx) <= GRIP ? 0 : hero.vx - sgn(hero.vx) * GRIP;
  }

  // ---- jumping ----
  // Two small kindnesses make jumps feel right: pressing A a moment BEFORE
  // landing still jumps, and so does pressing it a moment AFTER running off an edge.
  hero.sinceJumpPress = control && btnp("a") ? 0 : hero.sinceJumpPress + 1;
  hero.sinceGround = hero.ground ? 0 : hero.sinceGround + 1;
  if (hero.sinceJumpPress <= KIND && hero.sinceGround <= KIND && hero.stun === 0) {
    hero.vy = JUMP;
    hero.sinceJumpPress = hero.sinceGround = 99;
    sfx("jump");
    burst(hero.x + 5, hero.y + hero.h, [37, 38], 5, { angle: -PI / 2, spread: 2.4, speed: 1, life: 14 });
  }
  // Letting go of A early cuts the jump short: a tap is a hop, a hold is a leap.
  if (control && btnr("a") && hero.vy < -1.5) hero.vy = -1.5;

  // ---- gravity, then move ----
  hero.vy = min(hero.vy + GRAVITY, 5);
  const wasFalling = hero.vy > 2;
  const hit = move(hero, hero.vx, hero.vy);   // stops at solid tiles and says what it bumped
  if (hit.x) hero.vx = 0;
  if (hit.y) hero.vy = 0;
  if (hit.ground && !hero.ground && wasFalling) {
    burst(hero.x + 5, hero.y + hero.h, [37, 38], 6, { angle: -PI / 2, spread: 3, speed: 1.2, life: 12 });   // landing dust
  }
  hero.ground = hit.ground;
  hero.x = clamp(hero.x, 0, mapw() * 8 - hero.w);

  // Remember a safe place to come back to after a fall: both feet over roof.
  if (hero.ground && hero.hurt === 0 && solid(hero.x, hero.y + hero.h + 1) && solid(hero.x + hero.w - 1, hero.y + hero.h + 1)) {
    hero.safeX = hero.x; hero.safeY = hero.y;
  }

  if (hero.hurt > 0) hero.hurt--;
  if (hero.stun > 0) hero.stun--;
  hero.flash = max(0, hero.flash - 0.08);

  // ---- which animation? ----
  const next = !hero.ground ? "hero jump" : abs(hero.vx) > 0.3 ? "hero run" : "hero idle";
  if (next !== hero.anim) { hero.anim = next; hero.animStart = frame(); }   // start it from its first picture
}

// Lose a heart and get knocked back. push is -1, 0 or 1: which way to be thrown.
export function hurtHero(push) {
  if (hero.hurt > 0) return;
  hero.hearts--;
  hero.hurt = 90;
  hero.flash = 1;
  if (push !== 0) { hero.stun = 14; hero.vx = push * 2; hero.vy = -2.8; }
  sfx("hurt");
  shake(3, 12);
}

// Bounce off something that was stomped.
export function bounceHero() {
  hero.vy = btn("a") ? JUMP : -3;
  hero.sinceGround = 99;
}

export function drawHero() {
  if (hero.hurt > 0 && flr(hero.hurt / 4) % 2 === 0) return;      // blink while hurt
  // The 16x24 picture sits around the 10x20 box: 3 pixels wider each side, 4 taller.
  const opts = { flipX: hero.face < 0, start: hero.animStart };
  if (hero.anim === "hero jump") opts.frame = hero.vy < 0.5 ? 0 : 1;   // picture 0 going up, 1 coming down
  aspr(hero.anim, hero.x - 3, hero.y - 4, opts);
  hitbox(hero.x, hero.y, hero.w, hero.h);     // only shows when "Show hitboxes" is ticked
}
`;

const things = String.raw`
// things.js: parcels, pigeons and the mailbox.
//
// These were placed in the MAPS tab as ordinary tiles on layer 2. When
// the level first starts we look through the map, note where they are,
// and (for parcels and pigeon markers) rub the tile out, because from
// then on the game draws them itself as moving sprites.

import { hero, hurtHero, bounceHero } from './hero.js';

const PARCEL = 128, PIGEON_START = 131, MAILBOX = 136;      // tile numbers from the ART tab

export const things = { parcels: [], pigeons: [], goal: null, total: 0, got: 0 };

let found = null;           // what the map held, kept so the level can be played again

function searchMap() {
  const list = { parcels: [], pigeons: [], goal: null };
  for (let ty = 0; ty < maph(); ty++) {
    for (let tx = 0; tx < mapw(); tx++) {
      const tile = mget(tx, ty, 2);
      if (tile === PARCEL) { list.parcels.push({ x: tx * 8, y: ty * 8 }); mset(tx, ty, 0, 2); }
      // a pigeon's box is 12x10 and stands on the roof under its marker
      if (tile === PIGEON_START) { list.pigeons.push({ x: tx * 8, y: ty * 8 - 2 }); mset(tx, ty, 0, 2); }
      // the mailbox tiles stay on the map; we only need to know where it is
      if (tile === MAILBOX) list.goal = { x: tx * 8, y: ty * 8, w: 16, h: 24 };
    }
  }
  return list;
}

export function resetThings() {
  if (!found) found = searchMap();
  things.parcels = found.parcels.map((p) => ({ x: p.x, y: p.y, got: false }));
  things.pigeons = found.pigeons.map((p) => ({ x: p.x, y: p.y, w: 12, h: 10, dir: -1, away: 0 }));
  things.goal = found.goal;
  things.total = things.parcels.length;
  things.got = 0;
}

export function updateThings() {
  for (const p of things.parcels) {
    if (p.got || !overlap(hero, p)) continue;     // parcels are 8x8, the size overlap() assumes
    p.got = true;
    things.got++;
    sfx("collect");
    burst(p.x + 4, p.y + 4, [2, 6, 5], 10, { speed: 1.4, life: 20 });
  }

  for (const p of things.pigeons) {
    if (p.away > 0) { p.away++; p.x += p.dir * 1.6; p.y -= 1.8; continue; }    // flying off

    // Walk to and fro: turn at a wall, and at the edge of the roof.
    const ahead = p.dir > 0 ? p.x + p.w + 1 : p.x - 2;
    if (solid(ahead, p.y + 4) || !solid(ahead, p.y + p.h + 2)) p.dir = -p.dir;
    else p.x += p.dir * 0.4;

    if (hero.hurt > 0 || !overlap(hero, p)) continue;
    const feet = hero.y + hero.h;
    if (hero.vy > 0.5 && feet < p.y + 7) {
      // landed on it from above: the pigeon flaps away and the courier bounces
      p.away = 1;
      p.dir = hero.face;
      bounceHero();
      sfx("stomp");
      burst(p.x + 6, p.y + 4, [54, 53, 55], 12, { speed: 1.6, life: 24, gravity: 0.04 });   // feathers
    } else {
      hurtHero(hero.x < p.x ? -1 : 1);
    }
  }
}

export function drawThings() {
  for (const p of things.parcels) {
    if (!p.got) spr(PARCEL, p.x, p.y + sin(t() * 4 + p.x * 0.1) * 1.5);       // a gentle bob
  }
  for (const p of things.pigeons) {
    if (p.away > 90) continue;                                                // long gone
    // The drawing faces left, so flip it when walking right. Flying flaps faster.
    aspr("pigeon", p.x - 2, p.y - 6, { flipX: p.dir > 0, speed: p.away ? 3 : 9 });
  }
}
`;

export const FILES_B = { 'hero.js': hero, 'things.js': things };
