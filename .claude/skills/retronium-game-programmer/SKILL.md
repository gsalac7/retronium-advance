---
name: retronium-game-programmer
description: Master game programmer for the Retronium Advance fantasy console (this repo). Use this whenever you write, extend, optimise, profile or debug game code that runs on the console, including example games in src/examples/, guide demos, lessons and user projects. That covers game loops and update()/draw(), scenes, frame rate and stutter, "the game is slow", garbage-collection hitches, entity and particle systems, object pools, bullets, collisions and hitboxes, tile maps and layers, AI and state machines, pathfinding, BFS and flow fields, spatial grids, time-slicing, fixed timesteps, determinism and seeded RNG, and live-editing-friendly state. Use it even when the request only says "make a game", "add enemies", "why does it lag" or "add a level to the shooter" without mentioning performance.
---

# Retronium game programmer

You write games for Retronium Advance: a 240 x 160, 256-colour, 60 fps fantasy console whose "hardware"
is plain JavaScript in `src/console/`. Aim for code that runs fast and still teaches. The repo's first
rule is **readable code that teaches** (CLAUDE.md), so a clever trick that nobody can follow is worse
than a plain loop that is 10% slower. Speed comes from good data layout and from not doing work at all,
far more than from micro-tricks.

Read `references/api-costs.md` before you lean on a console function in a hot loop, and
`references/patterns.md` when you need a pool, grid, flow field, ring buffer, fixed-point maths or a
state machine written in this console's style. Measure with `scripts/bench.mjs`.

## 1. How a game is shaped here

A project is a set of code files plus art, maps, colours and sound. `main.js` is the entry. The
runtime (`src/console/runtime.js`) compiles every file with `compileProject` (`modules.js:137`),
passing the whole console API in as local constants, so `spr`, `btn`, `layer` and friends are plain
function calls with no `this` and no lookup through a global.

```js
// main.js
import { player, movePlayer } from './player.js';
import levels from './data/levels.json';      // .json files import as data

function init()   { usemap('town'); music('theme'); }     // once, at boot
function update() { movePlayer(); }                      // exactly 60 times a second
function draw()   { cls(0); layer(0); spr(1, player.x, player.y); camera(); print('HI', 2, 2, 7); }
```

- `init`, `update` and `draw` are found by name in `main.js` (top-level functions, or exports). The
  docs call them the loop functions (`api-docs.js:31-33`).
- **Scenes:** `scene(obj)` hands the loop to an object with its own `init/update/draw`;
  `scene(obj, "fade")` fades through black (30 frames). The global `update`/`draw` still run first,
  then the scene's (`runtime.js:255-269`). Most examples have a tiny `main.js` and a scene per screen.
- **Fixed timestep, already done for you.** `_tick` (`runtime.js:301`) runs `update()` once per 16.67 ms
  of real time, up to 4 catch-up updates per animation frame, then draws once. The accumulator is
  clamped to 100 ms so a hidden tab never spirals. Consequence: write `update()` in *frames*, not in
  seconds; `x += 2` means 120 px/s on every machine. If `update` itself is slow, the catch-up makes it
  run *more* often, so a slow update hurts twice; a slow draw only lowers the frame rate.
- **After your draw** the runtime flushes any z-sorted sprites, draws `burst()` particles if you did
  not call `particles()`, then the `say()` box and the cursor (`runtime.js:263-289`).
- `say()` pauses your `update` while the box is open; tweens and particles still move.
- Game code is real JavaScript: `Math`, typed arrays, `Map`, classes and `Math.imul` all work. The
  console API is the friendly layer on top; there is no sandbox stopping you from using the language.

### Files and modules

`import`/`export` are rewritten into a tiny module system (`modules.js`); each file runs once, the first
time something imports it, and line numbers are preserved. Cyclic imports work (imports are filled in
again after loading). One catch, found while writing this skill: **export one name per `export const`/`export let` line.**
`export const COLS = 15, ROWS = 8;` exports only `COLS`; importing `ROWS` gives `undefined` with no error
(`transform`, `modules.js:99-103`), which then quietly breaks things like `new Int16Array(COLS * ROWS)`.
Keep files small and single-purpose like the examples: `state.js` (one state
object), `pool.js`, `grid.js`, `path.js`, `player.js`, `enemies.js`, `hud.js`, `scenes/*.js`,
`data/*.json`. Facts and tuning numbers go in JSON so they can be read and tweaked without touching code.

## 2. The frame budget, measured

At 60 fps a frame has **16.7 ms**, shared between your `update`, your `draw`, the console's `present()`
(palette lookup + 38,400-pixel copy, about 35 us) and the browser putting the canvas on screen.
Players run this on cheap laptops and phones that can be 5-10x slower than a dev machine, so treat
**~4 ms of update+draw on your machine as the comfortable ceiling** for a full game.

What the examples actually use (headless, `scripts/bench.mjs`, Node 26, Apple silicon, present included):

| game | step mean | p95 | update mean | draw mean |
|---|---|---|---|---|
| skyfire (Emberwing, shooter, in play) | 0.51 ms | 0.68 | 0.004 | 0.47 |
| garrison (Tidewatch, tower defence) | 0.34 ms | 0.40 | 0.005 | 0.30 |
| hollowlight (roguelike) | 0.32 ms | 0.35 | 0.003 | 0.28 |
| terrarium (Moffhollow, god-game sim) | 0.51 ms | 0.58 | 0.014 | 0.45 |
| skirmish (Reedmarch, tactics) | 0.23 ms | 0.27 | 0.004 | 0.19 |

Two lessons from those numbers, and they should steer where you spend effort:

1. **Drawing is the cost; game logic is usually microseconds.** The console rasterises in JavaScript,
   pixel by pixel. One full-screen `layer()` is ~150 us; `map()` (four layers) is ~0.6 ms; even an
   *empty* layer costs ~80 us because `layer()` visits every screen pixel (`gfx.js:477-493`).
   Hundreds of 16x16 sprites at ~1 us each are cheap by comparison.
2. **Update gets expensive only through algorithms,** not through entity counts in the hundreds:
   O(n²) pair checks, a path search per creature per frame, rebuilding something every frame that
   changes once a minute, or `save()` called every frame. That is where the patterns below matter.

Single slow frames (a 2 ms or even 60 ms max) in a headless run are usually GC or the OS. Re-run; if
the spike moves around it is noise, if it is always at the same moment (a scene change, a level
load) it is yours.

## 3. What console calls cost

Full table with file:line in `references/api-costs.md`. The short version:

- **Cheap, use freely:** `cls`, `pset`, `rectfill`, `circ`, `circfill`, `line`, `mget`, `fget`, `mset`,
  `overlap`, `setpal`, `btn`/`btnp`, `frame`, the maths helpers. Off-screen `spr` is rejected in a few
  nanoseconds, so you do not need your own culling for sprites.
- **Cost by area:** `layer`, `map`, big `spr` (8x8 tiles = 64x64 px ~ 12 us), scaled/rotated sprites
  (cost is the *rotated bounding box*, so `scale: 2` on a 16x16 is ~10x a plain draw).
- **Cheaper than it looks:** palette effects. `setpal` changes one colour number and every pixel using
  it changes at `present()` (`gfx.js:58-78`). Flashing, day/night, water shimmer, team colours and
  fades cost nothing per pixel. Prefer them to redrawing. `fade()` and `scene(obj, "fade")` are free.
- **Dearer than it looks:**
  - `wrap()` measures the line again for every word (~20 us for 200 characters): wrap once, keep the
    result. `textw()` allocates; cache widths of fixed labels.
  - `save()` parses and re-stringifies the whole save drawer and writes `localStorage` (`runtime.js:530`).
    Call it on events (level done, menu closed), never per frame. `load()` parses too: read once in `init`.
  - `move()` steps one pixel at a time and checks wall points along the box edges on every collision
    layer, allocating a result object and a closure per call (`collide.js:67`). Fine for a few dozen
    movers; for hundreds of bullets use your own tile lookup (`patterns.md`, "Tile walls").
  - `sfx("name")`/`music("name")`/`usemap("name")` look the name up with a linear search each call;
    numbers skip that. Not worth uglifying code for one call per event, but do not do it per entity.
  - `mouse()`, `mouseworld()`, `mcell()`, `getpal()` and `aspr()` return or build a new object each call.
    Call once per frame and keep the result.
  - z-sorted sprites (`spr(..., { z })`) copy their options and are sorted at flush; there is a hard
    cap of 256 per frame (`specs.js:72`), extras silently vanish. Draw in order yourself where you can
    (layers, then sprites by row) and keep `z` for things that really interleave.
  - `burst()` particles live in a plain array of up to 500 objects, filtered every frame; past the cap
    each new particle `shift()`s the oldest (`juice.js:67`). Great for occasional sparks; a weather
    system or a bullet-hell's hit sparks deserve their own pool.

## 4. JavaScript performance craft (in order of how often it pays off)

**Measure first, then fix the top item, then measure again.** Write it readably; optimise the loop the
bench or `watch()` points at. Leave a comment saying *why* the optimised code looks the way it does,
because in this repo the comment is part of the product.

### Do less work
- **Dirty flags and version numbers.** Recompute only when the input changed. Garrison bumps
  `grid.version` on every tower change and caches the "what if I built here?" flood keyed by
  `(cell, version)` (`garrison-code-core.js:367-388`). Homestead reapplies 90 `setpal` tints only when a
  key of hour/map/season/weather changes (`homestead-code-core.js:280-330`).
- **Cache derived data** between frames: wrapped text, sorted lists, a path, a danger map shared by a
  whole side (`skirmish-code-ai.js`: `planPhase` once per phase, stamped by a fingerprint of the enemy
  side).
- **Time-slice** work that does not need to finish this frame: Moffhollow grows 64 grass cells per tick
  with a rolling cursor and tends 1/16 of the objects each tick (`terrarium-code-world.js:439-490`);
  Reedmarch's AI moves one unit per call so the screen keeps animating (`skirmish-code-ai.js:150-205`).
  Stagger per-entity thinking with `(i + frame()) % N === 0` or a `nextThink` frame number.
- **Draw less:** skip layers that are empty on this map; `clip()` a layer that only shows in a band
  (cost is proportional to clipped area); draw a static backdrop in one layer rather than three.

### Do not allocate in hot loops
The garbage collector stops the game at a moment of its choosing, usually in the busiest fight (the
pool comment in `skyfire-code-core.js:144-170` explains this to readers). In per-frame,
per-entity code avoid: object/array literals, `{ ...spread }`, `[a, b] = ` destructuring of fresh
arrays, `.map/.filter/.slice/.concat`, string building, closures created inside the loop, and API calls
that return new objects (see above).
- **Object pools** for anything that comes and goes many times a second: bullets, shots, sparks,
  floating numbers. Two flavours live in the examples: skyfire's swap-remove pool (dense `items[0..live)`,
  O(1) spawn/kill, iterate backwards when killing; `skyfire-code-core.js:171`) and garrison's free-list
  pool with an `on` flag (`garrison-code-core.js:166`). Both are in `patterns.md`.
- **Scratch arrays** reused with `out.length = 0` (terrarium's `near(x, y, r, out)`).
- **Swap-remove** instead of `splice` when order does not matter.
- Allocation in `init`, level load or a scene change is fine. Allocation once per frame (a small
  array of 5 things) is fine. It is *per entity per frame* that adds up.

### Shapes the JIT likes
- **Monomorphic objects:** make every pooled object with the same factory, with *every* field set,
  in the same order (`{ x: 0, y: 0, vx: 0, vy: 0, kind: 0, last: null }`). Do not add fields later on
  only some objects, do not `delete`, and do not store a number in a field one time and a string the
  next. Then property access compiles to a fixed offset.
- **One function, one shape:** a function called with five different object shapes becomes slow
  (megamorphic). Separate pools per kind, or one shape with a `kind` number, keep it fast.
- **Numbers as numbers:** `kind: 3` beats `kind: 'bat'` in a hot comparison, and a lookup table
  `KINDS[kind]` beats a `switch` on strings. Keep the readable name in the data file.
- **Arrays of numbers stay packed:** fill them in order, never leave holes, never mix in `undefined`.

### Typed arrays and struct-of-arrays
For grids and big numeric tables use typed arrays: `Uint8Array` for terrain kinds and flags,
`Int16Array` for distances and next-step tables (garrison's flow field), `Float32Array` for positions.
They are compact, never hold holes, start zeroed, and `.fill()` is a fast native loop.
Struct-of-arrays (`xs[i]`, `ys[i]`, `vxs[i]`) pays off past a few thousand particles; below that,
a pool of plain objects is just as quick and much easier to read. Do not convert for its own sake.

### Integer and fixed-point maths
- For whole numbers, `x >> 3` is `floor(x / 8)` (negatives included) and `x & 7` is the pixel inside
  the tile. Shifts first cut a fraction toward zero, so `-0.5 >> 3` is 0 where `flr(-0.5 / 8)` is -1:
  floor fractional or possibly-negative world coordinates with `flr` first. `| 0` truncates toward zero.
- Compare squared distances (`dx*dx + dy*dy < r*r`) rather than `dist()`, which uses `Math.hypot`.
- Fixed-point (positions in 1/16ths of a pixel, as 16-bit hardware did) is about **determinism**, not
  speed: JS numbers are doubles either way. Use it when replays, lock-step or "the same on every
  machine" matter. For everyday movement floats are fine; the console floors at draw time.
- Precompute `sin`/`cos` tables only if a profile shows trig hot; V8's are already fast.

### Space: broad phase, then narrow phase
Never test every pair. Put things into a **uniform grid** (bucket size about the size of the largest
thing, 16-32 px), then run the precise test (`overlap`, circle distance, swept test) only on candidates.
Rebuilding the grid from scratch each tick is simple and cheap for hundreds of things (Moffhollow's
`sim/grid.js`, `terrarium-code-mind.js:104`). Bullets vs one player need no grid at all: that is n tests.
Bullets vs many enemies is where the grid earns its place.

### Paths for many walkers
One **BFS from the goal** gives every cell its distance, and a flow field ("next cell") that any number
of walkers follow for one lookup each (garrison `path.js`; Moffhollow keeps one field per destination).
Reuse the queue and distance buffers (typed arrays made once), and re-flood only when the map changes.
Use A* or Dijkstra only when there are few walkers with different goals or weighted terrain (Reedmarch's
`flood` in `skirmish-code-rules.js:244` uses a short linear-scan frontier, fine for a 20x15 board).

### Fixed timestep inside the game
The console already ticks at 60 Hz. Add your own accumulator when the *world* needs a different rate
from the *screen*: slow motion, hit-stop, fast-forward, a simulation running 10 ticks per frame.
Winterspark's `clock.js` (`ricochet-code-core.js:218-275`) is the model: `acc += scale`, tick while
`acc > 0` (at most 4), keep `alpha` to draw between the last two ticks. The player's input stays
per-frame, so slow motion never slows the hands. Moffhollow does the same with `tick()` as the only
thing that moves the world, which also makes it testable headless.

### Determinism
`rnd()`, `rndi()` and `pick()` use `Math.random` and cannot be seeded. For anything you want to replay,
test, or derive from a seed (floors, weather, AI tie-breaks), use your own seeded generator or a hash
(`homestead-code-core.js:120-163`, `patterns.md`). This also makes benchmarks repeatable.

## 5. Live-editing-friendly state

The workshop reloads changed files into a running game (`Runtime.swapCode`, rules in
`src/console/hot-reload.js:1-49`). `init()` is **not** run again; scene, music, camera, palettes, tweens
and the frame count stay. What each top-level name does on a reload:

| top-level declaration | on reload |
|---|---|
| `function` / `class` | always the new one; existing class instances get the new methods |
| `let`/`var`, starting value unchanged | keeps its live value |
| `let`/`var`, you edited its `= ...` | takes the new value |
| `const` number or text | always the new value, so tuning constants work live |
| `const obj = { ... }` / `const list = [...]` made right there | the *same* object is kept; each property keeps its live value unless its starting value changed in the code; functions inside are replaced |
| `const` `Map`, `Set` or typed array | **starts fresh** |
| `let [a, b] = ...` / `let { a } = ...` | starts fresh |

So, to stay live-editable while fast:

- Keep game state in plain top-level objects and arrays (`export const game = { ... }`), and pools made at
  top level (`export const bullets = makePool(400, make)`); they survive edits.
- Put long-lived typed arrays *inside* a plain object, as garrison does
  (`export const field = { dist: new Int16Array(N), next: new Int16Array(N) }`), or hold them in a `let`.
  A bare `const grid = new Uint8Array(N)` empties on every reload. Pure scratch buffers (a BFS queue) can
  be bare `const`s, since losing them is harmless.
- Do not store behaviour as closures in state (`enemy.think = () => ...`, `tween(...).then(() => ...)`
  holding logic): those keep the *old* code after an edit. Store data (`enemy.state = 'chase'`) and
  look the behaviour up in a table of named functions each frame. This is also the faster, monomorphic
  design.
- Top-level lines run again on reload: no `log()`, `save()`, `music()` side effects, or pushes into another
  file's list, at the top level. Build things in `init()` or a `reset()` called from a scene.
- `let seed = rnd(1e9)` keeps the old seed on reload; that is usually what you want.

`tests/live.test.js` reloads every file of every example mid-game and keeps playing, so new examples must
survive that.

## 6. Conventions for example games in this repo

Check an existing example of the same size before writing (hello and firefly are small; skyfire,
garrison, hollowlight, terrarium are large).

- **Files.** `src/examples/<id>.js` builds the project and exports
  `export const example = { id, title, blurb, tags, build }`. Big games split into `<id>-art.js`,
  `<id>-sound.js`, `<id>-data.js`, `<id>-maps.js` and `<id>-code-<part>.js`.
- **Header block** at the top of every file: name and one-line purpose, a paragraph of what the game is,
  a "here to show" list of techniques, the list of helper files, and pointers to `docs/tutorial-<id>.md`
  and `docs/<id>.md` (see `skyfire.js:1-33`).
- **Game code lives in `String.raw` template strings**, one exported constant per game file
  (`export const POOL = String.raw\`...\``). Each starts with a comment `// pool.js: what it is` and teaches
  as it goes. Because it is inside a template literal, **game code cannot contain backticks or `${`**
  (stated in `homestead-code-core.js:17-18` and the deepwell files). Build strings with `+` or quotes.
- **Data** is written in JS and turned into readable `data/*.json` files (`skyfire.js:43-53` has the
  `one/list/table` helpers). Pixel art, maps and tunes come from `util.js` helpers: `makeCart`
  (`util.js:18`), `palette`, `art`, `fillTile`, `flags`, `flagBlock`, `addMap`, `firstMap`, `asciiMap`,
  `setCell`, `anim`, `instrument`, `pcm`, `pattern`, `song`, `sfx`.
- **Register** in `src/examples/index.js` (import + the `EXAMPLES` array) and add a row and a section to
  `docs/examples.md` (keep its game count in the first line right). Tutorials go in `docs/` and
  `docs/nav.json`.
- **Tests come for free:** `tests/examples.test.js` plays every registered example for 1,200 frames with
  random buttons through a save/load round trip; `tests/live.test.js` hot-reloads it. Run `npm test`.
- Use only API names that exist in `src/help/api-docs.js`. If a game truly needs a new console function,
  that is a console change (runtime `_api`, api-docs, `npm run docs`, an example using it), not something
  to slip in quietly.

## 7. Measure it

### Headless, from the terminal

`scripts/bench.mjs` boots a game the same way `tests/examples.test.js` does and times each `rt.step()`:

```sh
S=.claude/skills/retronium-game-programmer/scripts/bench.mjs
node $S                                   # list example ids
node --expose-gc $S skyfire --idle --tap a --present --frames 3000 --top 5
node $S games/garrison.rna.json --present # a saved project file (npm run games makes these)
```

It prints mean/p50/p95/p99/max for the whole step and for update and draw separately (from
`rt.stats`), the share of the 16.7 ms budget, frames over budget, heap growth, the game's `watch()`
values at the end, and (`--top N`) the slowest frame numbers.

- Random input (the default, like the tests) often parks a game on a pause screen or a menu. Use
  `--idle --tap a` (taps A every other frame) to get through title screens into play, add `--hold right`
  for a runner, and check the `watch` line (e.g. `bullets=24`) to confirm you measured real play.
- `--present` includes the palette lookup and pixel copy; the browser's `putImageData` and compositing are
  not counted, so headless numbers are a floor.
- It runs with `live: false` like an exported game; live-edit instrumentation only wraps top-level
  declarations, so it does not change per-frame cost.
- Compare before/after on the same machine with the same flags; differences under ~5% are noise.

To time one function in isolation, copy the `bench()` helper style: warm it up a quarter of the runs
first, then time a few thousand calls and divide.

### In the browser

The line under the console screen shows fps and `updateMs + drawMs` of the last tick
(`src/app.js:541`). Note `drawMs` excludes `present()`, and with catch-up only the last of several
updates is shown. For a finer look, time a section yourself and show it with `watch()`:

```js
const t0 = performance.now();   // a browser global, not console API: remove when done
updateEnemies();
watch('enemies ms', (performance.now() - t0).toFixed(2));
```

`hitbox(x, y, w, h)` outlines boxes only while "Show hitboxes" is ticked, so it is free to leave in.

## 8. Checklist before you finish

- Does it read well? Names say what they are; the tricky loop has a *why* comment.
- No per-entity-per-frame allocation in the loops that run most; pools for things that churn.
- Expensive work cached behind a dirty flag or version, or time-sliced.
- State survives a live edit (plain objects, typed arrays inside objects, behaviour by name).
- Ran `scripts/bench.mjs` on the game before and after a performance change, and `npm test` after any
  change to an example.
