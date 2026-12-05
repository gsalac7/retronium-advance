# Patterns for fast, readable console games

Each pattern is written as game code for this console: console API names (`flr`, `clamp`, `spr`,
`frame`...) used as plain functions, small files with a header comment, state in plain top-level
objects so live editing keeps it. None of them use backticks or `${`, so they can be pasted straight
into an example's `String.raw` file. Where an example already does it, the source is named so you can
read the full, commented version.

Contents: object pool (two kinds) - struct-of-arrays particles - uniform spatial grid - BFS flow field -
ring buffer - fixed-point - state machine - seeded random - tile walls for fast movers - time-slicing -
dirty flags - your own fixed timestep.

---

## Object pool: swap-remove (dense)

Use for things that churn many times a second (bullets, shots, sparks). Every object is made once with
every field set, so they all share one hidden class. Live items are always `items[0 .. live-1]`, so
loops touch only live ones. From `skyfire-code-core.js:144-196`.

```js
// pool.js: make every object once, then reuse.
export function makePool(size, make) {
  const items = [];
  for (let i = 0; i < size; i++) items.push(make());
  const pool = {
    items, size, live: 0, dropped: 0,
    spawn() {
      if (pool.live >= size) { pool.dropped++; return null; }   // the hard top is also the budget
      return items[pool.live++];
    },
    // swap the dead one with the last live one: O(1), order changes
    kill(i) {
      const last = --pool.live, o = items[i];
      items[i] = items[last];
      items[last] = o;
    },
    clear() { pool.live = 0; },
  };
  return pool;
}
```

```js
// bullets.js
import { makePool } from './pool.js';
// every field, in the same order, even the ones only some bullets use
export const bullets = makePool(400, () => ({ x: 0, y: 0, vx: 0, vy: 0, kind: 0, age: 0 }));

export function shoot(x, y, ang, spd, kind) {
  const b = bullets.spawn();
  if (!b) return;                  // full: drop it (watch bullets.dropped while tuning)
  b.x = x; b.y = y; b.vx = cos(ang) * spd; b.vy = sin(ang) * spd; b.kind = kind; b.age = 0;   // set EVERY field
}

export function updateBullets() {
  const it = bullets.items;
  for (let i = bullets.live - 1; i >= 0; i--) {   // backwards: the item swapped into i already moved
    const b = it[i];
    b.x += b.vx; b.y += b.vy; b.age++;
    if (b.x < -8 || b.x > W + 8 || b.y < -8 || b.y > H + 8) bullets.kill(i);
  }
}

export function drawBullets() {
  const it = bullets.items;
  for (let i = 0; i < bullets.live; i++) spr(40 + it[i].kind, it[i].x - 4, it[i].y - 4);
}
```

**Free-list variant** (`garrison-code-core.js:150-190`): objects carry an `on` flag and a `spare` stack
holds the free ones. Handles keep pointing at the same object (handy when other things hold a reference,
like a tower's target), at the price of iterating everything and checking `on`. Rule for both: `spawn()`
hands back an object with old values in it, so set every field.

---

## Struct-of-arrays particles

Worth it past a few thousand particles, or when you want zero objects at all. Typed arrays live inside a
plain object so a live edit keeps them (a bare `const xs = new Float32Array(...)` would start fresh).

```js
// sparks.js: up to 2048 sparks as columns of numbers.
const MAX = 2048;
export const sparks = {
  n: 0,
  x: new Float32Array(MAX), y: new Float32Array(MAX),
  vx: new Float32Array(MAX), vy: new Float32Array(MAX),
  life: new Uint8Array(MAX), col: new Uint8Array(MAX),
};

export function spark(x, y, vx, vy, life, col) {
  const s = sparks;
  if (s.n >= MAX) return;
  const i = s.n++;
  s.x[i] = x; s.y[i] = y; s.vx[i] = vx; s.vy[i] = vy; s.life[i] = life; s.col[i] = col;
}

export function updateSparks() {
  const s = sparks;
  for (let i = s.n - 1; i >= 0; i--) {
    s.vy[i] += 0.05;
    s.x[i] += s.vx[i]; s.y[i] += s.vy[i];
    if (--s.life[i] === 0) {               // swap-remove: copy the last one into slot i
      const j = --s.n;
      s.x[i] = s.x[j]; s.y[i] = s.y[j]; s.vx[i] = s.vx[j]; s.vy[i] = s.vy[j];
      s.life[i] = s.life[j]; s.col[i] = s.col[j];
    }
  }
}

export function drawSparks() {
  const s = sparks;
  for (let i = 0; i < s.n; i++) pset(s.x[i], s.y[i], s.col[i]);
}
```

Pick the narrowest type that fits: `Uint8Array` wraps silently at 256, `Int16Array` at +-32,768.

---

## Uniform spatial grid (broad phase), allocation-free

The simplest grid is an array of arrays emptied each tick (`terrarium-code-mind.js:104-151`), fine for
dozens to hundreds of things. This version keeps the buckets as linked lists in two typed arrays, so
rebuilding allocates nothing however many things there are. Things are referred to by their index in a
pool.

```js
// grid.js: "who is near me?" in a few buckets instead of every pair.
const CELL = 32;                                   // about the size of the biggest thing
const GW = Math.ceil(480 / CELL), GH = Math.ceil(320 / CELL);   // the world in buckets
export const grid = {
  head: new Int16Array(GW * GH),                   // first thing in each bucket, -1 = empty
  next: new Int16Array(1024),                      // the thing after this one in its bucket
};

// Call once per tick, after things moved. items[0..n) each have x, y.
export function rebuild(items, n) {
  grid.head.fill(-1);
  for (let i = 0; i < n; i++) {
    const bx = clamp(flr(items[i].x / CELL), 0, GW - 1), by = clamp(flr(items[i].y / CELL), 0, GH - 1);
    const b = bx + by * GW;
    grid.next[i] = grid.head[b];
    grid.head[b] = i;
  }
}

// Call visit(i) for every thing whose bucket touches the box around (x, y) with radius r.
// The caller does the exact test (narrow phase). visit is a named function made once,
// not an arrow made per call, so this allocates nothing.
export function query(x, y, r, visit) {
  const x0 = max(0, flr((x - r) / CELL)), x1 = min(GW - 1, flr((x + r) / CELL));
  const y0 = max(0, flr((y - r) / CELL)), y1 = min(GH - 1, flr((y + r) / CELL));
  for (let by = y0; by <= y1; by++) {
    for (let bx = x0; bx <= x1; bx++) {
      for (let i = grid.head[bx + by * GW]; i !== -1; i = grid.next[i]) visit(i);
    }
  }
}
```

```js
// shots vs enemies: broad phase from the grid, narrow phase by circle distance
import { rebuild, query } from './grid.js';
let shot = null;                         // the shot being tested (avoids a closure per shot)

function hitIfClose(i) {
  const e = enemies.items[i];
  const dx = e.x - shot.x, dy = e.y - shot.y, r = e.r + 2;
  if (shot.alive && dx * dx + dy * dy < r * r) { e.hp -= shot.dmg; shot.alive = false; }
}

export function collideShots() {
  rebuild(enemies.items, enemies.live);
  for (let k = 0; k < shots.live; k++) {
    shot = shots.items[k];
    query(shot.x, shot.y, 16, hitIfClose);
  }
}
```

When one side is a single thing (bullets vs the player), skip the grid: n cheap tests beat building it.
Make `next` at least as long as the pool. Call `rebuild` before every query pass, so stale links from
last tick never matter (and a live edit that resizes the buckets is harmless).

---

## BFS flow field (many walkers, one goal)

One flood from the goal gives every cell its distance, and from that a "next cell" arrow. Any number of
walkers follow it for one lookup. Re-flood only when walls change. From `garrison-code-core.js:280-366`.

```js
// path.js
import { COLS, ROWS } from './state.js';
const N = COLS * ROWS;
export const field = {
  dist: new Int16Array(N),      // steps to the goal; -1 = cannot get there
  next: new Int16Array(N),      // the cell to step to; -1 = nowhere
  version: 0,                   // bumps every re-flood, so others can cache against it
};
const queue = new Int16Array(N);   // scratch, reused by every flood (a bare const is fine: losing it is harmless)

export function flood(goal, walkable) {
  const dist = field.dist;
  dist.fill(-1);
  let head = 0, tail = 0;
  dist[goal] = 0;
  queue[tail++] = goal;
  while (head < tail) {
    const here = queue[head++], x = here % COLS;
    // four neighbours written out: no array of steps, no wrap-around at the row ends
    if (x < COLS - 1) visit(here, here + 1, walkable);
    if (x > 0) visit(here, here - 1, walkable);
    if (here + COLS < N) visit(here, here + COLS, walkable);
    if (here - COLS >= 0) visit(here, here - COLS, walkable);
  }
  // arrows: step to any neighbour one closer
  for (let i = 0; i < N; i++) {
    field.next[i] = -1;
    const d = dist[i];
    if (d <= 0) continue;
    const x = i % COLS;
    if (x < COLS - 1 && dist[i + 1] === d - 1) field.next[i] = i + 1;
    else if (x > 0 && dist[i - 1] === d - 1) field.next[i] = i - 1;
    else if (i + COLS < N && dist[i + COLS] === d - 1) field.next[i] = i + COLS;
    else if (i - COLS >= 0 && dist[i - COLS] === d - 1) field.next[i] = i - COLS;
  }
  field.version++;

  function visit(from, to, ok) {
    if (field.dist[to] >= 0 || !ok(to)) return;
    field.dist[to] = field.dist[from] + 1;
    queue[tail++] = to;
  }
}
```

The inner `visit` is a closure made once per flood, not per cell: that is fine. If profiling shows the
`walkable` callback hot, pass a `Uint8Array` of walkable cells instead of a function. Several goals?
Keep one field per destination in a small cache keyed by goal cell (Moffhollow's `sim/paths.js`).

---

## Ring buffer

Fixed-size history without shifting arrays: input buffering, trails, recent positions for a snake or a
follower, a log of the last N events. Writes overwrite the oldest.

```js
// trail.js: the last 32 positions of the hero, for a ghost trail or a follower.
const LEN = 32;                                // a power of two lets "& (LEN - 1)" wrap
export const trail = { x: new Int16Array(LEN), y: new Int16Array(LEN), head: 0, count: 0 };

export function remember(x, y) {
  trail.x[trail.head] = x;
  trail.y[trail.head] = y;
  trail.head = (trail.head + 1) & (LEN - 1);
  if (trail.count < LEN) trail.count++;
}

// k = 0 is the newest, k = count - 1 the oldest
export function trailX(k) { return trail.x[(trail.head - 1 - k) & (LEN - 1)]; }
export function trailY(k) { return trail.y[(trail.head - 1 - k) & (LEN - 1)]; }
```

An input buffer is the same thing holding the frame number each button was pressed:
`pressedAt.a = frame()` in update, then `frame() - pressedAt.a <= 6` counts a jump pressed a few frames
before landing.

---

## Fixed-point positions

For determinism (replays, lock-step, "same on every machine") store sub-pixel positions as whole numbers.
16-bit consoles used 1/16 or 1/256 of a pixel. JS numbers are doubles, so this is not faster; it is exact.

```js
// fixed.js: positions in 1/16 of a pixel.
export const FP = 16;
export const toFP = (px) => round(px * FP);
export const toPx = (v) => v >> 4;            // floor for whole numbers, negatives too

// hero.x, hero.vx are in 1/16 px; gravity 6/16 px per frame per frame
hero.vy = min(hero.vy + 6, 4 * FP);
hero.y += hero.vy;
spr(1, toPx(hero.x), toPx(hero.y));
```

Keep every value that feeds the simulation an integer (`>> 4`, `| 0`, `Math.imul` for products that may
overflow 32 bits) and use a seeded RNG, or the replay drifts.

---

## State machine with named states (hot-reload friendly)

Store the state as a *name* plus a timer; look the behaviour up in a table each frame. A live edit
replaces the table's functions, and every creature picks up the new code at once. Storing
`e.think = () => ...` would keep the old code forever. One shape for all creatures also keeps calls
monomorphic. Hollowlight's eleven creatures and homestead's crops follow this idea.

```js
// bat.js
const BAT = {
  idle(e)   { if (near(e, 64)) go(e, 'warn'); },
  warn(e)   { if (e.t > 20) go(e, 'dive'); },                       // telegraph before attacking
  dive(e)   { e.x += e.vx; e.y += e.vy; if (e.t > 40) go(e, 'rest'); },
  rest(e)   { if (e.t > 60) go(e, 'idle'); },
};

function go(e, state) {
  e.state = state;
  e.t = 0;
  if (state === 'dive') aim(e, 2);                 // what happens on entering a state
}

export function updateBat(e) {
  e.t++;
  BAT[e.state](e);
}
```

---

## Seeded random numbers

`rnd()` cannot be seeded. For replays, tests, seeded floors and repeatable benchmarks use your own. A
small fast generator (mulberry32) and a stateless hash (`homestead-code-core.js:120-163`) cover most needs.

```js
// rng.js
export const rng = { s: 1 };
export function seed(n) { rng.s = n | 0; }
export function rand() {                       // 0 <= r < 1, same sequence for the same seed
  let t = (rng.s = (rng.s + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randi = (n) => flr(rand() * n);
```

Keep it in an object (`rng.s`) so a live edit keeps the sequence where it was.

---

## Tile walls for fast movers

`move()` is right for the hero (pixel-perfect sliding). For hundreds of bullets, ask one tile per frame:

```js
// walls.js: is the tile under this pixel a wall? (flag 0, layer 1 only)
export function wallAt(x, y) {
  return fget(mget(x >> 3, y >> 3, 1), 0);   // x, y whole, non-negative pixels; mget gives 0 outside the map
}
// in updateBullets: if (wallAt(b.x | 0, b.y | 0)) bullets.kill(i);
```

For lots of lookups on a map that does not change, copy the flags once into a `Uint8Array` of walls
(rebuild it when you `mset`) and index it directly. A bullet faster than 8 px per frame can jump a wall:
step it in two halves or use a swept test (Winterspark's `physics.js`, `ricochet-code-core.js:329`).

---

## Time-slicing

Spread work that need not finish this frame across frames.

```js
// a rolling cursor: 64 cells of the world per tick (terrarium-code-world.js:439-470)
const SLICE = 64;
export function growPlants() {
  for (let k = 0; k < SLICE; k++) {
    const c = world.cursor;
    world.cursor = (world.cursor + 1) % NCELL;
    growCell(c);
  }
}

// a phase: each creature thinks every 8th frame, an eighth of them per frame
for (let i = 0; i < mobs.live; i++) {
  const m = mobs.items[i];
  if ((i & 7) === (frame() & 7)) think(m);   // choose a goal (slow)
  steer(m);                                  // follow it (cheap, every frame)
}
```

For a big one-off job (an AI turn, generating a floor), make it a step function that does one unit of
work per call and call it from `update` until it says it is done (Reedmarch's `aiStep`,
`skirmish-code-ai.js:186`). The screen keeps animating and the tests can still call it in a tight loop.

---

## Dirty flags and versions

```js
// Recompute only when an input changed. A version number is a dirty flag many readers can share.
export const towers = { list: [], version: 0 };
export function build(cell) { /* ... */ towers.version++; }

const cache = { version: -1, threat: new Uint8Array(N) };
export function threatMap() {
  if (cache.version !== towers.version) {
    cache.version = towers.version;
    computeThreat(cache.threat);          // the slow part, now once per change
  }
  return cache.threat;
}
```

The same shape caches wrapped text (`key = text + width`), palette tints (homestead's light key) and
"what if" previews (garrison's `tryBlock`).

---

## Your own fixed timestep (slow motion, hit-stop, fast-forward)

The console already runs `update` at 60 Hz. Add an accumulator only when the world should run at a
different rate from the screen. From `ricochet-code-core.js:218-275`.

```js
// clock.js
export const clock = { acc: 0, scale: 1, freeze: 0, alpha: 1 };

// call once per frame with the function that moves the world one tick
export function advance(tick) {
  if (clock.freeze > 0) { clock.freeze--; return; }     // hit-stop
  clock.acc += clock.scale;                              // 0.5 = slow motion, 4 = fast-forward
  let n = 0;
  while (clock.acc > 0 && n < 4) { tick(); clock.acc -= 1; n++; }   // never more than 4 a frame
  clock.alpha = clamp(1 + clock.acc, 0, 1);              // draw between the last two ticks
}
export const between = (before, now) => before + (now - before) * clock.alpha;
```

Read the player's buttons every frame, outside `tick`, so slow motion slows the world but never the hands.
