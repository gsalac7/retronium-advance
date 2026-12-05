// =====================================================================
//  garrison-code-core.js: the game code of "Tidewatch", part 1
// ---------------------------------------------------------------------
//  The files every other file leans on: main, state, pool, grid, path
//  and cursor. Each constant below is one file of the finished project,
//  kept as text (String.raw keeps every character as typed). Inside the
//  text there are no backticks and no dollar-braces, so it can sit in a
//  JavaScript template string exactly as the player sees it.
// =====================================================================

export const MAIN = String.raw`
// main.js: Tidewatch starts here.
//
// A tower defence game. Creatures crawl up the beach from their burrows
// to your sandcastle; you build towers on a grid of squares to stop
// them. On open sand they walk the SHORTEST way round whatever you
// build, so the towers are also the walls of a maze.
//
// The game is many small files. Follow the imports to find your way:
//
//   state.js        the shared objects: this game, the saved bests, sizes, tile numbers
//   pool.js         an object pool: reuse creatures and shots instead of making new ones
//   grid.js         the 15 x 8 squares of the map: what is rock, road, sand, tower
//   path.js         breadth-first search: the flow field the creatures follow
//   cursor.js       mouse, keyboard and gamepad folded into one cursor
//   creeps.js       the creatures: walking the field, healing, splitting, getting in
//   damage.js       what a hit does: armour, bubbles
//   effects.js      slow and poison, written as data
//   targeting.js    first / last / strong / near: which creature a tower picks
//   aim.js          the sum that aims a shot AHEAD of a moving creature
//   shots.js        things that fly from a tower to where the creature will be
//   towers.js       building, upgrading, selling, and firing
//   waves.js        reads data/waves.json and sends the creatures; endless mode
//   economy.js      shells: bounty, the wave bonus, interest, selling
//   fx.js           rings, beams, floating numbers, sounds that do not pile up
//   build.js        what a click MEANS: build here, pick that tower, press this button
//   overlay.js      the dotted path, the ghost tower and its range circle
//   hud.js          the bars at the top and bottom of the screen
//   ui/             list.js (a tiny menu), menu.js (pause), endcard.js (won / lost)
//   scenes/         title, howto, play
//   data/*.json     towers, creatures, maps, waves, the money rules

import { scenes, loadMeta } from './state.js';
import './scenes/title.js';
import './scenes/howto.js';
import './scenes/play.js';

function init() {
  font('small');
  loadMeta();
  scene(scenes.title);
}
`;

export const STATE = String.raw`
// state.js: the objects and numbers every other file needs to agree on.
//
// A file that imports a plain "export let lives" gets a COPY that goes
// stale, so everything shared lives inside objects: every file that
// imports "game" sees the same, live game.

// The play field is a grid of squares ("cells"). 15 x 8 of them, 16
// pixels each, fill the screen between the top bar and the bottom bar.
// (One "export const" per line: the console's module loader only notices the first name on a line.)
export const CELL = 16;
export const COLS = 15;
export const ROWS = 8;
export const N = COLS * ROWS;
export const TOP = 16;               // the field starts under the 16 pixel top bar
export const BAR_Y = TOP + ROWS * CELL;   // and the bottom bar starts here (144)

// Where each picture sits on the tile sheet (see the ART tab).
export const T = { SAND: 1, WET: 5, WATER: 7, HEART: 8, SHELL: 9, PAUSE: 10, PLAY: 11, ROCK: 64, DUNE: 66, CASTLE: 68, BURROW: 70 };

// What each palette is for.
export const PAL = { UI: 0, LAND: 1, TOWER: 2, CREEP: 3, FLASH: 4, DIM: 5, PATH_A: 6, PATH_B: 7 };

// Colour numbers are palette x 16 + slot. These are the ones used by name.
export const C = {
  INK: 1, CREAM: 2, GREY: 3, RED: 4, ORANGE: 5, YELLOW: 6, GREEN: 7, TEAL: 8, BLUE: 9, PINK: 10, DARK: 11, PANEL: 12, PURPLE: 13, TAN: 14, WHITE: 15,
  SAND: 19, SAND_DARK: 20, WET: 21, TRAIL: 22, TRAIL_WET: 17, ROCK: 24, WATER: 28, FOAM: 29,
};

export const game = {};                                  // this game (see newGame)
export const meta = { best: {}, seenHow: false, lastMap: 0 };   // kept between visits
export const scenes = {};                                // the scenes put themselves in here

// A cell is one number: column + row x COLS. These turn it into the pixel at its middle.
export const cellX = (i) => (i % COLS) * CELL + CELL / 2;
export const cellY = (i) => TOP + flr(i / COLS) * CELL + CELL / 2;

// GRID SNAPPING: which cell is under a pixel? Divide by the cell size and
// round down. -1 means "not on the field at all" (the bars, or off screen).
export function cellAt(x, y) {
  if (x < 0 || x >= COLS * CELL || y < TOP || y >= BAR_Y) return -1;
  return flr((y - TOP) / CELL) * COLS + flr(x / CELL);
}

export function newGame(map, lives, shells) {
  Object.assign(game, {
    map, lives, shells,
    mode: 'prep',        // prep (between waves), wave, won, lost
    wave: 1,             // the wave that is coming, or is here now
    tick: 0,             // the game's own clock: it stops when you pause, and runs fast on fast-forward
    speed: 1, paused: false, menu: false, endless: false,
    score: 0, kills: 0, leaks: 0, cleared: 0, shots: 0, misses: 0,
    banner: '', bannerT: 0, hurtT: 0,
  });
}

// ---- random numbers you can ask for again (a "seeded" generator) ----
// Endless mode makes up its waves with these, so wave 31 is the same
// wave 31 for everybody. (The sum is called mulberry32.)
let seed = 1;
export function reseed(n) { seed = (n >>> 0) || 1; }
export function rand() {
  seed = (seed + 0x6D2B79F5) >>> 0;
  let x = seed;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

// ---- save data: one small object under one key ----

export function loadMeta() {
  const saved = load('tidewatch', null);
  if (saved) Object.assign(meta, saved);
  if (!meta.best || typeof meta.best !== 'object') meta.best = {};
}

export function saveMeta() {
  save('tidewatch', meta);
}

// Remember the best result on a map: the most waves cleared and the highest score.
export function recordBest(id, wavesCleared, score, won) {
  const b = meta.best[id] || { wave: 0, score: 0, won: false };
  b.wave = max(b.wave, wavesCleared);
  b.score = max(b.score, score);
  b.won = b.won || won;
  meta.best[id] = b;
  saveMeta();
}
`;

export const POOL = String.raw`
// pool.js: an OBJECT POOL.
//
// A wave makes hundreds of creatures and thousands of shots, and each
// lives a few seconds. Making a new object for every one and throwing
// it away leaves the browser a pile of rubbish to sweep up, and the
// sweep ("garbage collection") shows as a stutter. A pool makes each
// object ONCE and hands the same ones out again and again.
//
//   const shots = makePool(() => ({ on: false, x: 0, y: 0 }));
//   const s = shots.spawn();     // an object that is free (or a new one, if all are busy)
//   shots.free(s);               // finished with it: back on the spare pile
//   for (const s of shots.items) if (s.on) ...    // everything, busy or not: check "on"
//
// Two rules for whoever uses a pool:
//   1. spawn() gives you an object with OLD values in it. Set every field.
//   2. After free(o), o may be handed out again at once. Copy what you
//      still need from it BEFORE you free it.

export function makePool(make) {
  const items = [];      // every object ever made, busy or spare
  const spare = [];      // the ones waiting to be used again
  const pool = {
    items,
    live: 0,             // how many are busy right now
    spawn() {
      let o = spare.pop();
      if (!o) { o = make(); items.push(o); }
      o.on = true;
      pool.live++;
      return o;
    },
    free(o) {
      if (!o.on) return;                 // freeing twice would put it on the pile twice
      o.on = false;
      pool.live--;
      spare.push(o);
    },
    clear() {
      for (const o of items) pool.free(o);
    },
  };
  return pool;
}
`;

export const GRID = String.raw`
// grid.js: the map as a grid of cells.
//
// data/maps.json draws each map with one letter per cell:
//
//   .  sand    creatures walk on it, you build on it (so you can block it)
//   =  road    creatures walk on it, you cannot build
//   ^  dune    you build on it, creatures cannot walk there
//   #  rock    neither
//   S  burrow  where creatures come out      G  the castle they are heading for
//
// Everything else asks this file two questions: can a creature WALK on
// this cell, and can I BUILD on it? A tower on sand answers the first
// with "no", which is the whole trick of a maze-building tower defence.

import maps from './data/maps.json';
import { COLS, ROWS, N, T } from './state.js';

export const MAPS = maps;

export const grid = {
  def: null,          // the map's entry in maps.json
  kind: [],           // the letter of each cell
  tower: [],          // the tower standing on each cell, or null
  spawns: [],         // the burrow cells
  goal: 0,            // the castle cell
  version: 0,         // goes up whenever a tower is built or sold (see path.js)
};

const WALK = '.=SG', BUILD = '.^';
export const walkable = (i) => WALK.includes(grid.kind[i]) && !grid.tower[i];
export const buildable = (i) => BUILD.includes(grid.kind[i]) && !grid.tower[i];

export function loadMap(n) {
  const def = maps[n];
  grid.def = def;
  grid.spawns = [];
  grid.version++;
  for (let i = 0; i < N; i++) {
    const k = def.rows[flr(i / COLS)][i % COLS];
    grid.kind[i] = k;
    grid.tower[i] = null;
    if (k === 'S') grid.spawns.push(i);
    if (k === 'G') grid.goal = i;
  }
  paint();
}

// Which way is "outside" from a burrow on the edge of the map? Creatures
// start one cell out that way, so they walk in from off the screen.
export function entryOf(cell) {
  const c = cell % COLS, r = flr(cell / COLS);
  if (c === 0) return [-1, 0];
  if (c === COLS - 1) return [1, 0];
  return r === 0 ? [0, -1] : [0, 1];
}

// Put a 16 x 16 picture (2 x 2 tiles, top-left tile n) on map layer 1.
function block(tx, ty, n) {
  mset(tx, ty, n, 1);
  mset(tx + 1, ty, n + 1, 1);
  mset(tx, ty + 1, n + 32, 1);        // the sheet is 32 tiles wide, so +32 is "the tile below"
  mset(tx + 1, ty + 1, n + 33, 1);
}

// The project has ONE map, 30 x 20 tiles: exactly one screen. It is
// repainted for whichever beach you chose. Layer 0 is the sand, layer 1
// the things standing on it. A cell is 2 x 2 tiles.
function paint() {
  const road = grid.kind.includes('=');
  for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) {
    mset(x, y, T.SAND + (x * 7 + y * 13 + x * y) % 4, 0);     // four speckle patterns, mixed by a little sum
    mset(x, y, 0, 1);
  }
  for (let i = 0; i < N; i++) {
    const tx = (i % COLS) * 2, ty = 2 + flr(i / COLS) * 2, k = grid.kind[i];
    if (k === '=' || (road && (k === 'S' || k === 'G'))) {
      for (let q = 0; q < 4; q++) mset(tx + q % 2, ty + flr(q / 2), T.WET + (tx + ty + q) % 2, 0);
    }
    if (k === '#') block(tx, ty, T.ROCK);
    if (k === '^' && (i * 7 + flr(i / COLS) * 3) % 5 < 2) block(tx, ty, T.DUNE);   // grass on some dunes, for looks
    if (k === 'S') block(tx, ty, T.BURROW);
    if (k === 'G') block(tx, ty, T.CASTLE);
  }
}
`;

export const PATH = String.raw`
// path.js: finding the way with BREADTH-FIRST SEARCH and a FLOW FIELD.
//
// Fifty creatures all want the same thing: the shortest way to the
// castle. So we do NOT search fifty times. We search ONCE, backwards,
// starting at the castle and spreading outwards like water:
//
//   the castle is 0 steps from the castle
//   its neighbours are 1 step away, THEIR new neighbours 2, and so on
//
// When the flood has finished every cell holds its distance to the
// castle ("dist"). A creature standing anywhere just steps to the
// neighbour with the smaller number. We write that neighbour down too
// ("next"), and that table of arrows is called a flow field.
//
// The flood is only run again when a tower is built or sold.

import { COLS, N } from './state.js';
import { grid, walkable } from './grid.js';

export const field = {
  dist: new Int16Array(N),     // steps to the castle; -1 = cannot get there
  next: new Int16Array(N),     // the cell to step to from here; -1 = nowhere
  routes: [],                  // for drawing: the list of cells from each burrow to the castle
};

const STEPS = [1, COLS, -COLS, -1];       // right, down, up, left (as changes to a cell number)
const queue = new Int16Array(N);          // made once and reused by every flood

// Is the cell one step from i still on the grid? Stepping "right" from
// the last column would wrap round to the next row, so that is checked.
function onGrid(i, step) {
  if (step === 1) return i % COLS < COLS - 1;
  if (step === -1) return i % COLS > 0;
  return i + step >= 0 && i + step < N;
}

// The flood. "blocked" is one extra cell to treat as a wall (or -1): that
// is how we ask "what if I built here?" without building anything.
export function flood(dist, blocked) {
  dist.fill(-1);
  let head = 0, tail = 0;
  dist[grid.goal] = 0;
  queue[tail++] = grid.goal;
  while (head < tail) {
    const here = queue[head++];           // take from the FRONT: oldest first is what makes it breadth-first
    for (const step of STEPS) {
      const to = here + step;
      if (!onGrid(here, step) || to === blocked || dist[to] >= 0 || !walkable(to)) continue;
      dist[to] = dist[here] + 1;
      queue[tail++] = to;                 // add to the BACK
    }
  }
}

// From the distances, the arrows. Often two neighbours are equally good
// (go right then down, or down then right). Always picking the same one
// gives long L shapes; taking turns by the cell's colour on a chessboard
// gives a staircase, which looks like walking diagonally.
export function point(dist, next) {
  for (let i = 0; i < N; i++) {
    next[i] = -1;
    if (dist[i] <= 0) continue;
    const odd = (i % COLS + flr(i / COLS)) % 2;
    for (let k = 0; k < 4; k++) {
      const step = STEPS[odd ? 3 - k : k], to = i + step;
      if (onGrid(i, step) && dist[to] === dist[i] - 1) { next[i] = to; break; }
    }
  }
}

// Follow the arrows from a cell to the castle and list the cells passed.
export function trace(next, from) {
  const cells = [from];
  let i = from;
  while (next[i] >= 0 && cells.length <= N) { i = next[i]; cells.push(i); }
  return cells;
}

// Call this after every change to the towers.
export function recompute() {
  flood(field.dist, -1);
  point(field.dist, field.next);
  field.routes = grid.spawns.map((s) => trace(field.next, s));
  grid.version++;
}

// ---- "what if I built on this cell?" ----
// The answer is kept until the cell or the towers change, because the
// ghost tower asks the same question every frame while you hover.
const trial = { cell: -2, version: -1, dist: new Int16Array(N), next: new Int16Array(N), routes: [], open: true, changed: false };

export function tryBlock(cell) {
  if (trial.cell === cell && trial.version === grid.version) return trial;
  trial.cell = cell;
  trial.version = grid.version;
  flood(trial.dist, cell);
  trial.open = grid.spawns.every((s) => trial.dist[s] >= 0);     // can every burrow still reach the castle?
  trial.routes = [];
  trial.changed = false;
  if (trial.open) {
    point(trial.dist, trial.next);
    trial.routes = grid.spawns.map((s) => trace(trial.next, s));
    trial.changed = trial.routes.some((r, i) => r.join() !== field.routes[i].join());
  }
  return trial;
}
`;

export const CURSOR = String.raw`
// cursor.js: three ways to play, one cursor for the rest of the game.
//
//                    mouse                 keyboard / gamepad
//   point            move                  D-pad (hold to keep moving)
//   build / choose   left click            {A}
//   back             right click           {B}
//   next tower       wheel                 {L} and {R}
//
// The rest of the game never asks "which device?". It reads "cur": the
// cell being pointed at, and what the player WANTS this frame (click,
// cancel, turn). Whoever moved last owns the cursor.

import { COLS, ROWS, cellAt } from './state.js';

export const cur = {
  cell: 3 * COLS + 7,     // the cell pointed at, or -1 when the mouse is off the field
  mouse: false,           // is the mouse in charge right now?
  mx: 0, my: 0,           // where the pointer is, in pixels
  click: false,           // "do it": left click or A, this frame only
  byMouse: false,         // was that click a mouse click?
  cancel: false,          // right click or B
  turn: 0,                // -1 / +1: wheel, or L / R
  dx: 0, dy: 0,           // D-pad steps this frame, with key repeat
};

const REPEAT_WAIT = 14, REPEAT_EVERY = 4;     // hold a direction: first repeat after 14 frames, then every 4
let lastX = -1, lastY = -1, held = 0;

// btnp() is true once per press. This is also true again and again while held.
function tap(name) {
  return btnp(name) || (btn(name) && held > REPEAT_WAIT && held % REPEAT_EVERY === 0);
}

export function readCursor() {
  const m = mouse();
  cur.mx = m.x;
  cur.my = m.y;
  cur.byMouse = mbtnp();
  if ((m.inside && (m.x !== lastX || m.y !== lastY)) || cur.byMouse || mbtnp('right')) cur.mouse = true;
  lastX = m.x;
  lastY = m.y;

  held = btn('left') || btn('right') || btn('up') || btn('down') ? held + 1 : 0;
  cur.dx = (tap('right') ? 1 : 0) - (tap('left') ? 1 : 0);
  cur.dy = (tap('down') ? 1 : 0) - (tap('up') ? 1 : 0);
  const pad = btnp('a') || btnp('b') || btnp('l') || btnp('r');
  if (cur.dx || cur.dy || pad) {
    if (cur.mouse && cur.cell < 0) cur.cell = 3 * COLS + 7;     // the mouse left it off the field: start in the middle
    cur.mouse = false;
  }

  cur.click = cur.byMouse || btnp('a');
  cur.cancel = mbtnp('right') || btnp('b');
  cur.turn = sgn0(mwheel()) + (btnp('r') ? 1 : 0) - (btnp('l') ? 1 : 0);
  if (cur.mouse) cur.cell = cellAt(m.x, m.y);
}

const sgn0 = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

// Move the cell cursor by D-pad steps, stopping at the edges of the field.
export function stepCell() {
  if (cur.cell < 0) cur.cell = 3 * COLS + 7;
  const c = clamp(cur.cell % COLS + cur.dx, 0, COLS - 1);
  const r = clamp(flr(cur.cell / COLS) + cur.dy, 0, ROWS - 1);
  cur.cell = r * COLS + c;
}

// Is the pointer inside this box? (For buttons: { x, y, w, h }.)
export function over(b) {
  return cur.mouse && cur.mx >= b.x && cur.mx < b.x + b.w && cur.my >= b.y && cur.my < b.y + b.h;
}
`;

export const CORE = {
  'main.js': MAIN,
  'state.js': STATE,
  'pool.js': POOL,
  'grid.js': GRID,
  'path.js': PATH,
  'cursor.js': CURSOR,
};
