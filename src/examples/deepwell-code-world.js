// =====================================================================
//  deepwell-code-world.js: the game code of "Deepwell", part 2
// ---------------------------------------------------------------------
//  The world: tiles, mover, world (the grid of rooms), logic (the proof
//  that the game can be finished), rooms, camera and backdrop.
//  No backticks or dollar-braces inside the text.
// =====================================================================

export const TILES = String.raw`
// tiles.js: "what is at this pixel?"
//
// The console's solid() only knows walls. A platformer world has more
// kinds of ground than that, and each kind is one flag on a tile:
// planks you can jump up through, vines, water, spikes, slick stone.
// Every question about the map is asked here, so the rest of the game
// never touches tile numbers.

import { F, T } from './state.js';

export const tileAt = (px, py, layer) => mget(flr(px / 8), flr(py / 8), layer === undefined ? 1 : layer);
export const flagAt = (px, py, bit) => fget(tileAt(px, py, 1), bit);

// Water is painted on layer 2, in front of Wren, so it is asked for there.
export const waterAt = (px, py) => fget(tileAt(px, py, 2), F.WATER);

// Is this pixel on the top row of something you can stand on but also
// jump up through? Planks are, and so is the top of a vine: without that
// you could never step off a vine onto the ledge it leads to.
export function plankAt(px, py) {
  const tx = flr(px / 8), ty = flr(py / 8), t = mget(tx, ty, 1);
  if (fget(t, F.ONEWAY)) return true;
  return fget(t, F.VINE) && ty % 2 === 0 && !fget(mget(tx, ty - 1, 1), F.VINE);
}

// Does a box touch a tile with this flag? Six points, pulled in a little
// so brushing past a spike's corner does not count. The box is not the
// picture: being kind here costs nothing and feels fair.
export function touching(o, bit, inset) {
  const i = inset === undefined ? 2 : inset;
  const x0 = o.x + i, x1 = o.x + o.w - 1 - i, y0 = o.y + i, y1 = o.y + o.h - 1 - i, ym = (y0 + y1) / 2;
  return flagAt(x0, y0, bit) || flagAt(x1, y0, bit) || flagAt(x0, ym, bit) || flagAt(x1, ym, bit) || flagAt(x0, y1, bit) || flagAt(x1, y1, bit);
}

// Is there a wall to grip on this side (-1 left, 1 right)? Slick stone does not count.
export function gripAt(o, side) {
  const x = side < 0 ? o.x - 1 : o.x + o.w;
  const ok = (y) => flagAt(x, y, F.SOLID) && !flagAt(x, y, F.SLICK);
  return ok(o.y + 3) && ok(o.y + o.h - 3);
}

// Paint or clear one 16x16 block (four tiles) of the room map.
export function setBlock(bx, by, tile, layer) {
  const l = layer === undefined ? 1 : layer, x = bx * 2, y = by * 2;
  mset(x, y, tile, l); mset(x + 1, y, tile ? tile + 1 : 0, l);
  mset(x, y + 1, tile ? tile + 32 : 0, l); mset(x + 1, y + 1, tile ? tile + 33 : 0, l);
}

// The water's surface has two pictures: the "water" animation in the ART tab.
// A map cell cannot play an animation, so whenever the animation moves on,
// the two pictures swap places in the tile sheet itself (sget/sset read and
// write it). Every surface cell in the room ripples at once, for the price of
// 256 pixel writes, and the speed is whatever the ART tab says.
let surface = T.WATER_TOP;        // the picture the WATER_TOP cells show now
export function rippleWater() {
  const now = anim('water');
  if (now === surface) return;
  surface = now;
  const ax = (T.WATER_TOP % 32) * 8, ay = flr(T.WATER_TOP / 32) * 8;      // 32 tiles to a sheet row
  const bx = (T.WATER_TOP2 % 32) * 8, by = flr(T.WATER_TOP2 / 32) * 8;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const keep = sget(ax + x, ay + y);
    sset(ax + x, ay + y, sget(bx + x, by + y));
    sset(bx + x, by + y, keep);
  }
}
`;

export const MOVER = String.raw`
// mover.js: moving a box through the world.
//
// The console's move() stops a box at walls. Two more kinds of floor
// are added on top of it here, and they share one idea: a ONE-WAY floor
// only exists for feet that are coming DOWN onto it from above.
//
//   planks   tiles with the one-way flag (and the tops of vines)
//   rafts    moving platforms: boxes, not tiles
//
// So before falling by dy we ask: is there a plank top or a raft top
// between where the feet are now and where they will be? If so, fall
// only that far and call it ground.

import { plankAt } from './tiles.js';

export const rafts = [];       // things.js fills this in for every room

export function moveX(o, dx) {
  return move(o, dx, 0).x;
}

// Returns { hit, ground, raft }. drop: fall through planks this frame.
export function moveY(o, dy, drop) {
  let stop = null, raft = null;
  if (dy > 0) {
    const feet = flr(o.y) + o.h, next = flr(o.y + dy) + o.h;
    if (!drop) {
      // tile tops are every 8 pixels: test each one the feet would pass
      for (let b = ceil(feet / 8) * 8; b <= next; b += 8) {
        if (plankAt(o.x + 1, b) || plankAt(o.x + o.w / 2, b) || plankAt(o.x + o.w - 2, b)) { stop = b; break; }
      }
    }
    for (const r of rafts) {
      const top = flr(r.y);
      if (feet <= top && next >= top && o.x + o.w > r.x && o.x < r.x + r.w && (stop === null || top < stop)) { stop = top; raft = r; }
    }
    if (stop !== null) dy = stop - feet - (o.y - flr(o.y));     // exactly down to the top, no further
  }
  const hit = move(o, 0, dy);
  if (stop !== null && !hit.y) { o.y = stop - o.h; return { hit: true, ground: true, raft }; }
  return { hit: hit.y, ground: hit.ground && dy >= 0, raft: null };
}

// A simple body for creatures: gravity, walls, planks. Returns what it bumped.
export function fallAndSlide(o, gravity) {
  o.vy = min(o.vy + (gravity === undefined ? 0.3 : gravity), 4.5);
  const bump = moveX(o, o.vx);
  const y = moveY(o, o.vy, false);
  if (y.hit) o.vy = 0;
  o.ground = y.ground;
  return bump;
}
`;

export const WORLD = String.raw`
// world.js: the grid of rooms.
//
// Every room says where it sits on one big grid of screens (gx, gy) and
// how many screens it covers. Nothing else joins the rooms together: if
// Wren walks off the right edge of a room, the room she arrives in is
// simply whichever one owns the next cell of the grid. Because the grid
// is the truth, the map screen is the same data drawn small.

import A from './data/rooms-a.json';
import B from './data/rooms-b.json';
import C from './data/rooms-c.json';
import D from './data/rooms-d.json';
import { SCREEN_W, SCREEN_H } from './state.js';

export const rooms = [...A, ...B, ...C, ...D];
export const byId = {};
export const grid = { w: 0, h: 0, cells: {} };     // cells["x,y"] -> the room that owns that screen

const WALL = '#%';         // a border block that is not one of these is a way through

for (const r of rooms) {
  byId[r.id] = r;
  r.w = r.rows[0].length / SCREEN_W;         // in screens
  r.h = r.rows.length / SCREEN_H;
  r.pw = r.w * 240; r.ph = r.h * 160;        // in pixels
  r.open = {};                               // "x,y" -> which sides of that screen have a way out (bits: 1 N, 2 E, 4 S, 8 W)
  for (let sy = 0; sy < r.h; sy++) for (let sx = 0; sx < r.w; sx++) {
    grid.cells[(r.gx + sx) + ',' + (r.gy + sy)] = r;
    grid.w = max(grid.w, r.gx + sx + 1); grid.h = max(grid.h, r.gy + sy + 1);
    let bits = 0;
    const row = (y) => r.rows[sy * SCREEN_H + y], x0 = sx * SCREEN_W;
    for (let x = 0; x < SCREEN_W; x++) {
      if (sy === 0 && !WALL.includes(row(0)[x0 + x])) bits |= 1;
      if (sy === r.h - 1 && !WALL.includes(row(SCREEN_H - 1)[x0 + x])) bits |= 4;
    }
    for (let y = 0; y < SCREEN_H; y++) {
      if (sx === r.w - 1 && !WALL.includes(row(y)[x0 + SCREEN_W - 1])) bits |= 2;
      if (sx === 0 && !WALL.includes(row(y)[x0])) bits |= 8;
    }
    r.open[(r.gx + sx) + ',' + (r.gy + sy)] = bits;
  }
}

export const roomAtCell = (cx, cy) => grid.cells[cx + ',' + cy] || null;

// Which room owns this spot of the whole world, measured in pixels?
export function roomAtWorld(wx, wy) {
  return roomAtCell(flr(wx / 240), flr(wy / 160));
}
`;

export const LOGIC = String.raw`
// logic.js: proof that the game can always be finished.
//
// A world of locks and keys can go wrong in two ways. A key can sit
// behind its own lock (the game cannot be finished), or a player can
// drop into a place with no way out and no way on (a SOFT LOCK).
// Playing it yourself only shows one path. So the game checks every path.
//
// Each room file lists what the designer claims:
//   links   "from here you can walk to room X if you hold these flags"
//   gives   "in here you can earn this flag (a charm, a beaten boss, a
//            pulled lever) if you hold these flags"
//
// A STATE is (which room, which flags). From the start we visit every
// state that can be reached (a breadth-first search). Then we walk
// BACKWARDS from the winning states. Any reached state the backward walk
// never touches is a soft lock: you can get in, and never finish.
// The name for this is model checking.

import { rooms, byId } from './world.js';
import { game, ABILITIES } from './state.js';

// Search with some flags forbidden (never handed out). Returns what happened.
export function search(forbid) {
  const names = [];
  // each flag name gets one bit, so a whole set of flags is one number (a bitmask)
  const bit = (n) => { let i = names.indexOf(n); if (i < 0) { i = names.length; names.push(n); } return 1 << i; };
  const all = (list) => (list || []).reduce((m, n) => m | bit(n), 0);
  const holds = (mask, need) => (mask & need) === need;
  const N = rooms.length, index = {};
  rooms.forEach((r, i) => { index[r.id] = i; });

  const links = rooms.map((r) => Object.keys(r.links || {}).map((to) => ({ to: index[to], need: all(r.links[to]) })));
  const gives = rooms.map((r) => Object.values(r.gives || {}).filter((g) => g.flag && !(forbid || []).includes(g.flag)).map((g) => ({ bit: bit(g.flag), need: all(g.needs) })));
  const extras = [];
  let end = -1, endNeed = 0;
  rooms.forEach((r, i) => {
    for (const ch of Object.keys(r.gives || {})) {
      if (ch === 'E') { end = i; endNeed = all(r.gives[ch].needs); }
      else if (!r.gives[ch].flag) extras.push({ room: i, ch, need: all(r.gives[ch].needs), found: false });
    }
  });

  // forward: every state reachable from the start
  const start = index.a1, seen = new Map([[start, null]]), queue = [start], back = new Map(), order = [], wins = [];
  const visit = (from, key, got) => {
    if (!back.has(key)) back.set(key, []);
    back.get(key).push(from);
    if (seen.has(key)) return;
    seen.set(key, from);
    queue.push(key);
    if (got && !order.includes(got)) order.push(got);
  };
  for (let q = 0; q < queue.length; q++) {
    const key = queue[q], i = key % N, mask = (key - i) / N;
    if (i === end && holds(mask, endNeed)) wins.push(key);
    for (const e of extras) if (e.room === i && holds(mask, e.need)) e.found = true;
    for (const l of links[i]) if (holds(mask, l.need)) visit(key, mask * N + l.to);
    for (const g of gives[i]) if (holds(mask, g.need) && !(mask & g.bit)) visit(key, (mask | g.bit) * N + i, names[Math.log2(g.bit)]);
  }

  // backward: every state that can still reach a win
  const good = new Set(wins), stack = wins.slice();
  while (stack.length) for (const from of back.get(stack.pop()) || []) if (!good.has(from)) { good.add(from); stack.push(from); }
  const stuck = [];
  for (const key of seen.keys()) {
    if (good.has(key)) continue;
    const i = key % N, mask = (key - i) / N;
    stuck.push(rooms[i].id + ' holding [' + names.filter((n, k) => mask & (1 << k)).join(' ') + ']');
  }
  return { states: seen.size, won: wins.length > 0, stuck, order, missing: extras.filter((e) => !e.found).map((e) => rooms[e.room].id + ' ' + e.ch) };
}

// Run the checks and keep the verdict in game.proof (the title screen shows it).
export function prove() {
  const problems = [];
  for (const r of rooms) for (const to of Object.keys(r.links || {})) if (!byId[to]) problems.push(r.id + ' links to a room that does not exist: ' + to);
  const full = problems.length ? { states: 0, won: false, stuck: [], order: [], missing: [] } : search();
  if (!problems.length) {
    if (!full.won) problems.push('the ending cannot be reached');
    for (const s of full.stuck.slice(0, 5)) problems.push('soft lock: ' + s);
    for (const m of full.missing) problems.push('cannot be collected: ' + m);
    // every lock must matter, and the charms must come in order
    const charms = full.order.filter((f) => ABILITIES.includes(f));
    if (charms.join() !== ABILITIES.join()) problems.push('charms come in the order ' + charms.join(' ') + ', not ' + ABILITIES.join(' '));
    for (let i = 0; i < ABILITIES.length; i++) {
      const without = search([ABILITIES[i]]);
      if (without.won) problems.push('the game can be finished without ' + ABILITIES[i]);
      if (i + 1 < ABILITIES.length && without.order.includes(ABILITIES[i + 1])) problems.push(ABILITIES[i + 1] + ' can be had before ' + ABILITIES[i]);
    }
    if (search(['key']).won) problems.push('the game can be finished without the key');
  }
  game.proof = { ok: problems.length === 0, states: full.states, order: full.order, problems };
  log(game.proof.ok ? 'world proof OK: ' + full.states + ' states, order: ' + full.order.join(' > ') : 'WORLD PROOF FAILED: ' + problems.join('; '));
  return game.proof;
}
`;

export const ROOMS = String.raw`
// rooms.js: paints one room and fills it with things.
//
// There is one map in the project, called "room", and it is repainted
// from the room's text every time Wren walks into a new one. A room is
// 15 x 10 characters per screen; each character is a 16x16 block:
//
//   #  ground        %  slick stone (no grip)   =  plank (one-way)
//   ^ v  spikes      w  water                   H  vine
//   b  soft block    c  cracked floor           D  the key door
//   G  a gate (opens with the room's "gate" flag)
//   g  a gate that only shuts during a boss fight
//   S  wellstone     L  lever     - |  rafts    E  the spring
//   A  charm         +  heart     *  temper     K  key
//   1-9  creatures   B  the room's boss
//   , ' m x :  decorations
//
// The painting is a pure function of (room text, save record): blocks
// already broken, doors already open and things already taken are
// simply not painted. Nothing else remembers them.

import { T, game, hero, BLOCK } from './state.js';
import { has } from './record.js';
import { setBlock } from './tiles.js';
import { rafts } from './mover.js';
import { things, spawnThing } from './things.js';
import { foes, shots, spawnFoe } from './foes/base.js';
import { spawnBoss } from './bosses/common.js';
import { byId } from './world.js';
import { setArea } from './backdrop.js';
import { snapCamera } from './camera.js';

const SOLID = '#%bcDG';
const DECOR = { ',': T.TUFT, "'": T.STALAC, m: T.SHROOM, x: T.CRYSTAL, ':': T.CHAIN };

export const cellIndex = (room, bx, by) => by * room.rows[0].length + bx;

export function loadRoom(id) {
  const room = byId[id], rows = room.rows, w = rows[0].length, h = rows.length;
  game.room = room;
  game.locked = false;
  game.boss = null;
  things.length = 0; foes.length = 0; shots.length = 0; rafts.length = 0;
  for (let l = 0; l < 3; l++) for (let y = 0; y < maph(); y++) for (let x = 0; x < mapw(); x++) mset(x, y, 0, l);

  const broken = game.rec.broken[id] || [];
  const at = (bx, by) => (by < 0 || by >= h || bx < 0 || bx >= w ? '#' : rows[by][bx]);
  for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++) {
    const ch = rows[by][bx], px = bx * BLOCK, py = by * BLOCK;
    if (ch === '.' ) continue;
    if (ch === '#') setBlock(bx, by, SOLID.includes(at(bx, by - 1)) ? ((bx * 7 + by * 3) % 5 === 0 ? T.GROUND2 : T.GROUND) : T.TOP);
    else if (ch === '%') setBlock(bx, by, T.SLICK);
    else if (ch === '=') setBlock(bx, by, T.ONEWAY);
    else if (ch === '^') setBlock(bx, by, T.SPIKE);
    else if (ch === 'v') setBlock(bx, by, T.SPIKE_DN);
    else if (ch === 'H') setBlock(bx, by, T.VINE);
    else if (ch === 'w') setBlock(bx, by, at(bx, by - 1) === 'w' ? T.WATER : T.WATER_TOP, 2);
    else if (ch === 'b' || ch === 'c') { if (!broken.includes(cellIndex(room, bx, by))) setBlock(bx, by, ch === 'b' ? T.SOFT : T.CRACK); }
    else if (ch === 'D') { if (!has('open_' + id)) setBlock(bx, by, T.DOOR); }
    else if (ch === 'G') {
      // an open gate in the middle of a vine grows vine, so the climb carries on through it
      if (!has(room.gate)) setBlock(bx, by, T.GATE);
      else if (at(bx, by - 1) === 'H' && at(bx, by + 1) === 'H') setBlock(bx, by, T.VINE);
    }
    else if (DECOR[ch]) setBlock(bx, by, DECOR[ch], 0);
    else if (ch >= '1' && ch <= '9') spawnFoe(Number(ch) - 1, px, py);
    else if (ch === 'B') { if (!has(room.gives.B.flag)) spawnBoss(room.boss, px, py); }
    else if (ch !== 'g' && ch !== '@') spawnThing(ch, px, py, room, cellIndex(room, bx, by));
  }
  setArea(room.area);
  markSeen();
  snapCamera();
}

// The map screen fills in one screen-sized cell at a time.
export function markSeen() {
  const r = game.room;
  const cx = r.gx + clamp(flr((hero.x + 5) / 240), 0, r.w - 1), cy = r.gy + clamp(flr((hero.y + 7) / 160), 0, r.h - 1);
  const key = cy * 16 + cx;
  if (!game.rec.seen.includes(key)) game.rec.seen.push(key);
}
`;

export const CAMERA = String.raw`
// camera.js: where the screen looks.
//
// Three rules, in order (docs/design-camera.md explains each on its own):
//   1. LOOK AHEAD: aim a little in front of Wren, in the direction she
//      faces, so she can see what she is running towards.
//   2. BE CALM UP AND DOWN: follow jumps lazily, but hurry when she
//      nears the top or bottom of the screen.
//   3. STAY IN THE ROOM: clamp to the room's edges. A room that is one
//      screen big therefore never scrolls at all: it is "locked".

import { game, hero } from './state.js';

const LEAD = 28;            // how far ahead to look, in pixels
const LEAD_SPEED = 0.04;    // how quickly the look-ahead swings round (0-1 per frame)
const FOLLOW_X = 0.14;      // how quickly the camera closes the gap sideways
const FOLLOW_Y = 0.07;      // ...and up and down while Wren is mid-screen
const HURRY_Y = 0.22;       // ...and when she is near the top or bottom edge
const EDGE = 40;            // how near the edge counts as "near"

export const cam = { x: 0, y: 0, lead: 0 };

function target() {
  const r = game.room;
  return {
    x: clamp(hero.x + hero.w / 2 - W / 2 + cam.lead, 0, r.pw - W),
    y: clamp(hero.y + hero.h / 2 - H / 2 - 8, 0, r.ph - H),
  };
}

export function snapCamera() {
  cam.lead = hero.face * LEAD;
  const t = target();
  cam.x = t.x; cam.y = t.y;
}

export function follow() {
  cam.lead = lerp(cam.lead, hero.face * LEAD, LEAD_SPEED);
  const t = target();
  cam.x = lerp(cam.x, t.x, FOLLOW_X);
  const sy = hero.y - cam.y;                        // where Wren is on the screen
  const hurry = sy < EDGE || sy > H - EDGE - hero.h;
  cam.y = lerp(cam.y, t.y, hurry ? HURRY_Y : FOLLOW_Y);
  // settle on whole pixels when close, or the room shimmers forever
  if (abs(cam.x - t.x) < 0.5) cam.x = t.x;
  if (abs(cam.y - t.y) < 0.5) cam.y = t.y;
}
`;

export const BACKDROP = String.raw`
// backdrop.js: the far layers, and each area's colours and tune.
//
// All four areas are built from the SAME tiles. What changes is palette
// 1: setArea() copies one of palettes 8-11 onto it, and every tile in
// the room changes mood at once. Two more maps hold the far pictures,
// drawn behind the room at a fraction of the camera's speed (parallax).

import AREAS from './data/areas.json';
import { game, C, PAL } from './state.js';
import { banner } from './fx.js';

export function setArea(i) {
  copypal(PAL.AREA + i, PAL.ROOM);
  if (!game.boss) music(AREAS[i].song);
  if (game.areaShown !== i) {
    if (game.areaShown >= 0) banner(AREAS[i].name, '', 150);
    game.areaShown = i;
  }
}

export function areaName(i) { return AREAS[i].name; }
export function areaSong(i) { return AREAS[i].song; }

// In a room the camera never leaves the room, so the backdrop maps are
// simply big enough. The title scrolls forever, so it asks for wrap.
export function drawBackdrop(cx, cy, forever) {
  const a = AREAS[game.room.area];
  cls(C.VOID);
  // the glow colour breathes: one setpal and every crystal and door pulses
  const g = getpal(PAL.AREA + game.room.area, 15), k = 0.8 + 0.2 * sin(t() * 2.5);
  setpal(PAL.ROOM, 15, g[0] * k, g[1] * k, g[2] * k);
  usemap(a.back);
  camera(cx, cy);
  layer(0, { parallax: a.far, wrap: !!forever });
  layer(1, { parallax: a.near, parallaxY: 0, wrap: !!forever });
  usemap('room');           // everything else (and all collisions) uses the room map
}
`;
