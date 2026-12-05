// =====================================================================
//  skyfire-code-world.js: the game code of "Emberwing", part 3
// ---------------------------------------------------------------------
//  The things in the sky: creatures, bosses, the stage timeline, the
//  pickups and Emberwing herself.
// =====================================================================

export const ENEMIES = String.raw`
// enemies.js: every creature in the sky.
//
// A creature is a row of data/enemies.json plus a little state from the
// pool: where it is on its path, its health, and up to three emitters.
// There is no code per kind of creature at all. What makes a gull a
// gull is its numbers: its path, its health and its "fire" list.
//
// Bosses live in the same pool (they are creatures with "boss" set);
// boss.js moves them and changes their phase.

import { makePool } from './pool.js';
import { G, ship, T, PAL, LIMIT, TUNE, C } from './state.js';
import { pathAt } from './paths.js';
import { newEmitter, resetEmitter, runEmitter } from './emitters.js';
import { killScore } from './scoring.js';
import { puff, ring, snd, fx } from './fx.js';
import { dropItem } from './items.js';
import defs from './data/enemies.json';

export const enemies = makePool(LIMIT.ENEMIES, () => ({
  def: null, x: 0, y: 0, t: 0, hp: 1, maxHp: 1, r: 6, nose: 4,
  path: null, y0: 0, flip: false, drop: '',
  flash: 0, tell: 0, inv: 0, dead: false,
  boss: false, down: false, phase: 0, fire: null,
  em: [newEmitter(), newEmitter(), newEmitter()],
}));

// Look creatures up by their id, and work out which tiles each one uses.
export const kinds = {};
defs.forEach((d, i) => {
  d.tile = i < 8 ? T.ENEMY + i * 4 : T.ENEMY2 + (i - 8) * 4;
  d.size = 2;                        // in tiles: 16 x 16 pixels
  kinds[d.id] = d;
});

const NONE = [];

export function spawnEnemy(def, path, y0, flip, drop) {
  const e = enemies.spawn();
  if (!e) return null;
  e.def = def;
  e.path = path; e.y0 = y0; e.flip = !!flip; e.drop = drop || '';
  e.x = 260; e.y = y0; e.t = 0;
  e.hp = e.maxHp = def.hp;
  e.r = def.r; e.nose = def.nose || 4;
  e.flash = 0; e.tell = 0; e.inv = 0; e.dead = false;
  e.boss = false; e.down = false; e.phase = 0;
  setFire(e, def.fire || NONE);
  return e;
}

export function setFire(e, list) {
  // each creature in the pool owns three emitters, so three attacks at once is the most
  if (list.length > e.em.length) throw new Error('"' + e.def.id + '" has ' + list.length + ' entries in a fire list; the most is ' + e.em.length);
  e.fire = list;
  for (let k = 0; k < list.length; k++) resetEmitter(e.em[k], list[k]);
}

export function hurtEnemy(e, dmg) {
  if (e.dead || e.down || e.inv > 0) return;
  e.hp -= dmg;
  e.flash = 3;                       // drawn all white for 3 frames: "that landed"
  snd('hit', 4);
  if (e.hp > 0) return;
  if (e.boss) e.down = true;         // boss.js decides: next phase, or the end
  else popEnemy(e, true);
}

// A creature goes pop. Small ones puff; big ones also stop the world for a moment.
export function popEnemy(e, scored) {
  const big = e.maxHp >= 20;
  e.dead = true;                     // taken out of the pool at its next turn in updateEnemies
  puff(e.x, e.y, big ? 22 : 9, 0, big ? 2.6 : 1.8, big ? 30 : 18, 2);
  puff(e.x, e.y, big ? 8 : 3, 2, 1, 26);
  ring(e.x, e.y, 3, big ? 1.6 : 1, big ? 16 : 10, C.WARM + 3);
  snd(big ? 'boom' : 'pop', 3);
  if (big) { fx.stop = 4; shake(3, 10); }
  if (!scored) return;
  killScore(e.def.score, e.x, e.y, big);
  if (e.drop) dropItem(e.drop, e.x, e.y);
  else if (big || G.kills % 6 === 0) dropItem('M', e.x, e.y);     // medals: see items.js
}

// the bomb hurts everything on screen
export function hurtAll(dmg) {
  for (let i = 0; i < enemies.live; i++) {
    const e = enemies.items[i];
    if (e.x < W + 8) hurtEnemy(e, dmg);
  }
}

// Move and fire every creature. Returns true if one of them touched the bird.
export function updateEnemies() {
  let touched = false;
  for (let i = enemies.live - 1; i >= 0; i--) {
    const e = enemies.items[i];
    if (e.dead) { enemies.kill(i); continue; }
    e.t++;
    if (e.flash > 0) e.flash--;
    if (e.tell > 0) e.tell--;
    if (!e.boss) {
      const p = pathAt(e.path, e.t, e.y0, e.flip);
      e.x = p.x;
      e.y = p.y;
      if (p.done) { enemies.kill(i); continue; }      // flew away: no points, no pop
    }
    if (e.inv > 0) e.inv--;
    else if (e.x < W - 6 && e.x > 12) {
      // only creatures properly on screen may fire: never a bullet from nowhere
      for (let k = 0; k < e.fire.length; k++) {
        if (runEmitter(e, e.em[k], e.fire[k]) && e.def.fuse) popEnemy(e, false);    // a mine goes off once
      }
    }
    if (ship.dead === 0) {
      // bodies are kinder than they look: 60% of the creature's shot radius
      const dx = e.x - ship.x, dy = e.y - ship.y, reach = e.r * 0.6 + TUNE.HIT_R;
      if (dx * dx + dy * dy < reach * reach) touched = true;
    }
  }
  return touched;
}

const look = { w: 2, h: 2, pal: 0, scale: 1 };      // one options object, reused for every creature

export function drawEnemies() {
  for (let i = 0; i < enemies.live; i++) {
    const e = enemies.items[i], d = e.def;
    if (e.dead) continue;
    const warn = e.tell > 0;
    look.w = look.h = d.size;
    look.scale = d.scale || 1;
    // white = just hit; blinking orange = about to fire; otherwise its own colours
    look.pal = e.flash > 0 ? PAL.WHITE : warn && (e.tell & 4) ? PAL.TELL : d.pal;
    // big boss pictures have a calm frame and an "about to fire" frame; the rest flap
    const tile = d.size === 4 ? d.tile + (warn ? 4 : 0) : d.tile + ((e.t >> 3) & 1) * 2;
    const bob = e.boss ? sin(e.t * 0.07) * 2 : 0;
    spr(tile, e.x - d.size * 4, e.y - d.size * 4 + bob, look);
    if (warn && e.maxHp >= 20) circ(e.x - e.nose, e.y, 5 + e.tell * 0.4, C.WARM + 4);    // a ring closing in
    for (let k = 0; k < e.fire.length; k++) {
      const f = e.fire[k], em = e.em[k];
      if (f.p !== 'wall' || !em.told || (G.frames & 2)) continue;
      // a wall is coming: pink bars down the right edge show where, and where the gap is
      const top = em.gy - f.gap / 2;
      rectfill(W - 3, 0, 3, top, C.EB + 4);
      rectfill(W - 3, top + f.gap, 3, H - top - f.gap, C.EB + 4);
    }
    hitbox(e.x - e.r, e.y - e.r, e.r * 2, e.r * 2, C.RED);
  }
}
`;

export const BOSS = String.raw`
// boss.js: a boss is a LIST OF PHASES.
//
// Each phase in data/bosses.json has its own health, its own way of
// moving and its own "fire" list. When a phase's health runs out the
// boss sheds its bullets, flashes, and starts the next one; when the
// last phase ends, it goes down. So a boss fight is authored exactly
// like a creature, several times over, and reads as a list:
//
//     "phases": [ { "hp": 380, "move": {...}, "fire": [...] }, ... ]
//
// A mid-boss is the same thing with "mid": true (the stage carries on
// after it) and usually a borrowed picture drawn at twice the size.

import { G, ship, T, C } from './state.js';
import { enemies, kinds, spawnEnemy, setFire } from './enemies.js';
import { cancelBullets } from './bullets.js';
import { addScore, chainUp } from './scoring.js';
import { dropItem } from './items.js';
import { puff, ring, snd, fx } from './fx.js';
import defs from './data/bosses.json';

export const bosses = {};
for (const d of defs) {
  if (d.like) { d.tile = kinds[d.like].tile; d.size = 2; d.scale = 2; }     // a giant version of a creature
  else { d.tile = T.BOSS + d.art * 8; d.size = 4; }                         // its own 32 x 32 picture
  d.hp = d.phases[0].hp;
  bosses[d.id] = d;
}

export function startBoss(id) {
  const def = bosses[id];
  const e = spawnEnemy(def, null, 80, false, '');
  if (!e) return;
  e.boss = true;
  e.x = W + 40;
  e.y = 80;
  e.phase = -1;
  G.boss = e;
  G.hold = true;                     // the stage clock waits until the boss is gone
  nextPhase(e);
  e.inv = 100;                       // time to fly in: it cannot be hurt and does not fire
  if (!def.mid) music('boss');
  snd('roar', 30);
  G.banner = def.name;
  G.bannerT = 150;
}

function nextPhase(e) {
  const ph = e.def.phases[++e.phase];
  e.hp = e.maxHp = ph.hp;
  e.down = false;
  e.inv = 60;
  e.tell = 0;
  setFire(e, ph.fire);
}

// WHERE THE BOSS WANTS TO BE. Each kind of movement is a formula of time;
// the boss then glides 6% of the way there each frame, which also turns
// the jump between two phases into a smooth slide.
let tx = 0, ty = 0;
function target(e, m) {
  const a = e.t * (m.speed || 0.02);
  if (m.kind === 'eight') {          // a figure of eight: x swings twice as often as y
    tx = m.x + sin(a * 2) * m.ax;
    ty = 80 + sin(a) * m.ay;
  } else if (m.kind === 'chase') {   // keep level with the bird
    tx = m.x + sin(a * 2) * 6;
    ty = clamp(ship.y, 30, H - 30);
  } else {                           // "bob": straight up and down
    tx = m.x;
    ty = 80 + sin(a) * m.amp;
  }
}

export function updateBoss() {
  const e = G.boss;
  if (!e) return;
  const def = e.def;
  if (e.down) {
    if (e.phase + 1 < def.phases.length) {
      // next phase: the screen is wiped clean so the new pattern starts fairly
      cancelBullets(true);
      puff(e.x, e.y, 24, 0, 3, 30, 2);
      ring(e.x, e.y, 6, 3, 20, C.CREAM);
      snd('phase', 10);
      fx.stop = 8;
      shake(4, 14);
      addScore(def.score);
      nextPhase(e);
    } else {
      bossDown(e);
      return;
    }
  }
  const m = def.phases[e.phase].move;
  target(e, m);
  const k = m.glide || 0.06;
  e.x += (tx - e.x) * k;
  e.y += (ty - e.y) * k;
}

function bossDown(e) {
  const def = e.def;
  e.dead = true;
  G.boss = null;
  G.hold = false;
  cancelBullets(true);
  addScore(def.score * 5);
  chainUp(40);
  // THE BIG KILL: a long hit-stop, then slow motion while it comes apart
  fx.stop = 14;
  fx.slow = def.mid ? 45 : 110;
  fx.flash = 0.9;
  fx.booms = def.mid ? 30 : 70;
  fx.bx = e.x; fx.by = e.y; fx.br = e.r;
  shake(6, 40);
  snd('boom', 2);
  puff(e.x, e.y, 40, 0, 3.5, 44, 2);
  ring(e.x, e.y, 6, 4, 26, C.CREAM);
  let n = 0;
  for (const code of def.drops || '') { dropItem(code, e.x - 24 + n * 12, e.y + (n % 2 ? 14 : -14)); n++; }
  if (!def.mid) { G.state = 'clear'; G.stateT = 0; music(); }
}
`;

export const LEVEL = String.raw`
// level.js: a stage is a TIMELINE.
//
// data/stage1.json (and 2, 3) is a list of events, each saying "at time
// T, do this". Most are spawns:
//
//   { "t": 10, "spawn": "gnat", "form": "snake5", "path": "wave", "y": 80 }
//
//   t       seconds since the stage began
//   spawn   which creature (an id from data/enemies.json)
//   form    the FORMATION: how many, and how they are spaced
//           (data/formations.json: a list of [frames late, pixels down])
//   path    how each one flies (data/paths.json)
//   y       the height to start at; "flip": true mirrors the path
//   drop    what the last one of the formation carries (P, W, B, M, L)
//
// The others: { "t": 3, "say": "..." } shows a banner and
// { "t": 76, "boss": "squall" } brings on a boss, which stops the
// clock until it is beaten.
//
// loadStage() unrolls every formation into single spawns once, before
// play. During play the stage is a sorted list and a cursor: each frame
// we only look at the next entry, never search the list.

import { G } from './state.js';
import { kinds, spawnEnemy } from './enemies.js';
import { startBoss, bosses } from './boss.js';
import { dropItem } from './items.js';
import paths from './data/paths.json';
import forms from './data/formations.json';
import moods from './data/stages.json';
import stage1 from './data/stage1.json';
import stage2 from './data/stage2.json';
import stage3 from './data/stage3.json';

const STAGES = [stage1, stage2, stage3];
export const STAGE_COUNT = STAGES.length;
export { moods };

const script = [];        // this stage, unrolled: { f, def, path, y, flip, drop } or { f, say } or { f, boss }
let cursor = 0;

// A typing mistake in a data file should say what and where, not crash later in some loop.
function need(table, name, what, ev) {
  if (!table[name]) throw new Error('stage ' + (G.stage + 1) + ', event at t=' + ev.t + ': there is no ' + what + ' called "' + name + '"');
  return table[name];
}

export function loadStage(n) {
  script.length = 0;
  for (const ev of STAGES[n]) {
    const f = round(ev.t * 60);
    if (ev.spawn) {
      const def = need(kinds, ev.spawn, 'creature', ev), path = need(paths, ev.path, 'path', ev);
      const form = need(forms, ev.form || 'single', 'formation', ev);
      form.forEach((m, i) => {
        script.push({ f: f + m[0], def, path, y: (ev.y === undefined ? 80 : ev.y) + m[1], flip: !!ev.flip, drop: i === form.length - 1 ? ev.drop : '' });
      });
    } else if (ev.boss) {
      need(bosses, ev.boss, 'boss', ev);
      script.push({ f, boss: ev.boss });
    } else script.push({ f, say: ev.say || '', item: ev.item || '' });
  }
  script.sort((a, b) => a.f - b.f);
  cursor = 0;
  G.time = 0;
  G.hold = false;
}

export function updateLevel() {
  if (G.hold) return;                  // a boss is on screen: the clock waits
  G.time++;
  while (cursor < script.length && script[cursor].f <= G.time) {
    const s = script[cursor++];
    if (s.def) spawnEnemy(s.def, s.path, s.y, s.flip, s.drop);
    else if (s.boss) startBoss(s.boss);
    else if (s.item) dropItem(s.item, W + 8, 80);
    else { G.banner = s.say; G.bannerT = 150; }
  }
}

// for the budget screen: how far through the stage we are
export function progress() { return script.length ? cursor / script.length : 1; }
`;

export const ITEMS = String.raw`
// items.js: the pickups.
//
//   P  power    the weapon goes up a level (at the top level: points)
//   W  weapon   the icon cycles through the four weapons; you get the
//               one showing when you touch it, at your current level
//   B  bomb     one more bomb (up to 5)
//   M  medal    points. Each medal you catch makes the next worth 100
//               more, up to 1000; let one fall off the screen and the
//               value starts again. A second, simpler chain.
//   L  life     one more life
//
// Pickups drift left, and slide toward the bird when it is near, so
// you do not have to touch them exactly.

import { makePool } from './pool.js';
import { G, ship, T, LIMIT, C, PAL } from './state.js';
import { addScore, mult } from './scoring.js';
import { nudgeRank } from './rank.js';
import { pop, puff, snd } from './fx.js';
import weapons from './data/weapons.json';

const CODES = 'PBMLW';
const PULL = 36, GRAB = 11;      // pixels: start sliding in, and caught
const CYCLE = 80;                // frames a weapon pickup shows each weapon

export const items = makePool(LIMIT.ITEMS, () => ({ x: 0, y: 0, kind: 0, t: 0 }));

export function dropItem(code, x, y) {
  const it = items.spawn();
  if (!it) return;
  it.x = min(x, W - 10);
  it.y = clamp(y, 14, H - 14);
  it.kind = max(0, CODES.indexOf(code));
  it.t = 0;
}

function shownWeapon(it) { return flr(it.t / CYCLE) % weapons.length; }

function collect(it) {
  const code = CODES[it.kind];
  if (code === 'P') {
    if (ship.level < 3) { ship.level++; say('POWER UP'); }
    else { addScore(1000); pop(it.x, it.y, 1000); nudgeRank(0.02); }     // nothing to gain: points, and the game pushes back a little
    snd('power', 6);
  } else if (code === 'W') {
    ship.weapon = shownWeapon(it);
    say(weapons[ship.weapon].name);
    snd('weapon', 6);
  } else if (code === 'B') {
    G.bombs = min(5, G.bombs + 1);
    say('BOMB +1');
    snd('power', 6);
  } else if (code === 'L') {
    G.lives++;
    say('EXTRA LIFE');
    snd('extend', 6);
  } else {
    const pts = G.medal * mult();
    addScore(pts);
    pop(it.x, it.y, pts);
    G.medal = min(1000, G.medal + 100);
    snd('medal', 3);
  }
  puff(it.x, it.y, 6, 0, 1.4, 14);
}

function say(text) { G.banner = text; G.bannerT = 70; }

export function updateItems() {
  for (let i = items.live - 1; i >= 0; i--) {
    const it = items.items[i];
    it.t++;
    it.x -= 0.55;
    it.y += sin(it.t * 0.08) * 0.3;
    if (ship.dead === 0) {
      const dx = ship.x - it.x, dy = ship.y - it.y, d = sqrt(dx * dx + dy * dy);
      if (d < GRAB) { collect(it); items.kill(i); continue; }
      if (d < PULL) { it.x += dx / d * 2.4; it.y += dy / d * 2.4; }      // slide toward the bird
    }
    if (it.x < -8) {
      if (CODES[it.kind] === 'M') G.medal = 100;       // a missed medal breaks the medal chain
      items.kill(i);
    }
  }
}

const look = { pal: PAL.WARM };

export function drawItems() {
  for (let i = 0; i < items.live; i++) {
    const it = items.items[i];
    const tile = CODES[it.kind] === 'W' ? T.WEAPON + shownWeapon(it) : T.ITEM + it.kind;
    if (it.kind !== 2) circ(it.x, it.y, 6 + sin(it.t * 0.2), C.WARM + 4);     // a ring, so it reads as "good" at a glance
    spr(tile, it.x - 4, it.y - 4, look);
  }
}
`;

export const PLAYER = String.raw`
// player.js: Emberwing.
//
// The picture is 16 pixels wide. The part of her that can be hit is a
// circle 3 pixels wide in the middle (TUNE.HIT_R = 1.5). Hold focus and
// you fly at half speed with that circle drawn on top, which is how you
// squeeze through gaps that look impossible.

import { G, ship, T, TUNE, C, PAL } from './state.js';
import { pad } from './input.js';
import { fireWeapon } from './shots.js';
import { cancelBullets, bullets } from './bullets.js';
import { hurtAll } from './enemies.js';
import { dropItem } from './items.js';
import { nudgeRank } from './rank.js';
import { puff, ring, snd, fx } from './fx.js';

const MIN_X = 8, MAX_X = W - 8, MIN_Y = 8, MAX_Y = H - 8;
const BOMB_FRAMES = 60, BOMB_HURT = 4;      // the bomb burns for a second, hurting every 6th frame

export function resetShip() {
  ship.x = -12; ship.y = 80;
  ship.glide = 36;                 // frames of flying in from the left edge by herself
  ship.inv = TUNE.INVULN;
  ship.dead = 0;
  ship.fireT = 0;
  ship.focus = 0;
}

export function updateShip() {
  if (ship.dead > 0) {
    if (G.state === 'play' && --ship.dead === 0) resetShip();
    return;
  }
  if (ship.inv > 0) ship.inv--;
  if (ship.glide > 0) { ship.glide--; ship.x += 1.5; return; }

  const speed = pad.focus ? TUNE.FOCUS : TUNE.SPEED;
  if (pad.mouse) {
    // fly TOWARD the pointer at the same top speed as the D-pad, so the mouse is no faster
    const dx = pad.mx - ship.x, dy = pad.my - ship.y, d = sqrt(dx * dx + dy * dy);
    if (d > speed) { ship.x += dx / d * speed; ship.y += dy / d * speed; }
    else { ship.x = pad.mx; ship.y = pad.my; }
  } else {
    ship.x += pad.x * speed;
    ship.y += pad.y * speed;
  }
  ship.x = clamp(ship.x, MIN_X, MAX_X);
  ship.y = clamp(ship.y, MIN_Y, MAX_Y);
  ship.focus = clamp(ship.focus + (pad.focus ? 0.2 : -0.2), 0, 1);     // the hitbox ring eases in and out

  if (pad.fire && G.state === 'play') fireWeapon();
  if (pad.bomb) useBomb();
  if (G.frames % 3 === 0) puff(ship.x - 9, ship.y, 1, 0, 0.5, 10);     // the ember trail
}

// THE BOMB: a panic button. Everything pink disappears, everything on
// screen is hurt, and the bird cannot be hit for a while afterwards.
function useBomb() {
  if (G.bombs <= 0 || G.bombT > 0 || G.state !== 'play') return;
  G.bombs--;
  G.bombT = BOMB_FRAMES;
  ship.inv = TUNE.INVULN;
  fx.flash = 0.8;
  shake(4, 20);
  snd('bomb', 10);
  nudgeRank(-0.08);
}

export function tickBomb() {
  if (G.bombT <= 0) return;
  G.bombT--;
  if (bullets.live > 0) cancelBullets(true);
  if (G.bombT % 6 === 0) {
    hurtAll(BOMB_HURT);
    ring(ship.x, ship.y, 4, 6, 22, C.WARM + 3 + (G.bombT / 6) % 3);
  }
}

export function hurtShip() {
  // INVULNERABILITY FRAMES: while inv counts down, hits simply do not count.
  if (ship.inv > 0 || ship.dead > 0 || G.state !== 'play') return;
  G.lives--;
  ship.dead = 70;
  fx.stop = 10;
  fx.flash = 0.5;
  shake(6, 24);
  snd('hurt', 10);
  puff(ship.x, ship.y, 30, 0, 3, 36, 2);
  ring(ship.x, ship.y, 4, 3, 20, C.CREAM);
  cancelBullets(false);            // a clean sky to come back to
  nudgeRank(-0.25);                // and a gentler game for a while
  G.chain = 0;
  G.bombs = max(G.bombs, TUNE.BOMBS);
  if (ship.level > 0) { ship.level--; dropItem('P', ship.x + 50, ship.y); }     // one level lost, but you can catch it again
  if (G.lives <= 0) { G.state = 'continue'; G.stateT = 0; music(); }
}

const look = { w: 2, h: 2 };
const FLAP = [0, 2, 4, 2];

export function drawShip() {
  if (ship.dead > 0) return;
  if (ship.inv > 0 && (G.frames & 3) < 2 && G.bombT === 0) return;       // blinking: "you are safe right now"
  spr(T.SHIP + FLAP[(G.frames >> 2) & 3], ship.x - 8, ship.y - 8, look);
  if (ship.focus > 0) {
    circ(ship.x, ship.y, TUNE.GRAZE_R * ship.focus, C.WARM + 8);       // how close counts as a graze
    spr(T.DOT, ship.x - 4, ship.y - 4);                                 // and the part of you that can be hit
  }
  hitbox(ship.x - TUNE.HIT_R, ship.y - TUNE.HIT_R, TUNE.HIT_R * 2, TUNE.HIT_R * 2, C.GREEN);
}
`;
