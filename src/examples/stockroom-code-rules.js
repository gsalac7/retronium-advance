// =====================================================================
//  stockroom-code-rules.js: "Tuck Away" code files, part 1: the thinking half
// ---------------------------------------------------------------------
//  The game's own code, kept as text. This part holds the files that
//  never draw anything: the rules, the solver, the level reader, undo,
//  and saved progress. They are plain JavaScript with no console calls
//  in the rules and the solver, which is what lets stockroom-verify.js
//  run them outside the game to prove every level can be solved.
//  (String.raw keeps every character as typed; no backticks or
//  dollar-braces inside, because those would end the text early.)
// =====================================================================

export const STATE = String.raw`
// state.js: the one object every file looks at.
//
// The whole game is two pieces of plain data:
//
//   game.level   the room: a grid of floor kinds, read from text when the
//                level opens. It NEVER changes while you play.
//   game.state   everything that can change: a list of things (Tuck, the
//                crates, the barrels) and a move counter.
//
// Nothing else is needed to know exactly where a game stands. That is
// what makes undo, the solver and saving all easy: they only ever handle
// this small object.
//
// A state looks like this:
//
//   { moves: 3,
//     things: [ { kind: "tuck",  x: 2, y: 4 },      // always first
//               { kind: "crate", x: 5, y: 4 },
//               { kind: "fill",  x: 7, y: 2 } ] }   // a crate that fell in a hole
//
// States are never edited. A move makes a NEW state (see rules.js) and
// game.state is pointed at it. The old one is still whole, so "undo" is
// just pointing back at it.

export const game = {
  index: 0,        // which level, counting from 0 through every world
  level: null,     // the parsed level (see levels.js)
  state: null,     // the current state
  solved: false,   // every mark has a crate on it
  stuck: false,    // a crate is jammed where it can never move again
  hinted: false,   // was the hint used on this try? (only shown on the result card)
  fresh: true,     // the play scene should open room number index when it starts
};

// The scenes cannot import each other (a circle of files), so each one
// hangs itself here and the others reach it through this object.
export const scenes = {};

// How the player is playing right now: "keys" (keyboard or gamepad) or
// "mouse". input.js keeps it up to date; the screens read it to decide
// which hints to show.
export const device = { kind: 'keys' };
`;

export const RULES = String.raw`
// rules.js: the rules of the game, and nothing else.
//
// One function matters here:
//
//   step(level, state, dir)  ->  { state, pushed, slid, sank }   or   null
//
// It takes the room, the state as it is NOW and a direction, and gives
// back the state AFTER that move. It never changes the state it was
// given, it never draws and it never plays a sound. null means "that
// move is not allowed" (a wall, or a crate that will not budge).
//
// Because it is only data in and data out, the same function is used by
// the game (one call per key press), by undo (which keeps old states)
// and by the solver (hundreds of thousands of calls, trying everything).
//
// The floor kinds, one character each (data/legend.json names them):
//
//   #  wall         .  floor        x  a mark: put a crate here
//   ~  ice          o  a hole       _  a pressure plate     D  a door
//   < > ^ v         one-way floor   (space) outside the room

export const DIRS = {
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
};
export const DIR_NAMES = ['up', 'down', 'left', 'right'];

const ARROWS = { '<': 'left', '>': 'right', '^': 'up', 'v': 'down' };

/** The floor kind at a cell. Anything off the grid counts as wall. */
export function terrain(level, x, y) {
  if (x < 0 || y < 0 || x >= level.w || y >= level.h) return '#';
  return level.grid[y * level.w + x];
}

/** The crate or barrel standing on a cell, or null. */
export function blockAt(state, x, y) {
  for (const t of state.things) {
    if (t.x === x && t.y === y && (t.kind === 'crate' || t.kind === 'barrel')) return t;
  }
  return null;
}

/** Has a block already dropped into the hole at this cell? */
export function filled(state, x, y) {
  for (const t of state.things) if (t.kind === 'fill' && t.x === x && t.y === y) return true;
  return false;
}

// ---- the rules, one small function per kind of floor ----

// Walls (world 1): nothing goes through.
const isWall = (t) => t === '#' || t === ' ';

// Ice (world 2): a block that lands on ice keeps going. Tuck wears boots.
const isSlippy = (t) => t === '~';

// Holes (world 3): Tuck cannot cross an open hole, but a block may go in.
// A filled hole is ordinary floor for everyone.
const holeStops = (kind, isFilled) => kind === 'tuck' && !isFilled;

// One-way floor (world 4): you may only step ON to it the way it points.
const arrowStops = (t, dir) => ARROWS[t] !== undefined && ARROWS[t] !== dir;

// Plates and doors (world 5): the doors are open while EVERY plate has
// something standing on it (Tuck, a crate or a barrel).
export function doorsOpen(level, state) {
  if (level.plates.length === 0) return false;
  for (const p of level.plates) {
    let down = false;
    for (const t of state.things) if (t.x === p.x && t.y === p.y && t.kind !== 'fill') down = true;
    if (!down) return false;
  }
  return true;
}

// Barrels (world 6): round, so once pushed they roll until something stops them.
const rolls = (kind) => kind === 'barrel';

/**
 * May a thing of this kind move on to cell x, y going in direction dir?
 * (Only the floor is asked here; a block in the way is checked by step.)
 * open: are the doors open? Worked out once per move, from the state BEFORE it.
 */
export function canEnter(level, state, x, y, dir, kind, open) {
  const t = terrain(level, x, y);
  if (isWall(t)) return false;
  if (t === 'D') return open;
  if (t === 'o') return !holeStops(kind, filled(state, x, y));
  return !arrowStops(t, dir);
}

/**
 * The heart of the game: the state after moving one step in direction dir,
 * or null if the move is not allowed. See the top of this file.
 */
export function step(level, state, dir) {
  const d = DIRS[dir], tuck = state.things[0];
  const open = doorsOpen(level, state);
  const tx = tuck.x + d.x, ty = tuck.y + d.y;
  if (!canEnter(level, state, tx, ty, dir, 'tuck', open)) return null;

  const hit = blockAt(state, tx, ty);
  const free = (x, y, kind) => canEnter(level, state, x, y, dir, kind, open) && !blockAt(state, x, y);
  if (hit && !free(tx + d.x, ty + d.y, hit.kind)) return null;

  // Allowed. Build the new state as a copy, then change the copy.
  const things = state.things.map((t) => ({ kind: t.kind, x: t.x, y: t.y }));
  const out = { state: { things, moves: state.moves + 1 }, pushed: -1, slid: 0, sank: false };
  things[0].x = tx;
  things[0].y = ty;
  if (!hit) return out;

  const i = state.things.indexOf(hit), b = things[i];
  out.pushed = i;
  for (;;) {
    b.x += d.x;
    b.y += d.y;
    out.slid += 1;
    const t = terrain(level, b.x, b.y);
    if (t === 'o' && !filled(state, b.x, b.y)) {      // into a hole: it becomes floor
      b.kind = 'fill';
      out.sank = true;
      break;
    }
    if (!isSlippy(t) && !rolls(b.kind)) break;        // ordinary floor: one step and stop
    if (!free(b.x + d.x, b.y + d.y, b.kind)) break;   // sliding, but something is in the way
  }
  return out;
}

/** Solved when every mark has a crate on it. (Barrels do not count.) */
export function isSolved(level, state) {
  for (const m of level.marks) {
    const b = blockAt(state, m.x, m.y);
    if (!b || b.kind !== 'crate') return false;
  }
  return true;
}

/** How many marks have a crate on them. */
export function marksDone(level, state) {
  let n = 0;
  for (const m of level.marks) { const b = blockAt(state, m.x, m.y); if (b && b.kind === 'crate') n++; }
  return n;
}

/**
 * A cheap test for "this can never be solved now". A crate in a corner of
 * two walls can never be pushed again: Tuck would have to stand inside a
 * wall to push it. If so many crates are jammed off their marks that the
 * rest cannot cover every mark, the level is lost. It does not catch every
 * hopeless position (the solver does), but it is instant and never wrong.
 */
export function isStuck(level, state) {
  let alive = 0;
  for (const t of state.things) {
    if (t.kind !== 'crate') continue;
    const wallH = isWall(terrain(level, t.x - 1, t.y)) || isWall(terrain(level, t.x + 1, t.y));
    const wallV = isWall(terrain(level, t.x, t.y - 1)) || isWall(terrain(level, t.x, t.y + 1));
    if (!(wallH && wallV) || terrain(level, t.x, t.y) === 'x') alive++;
  }
  return alive < level.marks.length;
}
`;

export const SOLVER = String.raw`
// solver.js: find the shortest way to solve a level, by trying everything.
//
// Think of every possible arrangement of Tuck and the blocks as a dot,
// and every legal move as a line from one dot to another. That drawing
// is the "state space". Solving the level means finding a path of lines
// from the starting dot to any dot where all the marks are covered.
//
// BREADTH-FIRST SEARCH walks that drawing in rings: first every state
// one move away, then every state two moves away, and so on. The first
// solved state it meets is therefore as few moves away as any can be.
// That number is the level's "par".
//
// Two things keep it from running for ever:
//
//   a visited set   Walking left then right brings you back where you
//                   were. Every state is turned into a short piece of
//                   text (its "key") and remembered; a state whose key
//                   has been seen is dropped.
//   pruning         A state that isStuck() can never be solved, so
//                   nothing beyond it is worth looking at.

import { step, isSolved, isStuck, DIR_NAMES } from './rules.js';

/**
 * A state as a short piece of text, for the visited set. Two states that
 * LOOK the same must give the same key, so crates are listed in sorted
 * order: swapping two crates gives the same picture, and the same key.
 * (Cells are numbered y * 16 + x; no level is wider than 16.)
 */
export function keyOf(state) {
  const crates = [], barrels = [], fills = [];
  for (let i = 1; i < state.things.length; i++) {
    const t = state.things[i], cell = t.y * 16 + t.x;
    if (t.kind === 'crate') crates.push(cell);
    else if (t.kind === 'barrel') barrels.push(cell);
    else fills.push(cell);
  }
  const byNumber = (a, b) => a - b;
  const tuck = state.things[0];
  return (tuck.y * 16 + tuck.x) + '/' + crates.sort(byNumber).join('.') + '/'
    + barrels.sort(byNumber).join('.') + '/' + fills.sort(byNumber).join('.');
}

/**
 * Start a search from a state. It does no work until run(budget) is
 * called, and each call looks at no more than budget states, so the game
 * can spread a long search over many frames without freezing.
 *
 *   search.status   "working", "found", "none" (no way to solve it from
 *                   here) or "toobig" (gave up after limit states)
 *   search.path     when found: the moves, like ["left", "up", "up"]
 *   search.seen     how many different states it has met
 */
export function makeSearch(level, start, limit = 1e9) {
  // Three lists, side by side: state number n was reached from state
  // number cameFrom[n] by the move via[n]. states is also the queue:
  // head is the next one to look at, new ones go on the end.
  const states = [start], cameFrom = [-1], via = [''];
  const visited = new Set([keyOf(start)]);
  let head = 0;

  function pathTo(n) {
    const path = [];
    for (; cameFrom[n] >= 0; n = cameFrom[n]) path.push(via[n]);
    return path.reverse();
  }

  const search = { status: 'working', path: null, seen: 1, run };
  if (isSolved(level, start)) { search.status = 'found'; search.path = []; }

  function run(budget) {
    while (search.status === 'working' && budget-- > 0) {
      if (head >= states.length) { search.status = 'none'; break; }
      if (states.length > limit) { search.status = 'toobig'; break; }
      const from = states[head];
      states[head] = null;                       // finished with it: let the memory go
      for (const dir of DIR_NAMES) {
        const r = step(level, from, dir);
        if (!r) continue;
        const key = keyOf(r.state);
        if (visited.has(key)) continue;          // been here by a path at least as short
        visited.add(key);
        if (isStuck(level, r.state)) continue;   // hopeless: do not explore further
        states.push(r.state);
        cameFrom.push(head);
        via.push(dir);
        if (isSolved(level, r.state)) {
          search.status = 'found';
          search.path = pathTo(states.length - 1);
          break;
        }
      }
      head++;
    }
    search.seen = visited.size;
    return search.status;
  }
  return search;
}

/** Solve a level in one go (for tests and tools; too slow to call from update). */
export function solve(level, start, limit) {
  const search = makeSearch(level, start || level.start, limit);
  while (search.status === 'working') search.run(50000);
  return search;
}
`;

export const LEVELS_FILE = String.raw`
// levels.js: turn level text into data the rules can use.
//
// Levels are written as rows of characters in data/world1.json and its
// friends, so a level can be read (and edited) at a glance:
//
//   "#######",
//   "#@.c.x#",      @ Tuck   c a crate   x a mark   # wall   . floor
//   "#######"
//
// One character can stand for a floor kind AND a thing on it: "C" is a
// crate standing on a mark. data/legend.json says what each character
// means as two characters: the floor, then the thing ("-" for nothing).

import legend from './data/legend.json';
import world1 from './data/world1.json';
import world2 from './data/world2.json';
import world3 from './data/world3.json';
import world4 from './data/world4.json';
import world5 from './data/world5.json';
import world6 from './data/world6.json';

export const WORLDS = [world1, world2, world3, world4, world5, world6];
export const PER_WORLD = 6;
export const LEVEL_COUNT = WORLDS.length * PER_WORLD;

const KINDS = { '@': 'tuck', c: 'crate', b: 'barrel' };

/** The level definition (name, par, rows) for level number n, and its world. */
export function levelDef(n) {
  const world = WORLDS[flr(n / PER_WORLD)];
  return { world, def: world.levels[n % PER_WORLD] };
}

/**
 * Read one level. Gives back
 *   { name, par, w, h, grid, marks, plates, start }
 * grid is one long piece of text, w * h characters, row after row, so the
 * floor at (x, y) is grid[y * w + x]. marks and plates are lists of
 * { x, y }, collected once here so the rules need not hunt for them.
 * start is the first state: where every thing begins.
 */
export function parseLevel(def, key = legend) {
  const h = def.rows.length;
  const w = def.rows.reduce((most, row) => max(most, row.length), 0);
  const level = { name: def.name, par: def.par, w, h, grid: '', marks: [], plates: [], start: null };
  const things = [], blocks = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = def.rows[y][x] || ' ';             // short rows are padded with "outside"
      const means = key.chars[ch];
      if (!means) throw new Error('Level "' + def.name + '" uses "' + ch + '", which is not in data/legend.json');
      const floor = means[0], kind = KINDS[means[1]];
      level.grid += floor;
      if (floor === 'x') level.marks.push({ x, y });
      if (floor === '_') level.plates.push({ x, y });
      if (kind === 'tuck') things.unshift({ kind, x, y });   // Tuck is always thing number 0
      else if (kind) blocks.push({ kind, x, y });
    }
  }
  if (things.length !== 1) throw new Error('Level "' + def.name + '" needs exactly one @');
  level.start = { things: things.concat(blocks), moves: 0 };
  return level;
}
`;

export const HISTORY = String.raw`
// history.js: undo, redo and restart.
//
// There are two classic ways to build undo.
//
//   1. Remember MOVES. Keep a list like "right, right, up" and, to undo,
//      play the last one backwards. It uses very little memory. But every
//      rule needs a matching "un-rule": un-push a crate, un-slide it back
//      across the ice to where it started, lift it out of a hole, shut a
//      door again. Each new mechanic is written twice, and a mistake in
//      the backwards half only shows up as a strange undo much later.
//
//   2. Remember STATES ("snapshots"). Keep the whole state from before
//      every move and, to undo, put it back. Nothing has to be reversed,
//      so any rule you invent is undoable for free. The cost is memory.
//
// This game keeps states. A state here is a dozen small numbers, and
// because rules.js never edits a state (it builds a new one), "keeping
// the old state" costs nothing at all: the list just holds on to it.
// A game with a huge state (a 200 x 200 map that changes) would choose
// the other way, or would store only what changed.
//
// Restart is not special. It is one more move whose result happens to be
// the starting state, so it goes on the same list and undo takes it back.

const MAX = 3000;       // more undo than anyone needs; keeps a very long session small
const past = [];        // states before now, oldest first
const future = [];      // states that were undone, for redo

export function clearHistory() {
  past.length = 0;
  future.length = 0;
}

/** Call with the state you are about to leave, just before a new move. */
export function remember(state) {
  past.push(state);
  if (past.length > MAX) past.shift();
  future.length = 0;    // a new move forgets the undone ones: there is nothing to "redo" any more
}

/** Step back. Give it the current state; it returns the one before, or null if there is none. */
export function undo(current) {
  if (past.length === 0) return null;
  future.push(current);
  return past.pop();
}

/** Step forward again after an undo. */
export function redo(current) {
  if (future.length === 0) return null;
  past.push(current);
  return future.pop();
}

export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;
`;

export const PROGRESS = String.raw`
// progress.js: what the player has solved, kept between visits.
//
// Only one small thing is saved: the fewest moves used on each level.
// Everything else (medals, which levels are open, how many are done) is
// worked out from that when it is needed. Saving less means there is
// less that can go out of step.

import { WORLDS, PER_WORLD, LEVEL_COUNT, levelDef } from './levels.js';

const KEY = 'progress';
const OPEN_NEXT_WORLD = 4;      // solve this many levels of a world to open the next one

const best = {};               // level number -> fewest moves, for solved levels only

export function loadProgress() {
  for (const k in best) delete best[k];
  const saved = load(KEY, null);
  if (saved && typeof saved === 'object') for (const k in saved) best[k] = saved[k];
}

/** The fewest moves used on level n, or undefined if it is not solved yet. */
export const bestOf = (n) => best[n];

/** Record a solve. Returns true if it is a new best for that level. */
export function recordSolve(n, moves) {
  if (best[n] !== undefined && best[n] <= moves) return false;
  best[n] = moves;
  save(KEY, best);
  return true;
}

export function wipeProgress() {
  for (const k in best) delete best[k];
  save(KEY, null);
}

/**
 * The medal for a number of moves: 3 gold (as few as possible),
 * 2 silver (close), 1 bronze (solved), 0 not solved.
 */
export function medalFor(moves, par) {
  if (moves === undefined || moves === null) return 0;
  if (moves <= par) return 3;
  if (moves <= par + max(2, ceil(par * 0.2))) return 2;
  return 1;
}

export const medalOf = (n) => medalFor(best[n], levelDef(n).def.par);

/** How many levels of world w are solved. */
export function solvedIn(w) {
  let count = 0;
  for (let i = 0; i < PER_WORLD; i++) if (best[w * PER_WORLD + i] !== undefined) count++;
  return count;
}

export function solvedTotal() {
  let count = 0;
  for (let w = 0; w < WORLDS.length; w++) count += solvedIn(w);
  return count;
}

export const worldOpen = (w) => w === 0 || solvedIn(w - 1) >= OPEN_NEXT_WORLD;

/** A level is open if it is solved, or if it is the first unsolved one of an open world. */
export function levelOpen(n) {
  const w = flr(n / PER_WORLD), i = n % PER_WORLD;
  if (!worldOpen(w)) return false;
  return i === 0 || best[n] !== undefined || best[n - 1] !== undefined;
}

/** The level to offer first: the earliest open one that is not solved yet. */
export function firstUnsolved() {
  for (let n = 0; n < LEVEL_COUNT; n++) if (best[n] === undefined && levelOpen(n)) return n;
  return 0;
}

export const OPEN_AT = OPEN_NEXT_WORLD;
`;
