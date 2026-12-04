// =====================================================================
//  hollowlight-code-world.js: the game code of "Hollowlight", part 7
// ---------------------------------------------------------------------
//  The tower itself: floor.js (which rooms, joined how), rooms.js
//  (building and running one room) and mood.js (the colours). Each
//  constant is one file of the finished project, as text (no backticks
//  or dollar-braces inside).
// =====================================================================

export const FLOOR = String.raw`
// floor.js: makes a floor.
//
// A floor is a handful of rooms on a 7 x 5 grid of squares, joined by
// doors. It is made in three steps:
//
//   1. GROW. Put the start room in the middle. Then, over and over,
//      pick any room already placed, pick a side, and if that square is
//      empty put a fighting room there with a door between the two.
//      Because every new room hangs off an old one, you can always walk
//      from the start to anywhere: the floor is connected by construction.
//   2. MEASURE. Count, for every room, how many doors it is from the start.
//   3. HANG THE SPECIAL ROOMS. The boss, the treasure and the shop (or
//      shrine) each go on an empty square that touches exactly ONE room,
//      so each is a dead end with a single door. The boss hangs off the
//      room furthest from the start.
//
// Everything random comes from one generator seeded from the run's seed
// and the floor number, so the same seed always builds the same tower.

import FLOORS from './data/floors.json';
import ROOMS from './data/rooms.json';
import { world, run } from './state.js';
import { makeRng, mix } from './rng.js';

const GW = 7, GH = 5;
// the four ways out of a room: which door, which way on the grid, and the door on the other side
const SIDES = [
  { k: 'n', x: 0, y: -1, back: 's' },
  { k: 'e', x: 1, y: 0, back: 'w' },
  { k: 's', x: 0, y: 1, back: 'n' },
  { k: 'w', x: -1, y: 0, back: 'e' },
];

export function makeFloor(n) {
  const def = FLOORS[n];
  // Very rarely step 3 finds no free square. Then we simply try again with the next seed.
  for (let attempt = 0; attempt < 50; attempt++) {
    const made = tryFloor(def, makeRng(mix(run.seed, n * 100 + attempt + 1)), n);
    if (made) {
      world.rooms = made.rooms;
      world.grid = made.grid;
      return made;
    }
  }
  throw new Error('floor.js could not build floor ' + n);
}

function tryFloor(def, r, n) {
  const rooms = [], grid = {};
  const at = (x, y) => grid[x + ',' + y];
  const add = (x, y, kind) => {
    const room = { x, y, kind, id: rooms.length, doors: {}, seen: false, known: false, visited: false, cleared: kind !== 'fight' && kind !== 'boss', pickups: [], pending: 0 };
    grid[x + ',' + y] = room;
    rooms.push(room);
    return room;
  };
  const link = (a, b, side) => { a.doors[side.k] = b; b.doors[side.back] = a; };
  const touching = (x, y) => SIDES.filter((s) => at(x + s.x, y + s.y)).length;

  // 1. grow
  add(3, 2, 'start');
  for (let guard = 0; rooms.length < def.rooms && guard < 500; guard++) {
    const from = r.pick(rooms), side = r.pick(SIDES);
    const x = from.x + side.x, y = from.y + side.y;
    if (x < 0 || y < 0 || x >= GW || y >= GH || at(x, y)) continue;
    if (touching(x, y) > 2) continue;                    // keeps the floor from clumping into a block
    const room = add(x, y, 'fight');
    link(from, room, side);
    // now and then a second door to another neighbour: a loop, so there is more than one way round
    for (const s of SIDES) {
      const other = at(x + s.x, y + s.y);
      if (other && other !== from && r.chance(0.3)) link(room, other, s);
    }
  }
  if (rooms.length < def.rooms) return null;

  // 2. measure: a "flood fill" outward from the start, one door at a time
  rooms[0].far = 0;
  const queue = [rooms[0]];
  while (queue.length) {
    const room = queue.shift();
    for (const k in room.doors) {
      const next = room.doors[k];
      if (next.far === undefined) { next.far = room.far + 1; queue.push(next); }
    }
  }

  // 3. hang the special rooms on squares that touch exactly one room
  const hang = (kind, furthest) => {
    const spots = [];
    for (const room of rooms) {
      if (room.kind !== 'fight' && room.kind !== 'start') continue;
      for (const s of SIDES) {
        const x = room.x + s.x, y = room.y + s.y;
        if (x < 0 || y < 0 || x >= GW || y >= GH || at(x, y) || touching(x, y) !== 1) continue;
        spots.push({ room, s, x, y });
      }
    }
    if (!spots.length) return false;
    let spot = r.pick(spots);
    if (furthest) for (const sp of spots) if (sp.room.far > spot.room.far) spot = sp;
    const made = add(spot.x, spot.y, kind);
    made.far = spot.room.far + 1;
    link(spot.room, made, spot.s);
    return true;
  };
  if (!hang('boss', true) || !hang('treasure', false) || !hang(def.extra, false)) return null;

  // every room gets its own seed and its shape
  for (const room of rooms) {
    room.seed = mix(run.seed, n * 1000 + room.id * 7 + 13);
    let shape = 0;                                       // open
    if (room.kind === 'fight') shape = r.int(ROOMS.length);
    else if (room.kind === 'start' || room.kind === 'shop') shape = 1;   // four posts
    // the same shape can turn up mirrored, which makes 16 shapes feel like more
    const flipX = r.chance(0.5), flipY = r.chance(0.5);
    room.shape = ROOMS[shape].name;
    room.rows = [];
    for (let cy = 0; cy < 8; cy++) {
      const row = ROOMS[shape].rows[flipY ? 7 - cy : cy];
      room.rows.push(flipX ? row.split('').reverse().join('') : row);
    }
  }
  return { rooms, grid };
}
`;

export const ROOMS_FILE = String.raw`
// rooms.js: builds one room and runs it.
//
// There is ONE map, exactly one screen big (30 x 20 tiles). Walking
// through a door does not scroll anywhere: the same map is repainted
// with mset() as the next room. Layer 0 is the floor; layer 1 holds
// everything that blocks (walls, pillars, pits, shut doors), which is
// why main.js says collidelayers(1).
//
// A room's shape is 8 rows of 13 characters (see data/rooms.json), one
// character for each 16 x 16 square inside the walls.
//
// How a room runs:
//   enterRoom()   repaint the map, put the hero at the door, and on a
//                 first visit fill the room (a wave, an item, a shop...)
//   updateRoom()  no creatures left? clearRoom(). Doors open? Watch for
//                 the hero walking out through one.
//   clearRoom()   open the doors, ring the chime, hand out rewards

import FLOORS from './data/floors.json';
import { world, run, hero, meta, saveMeta, ROOM, T, C } from './state.js';
import { makeRng } from './rng.js';
import { makeFloor } from './floor.js';
import { paintFloor } from './mood.js';
import { enemies, spawn, clearEnemies } from './enemies/base.js';
import { clearShots } from './shots.js';
import { clearDrips } from './trails.js';
import { clearBombs } from './bombs.js';
import { clearEshots } from './eshots.js';
import { pickups, drop } from './pickups.js';
import { emit, offer, ITEM } from './items.js';
import { fx, banner, snd, flash, floatText } from './fx.js';

// where each door's 2 x 2 tiles are, and where the hero stands after coming through the opposite one
const DOORS = {
  n: { tx: 14, ty: 0, px: 120, py: 20 },
  s: { tx: 14, ty: 18, px: 120, py: 138 },
  w: { tx: 0, ty: 9, px: 21, py: 80 },
  e: { tx: 28, ty: 9, px: 219, py: 80 },
};
const BACK = { n: 's', s: 'n', w: 'e', e: 'w' };

export function startFloor(n) {
  run.floor = n;
  world.def = FLOORS[n];
  world.offered = [];
  world.cur = null;
  makeFloor(n);
  paintFloor(n);
  music(world.def.song);
  enterRoom(world.rooms[0], null);
  banner('FLOOR ' + (n + 1), world.def.name, C.CREAM);
  if (n + 1 > meta.best) { meta.best = n + 1; saveMeta(); }
}

// The stairs were stepped on.
export function nextFloor() {
  snd('stairs', 6);
  world.trans = { t: 0, floor: run.floor + 1 };
}

// The quick fade between rooms: 6 frames to black, swap, 6 frames back.
export function updateTransition() {
  const tr = world.trans;
  tr.t++;
  fx.dark = tr.t <= 6 ? tr.t / 6 : max(0, 1 - (tr.t - 6) / 6);
  if (tr.t === 6) {
    if (tr.floor !== undefined) startFloor(tr.floor);
    else enterRoom(tr.room, tr.dir);
  }
  if (tr.t >= 12) { world.trans = null; fx.dark = 0; }
}

// ---- painting the map ----

function buildTiles(room) {
  for (let ty = 0; ty < 20; ty++) for (let tx = 0; tx < 30; tx++) {
    // the floor: four tiles make one flagstone, chosen by whether tx and ty are odd or even
    let tile = T.FLOOR + (tx & 1) + (ty & 1) * 2;
    if ((tx & 1) && (ty & 1) && (tx * 7 + ty * 13 + room.id * 5) % 11 === 0) tile = T.CRACK;
    mset(tx, ty, tile, 0);
    // the walls: two tiles thick all round, with a row of bricks facing you along the top
    const edge = tx < 2 || tx > 27 || ty < 2 || ty > 17;
    mset(tx, ty, edge ? (ty === 1 && tx > 1 && tx < 28 ? T.FACE : T.WALL) : 0, 1);
  }
  for (let cy = 0; cy < 8; cy++) for (let cx = 0; cx < 13; cx++) {
    const ch = room.rows[cy][cx], tx = 2 + cx * 2, ty = 2 + cy * 2;
    if (ch === '#') {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) mset(tx + i, ty + j, T.PILLAR + i + j * 32, 1);
    } else if (ch === 'o') {
      // a pit shows its rim only where the square above is not also a pit
      const rim = cy === 0 || room.rows[cy - 1][cx] !== 'o';
      for (let i = 0; i < 2; i++) { mset(tx + i, ty, rim ? T.PIT_RIM : T.PIT, 1); mset(tx + i, ty + 1, T.PIT, 1); }
    }
  }
}

// Shut or open every door of the room. The door to the boss looks different.
function setDoors(room, shut) {
  for (const k in room.doors) {
    const d = DOORS[k], boss = room.doors[k].kind === 'boss';
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      mset(d.tx + i, d.ty + j, boss ? T.BOSS_WAY : T.WAY, 0);
      mset(d.tx + i, d.ty + j, shut ? (boss ? T.BOSS_DOOR : T.DOOR) : 0, 1);
    }
  }
}

// ---- coming and going ----

// dir is the way the hero walked to get here ('n', 'e', 's', 'w'), or null for a new floor.
export function enterRoom(room, dir) {
  if (world.cur) world.cur.pickups = pickups.slice();    // what was left on the floor stays there
  world.cur = room;
  room.seen = true;
  for (const k in room.doors) room.doors[k].known = true;   // the minimap shows neighbours as outlines
  clearEnemies(); clearShots(); clearDrips(); clearBombs(); clearEshots(false);
  pickups.length = 0;
  for (const p of room.pickups) pickups.push(p);
  buildTiles(room);
  const door = dir ? DOORS[BACK[dir]] : null;
  hero.x = door ? door.px : ROOM.CX;
  hero.y = door ? door.py : ROOM.CY;
  hero.kx = hero.ky = 0;
  if (!room.visited) { room.visited = true; fill(room); }
  world.locked = enemies.length > 0 || room.pending > 0;
  setDoors(room, world.locked);
  if (world.locked) snd('lock', 5);
}

// A first visit: put in whatever belongs here. The room's own seed decides, so it is
// the same whichever door you came in by.
function fill(room) {
  const r = makeRng(room.seed);
  if (room.kind === 'fight') spawnWave(room, r.pick(world.def.waves), r);
  else if (room.kind === 'treasure') {
    for (const id of offer(r, 1, world.offered)) drop('item', ROOM.CX, ROOM.CY + 6, { id });
  } else if (room.kind === 'shop') {
    let x = 72;
    for (const id of offer(r, 2, world.offered)) { drop('item', x, 94, { id, price: 10 + run.floor * 2 }); x += 32; }
    drop('heart', x, 94, { price: 4 });
    drop('bomb', x + 32, 94, { price: 3 });
  } else if (room.kind === 'shrine') {
    // two gifts, take one: it costs a heart of health, and the other fades
    offer(r, 2, world.offered).forEach((id, i) => drop('item', 96 + i * 48, 96, { id, cost: 'heart', group: 1 }));
  } else if (room.kind === 'boss') room.pending = 70;    // the boss arrives after a breath
}

// Put a wave's creatures on free squares away from the hero. A wave is { kind: how many }.
function spawnWave(room, wave, r) {
  const cells = [];
  for (let cy = 0; cy < 8; cy++) for (let cx = 0; cx < 13; cx++) {
    const x = ROOM.L + 8 + cx * 16, y = ROOM.T + 8 + cy * 16;
    if (room.rows[cy][cx] === '.' && dist(x, y, hero.x, hero.y) > 64) cells.push([x, y]);
  }
  r.shuffle(cells);
  let i = 0;
  for (const kind in wave) for (let n = 0; n < wave[kind]; n++) {
    const [x, y] = cells[i++ % cells.length];
    if (kind === 'bob') {
      // a pair shares one "pivot" object (see enemies/bob.js)
      const pv = { x, y, a: r.next() * 6, rad: 12, state: 'idle', t: r.int(60), alive: 2, stamp: -1 };
      spawn('bob', x - 8, y, { pv, phase: 0 });
      spawn('bob', x + 8, y, { pv, phase: PI });
    } else spawn(kind, x, y);
  }
}

function clearRoom(room) {
  room.cleared = true;
  world.locked = false;
  setDoors(room, false);
  run.cleared++;
  // FEEL: the room-clear sting. A chime, a soft flash, a jolt, sparks at every door.
  snd('clear', 6);
  flash(0.25, 31, 31, 24);
  shake(2, 8);
  for (const k in room.doors) burst(DOORS[k].tx * 8 + 8, DOORS[k].ty * 8 + 8, [C.CREAM, C.YELLOW, C.ORANGE], 10, { speed: 1.6, life: 20 });
  floatText('CLEAR!', hero.x, hero.y - 18, C.YELLOW);
  if (run.active && run.charge < ITEM[run.active].active.charge) run.charge++;   // active items recharge by rooms
  emit('clear', { x: hero.x, y: hero.y, gen: 0 });       // items that answer to a cleared room
  const r = makeRng(room.seed + 5);
  if (room.kind === 'boss') {
    music(world.def.song);
    if (run.floor >= FLOORS.length - 1) { run.won = true; run.wonT = 200; return; }
    offer(r, 2, world.offered).forEach((id, i) => drop('item', 88 + i * 64, 100, { id, group: 2 }));
    drop('stairs', ROOM.CX, 56);
  } else if (r.chance(0.3)) {
    drop(r.pick(['heart', 'bomb', 'coin']), ROOM.CX, ROOM.CY);
  }
}

export function updateRoom() {
  const room = world.cur;
  if (room.pending > 0) {
    if (--room.pending === 0) {
      const boss = spawn(world.def.boss, ROOM.CX, ROOM.T + 36, { spawnT: 50 });
      banner(boss.d.name, '', C.RED);
      music('boss');
      snd('roar', 6);
    }
    return;
  }
  if (world.locked && enemies.length === 0) clearRoom(room);
  if (world.locked) return;
  // walking off the screen through an open doorway leads to the room on that side
  let dir = null;
  if (hero.y < 10 && room.doors.n) dir = 'n';
  else if (hero.y > 150 && room.doors.s) dir = 's';
  else if (hero.x < 10 && room.doors.w) dir = 'w';
  else if (hero.x > 230 && room.doors.e) dir = 'e';
  if (dir) world.trans = { t: 0, room: room.doors[dir], dir };
}

// The shopkeeper and the shrine's bell: decoration, drawn sorted with everything else.
export function drawRoomDecor() {
  const kind = world.cur.kind;
  if (kind === 'shop') {
    spr(T.OWL, ROOM.CX - 8, 44 + sin(t() * 2) * 1, { w: 2, h: 2, z: 60 });
    print('TAKE YOUR TIME', ROOM.CX - textw('TAKE YOUR TIME') / 2, 66, C.TAN);
  } else if (kind === 'shrine') {
    spr(T.BELL, ROOM.CX - 8, 44, { w: 2, h: 2, z: 60 });
    print('ONE GIFT, FOR ONE HEART', ROOM.CX - textw('ONE GIFT, FOR ONE HEART') / 2, 66, C.TAN);
  } else if (kind === 'start' && run.floor === 0 && run.cleared === 0) {
    print('{A} FIRE   {B} ROLL   {R} SPARKPOT', 54, 108, C.TAN);
  }
}
`;

export const MOOD = String.raw`
// mood.js: one set of room tiles, four moods.
//
// The walls and floor are drawn with palette 1. The screen remembers
// colour NUMBERS, not colours, so changing what palette 1's slots mean
// repaints every wall and flagstone at once: warm wood for the Bell
// Loft, green copper for the Gearworks, violet for the Vault, deep red
// for the Hollow Hour. No new art, just fifteen calls to setpal().

import FLOORS from './data/floors.json';
import { PAL } from './state.js';

// "#3b2830" -> [7, 5, 6]: two hex digits each of red, green and blue (0-255),
// shifted down to the console's 0-31.
function parts(hex) {
  return [parseInt(hex.slice(1, 3), 16) >> 3, parseInt(hex.slice(3, 5), 16) >> 3, parseInt(hex.slice(5, 7), 16) >> 3];
}

export function paintFloor(n) {
  FLOORS[n].mood.forEach((hex, i) => {
    const [r, g, b] = parts(hex);
    setpal(PAL.ROOM, i + 1, r, g, b);
  });
}
`;
