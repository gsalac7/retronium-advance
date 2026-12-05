# Level recipes

Each recipe says what it is for, the design reasoning, and how to build it (Maps tab steps and/or code). Tile
numbers are placeholders: put your own from the Art tab's table. Code runs as a game's `main.js` (or a file it
imports) unless it says it is a builder in `src/examples/`. The code in recipes 3 and 4 was booted headless and
run before being written here.

Common setup most recipes assume:

- Big tiles: 16 × 16 blocks, top-left tile `n`, the others `n+1, n+32, n+33`. Big tiles mode (T) on in the Maps tab.
- Flags: 0 solid (Art tab, Tiles page). Pick and write down your own for 1-7.
- Layers: 0 ground / far, 1 walls and anything solid, then `sprites()`, 2-3 things in front.
- `collidelayers(1)` so only layer 1 collides.

---

## 1. A first room that teaches movement

**Goal:** the player learns walk and jump in under 30 seconds, without words, and cannot fail badly.

Design: one screen (30 × 20 tiles = 15 × 10 big tiles), the camera does not move. Read left to right:

1. Start on flat floor with room to walk both ways (they learn walking by pressing the d-pad and seeing it work).
2. A **1-block step** up: walking into it stops them; the obvious fix is the jump button. If they fail, they are
   still on safe ground.
3. A **2-block step**: needs a fuller jump (hold the button, if your jump is variable).
4. A **shallow pit** (1 block deep) with a floor, 3 blocks wide: falling in costs a few seconds, not a life.
   Put a coin in an arc above it: coins show the jump's shape.
5. The exit at the right edge, framed by something bright (a door, a lamp).

Optional: one floating button picture over step 2 (Deepwell prints `{A}` in its first room,
`deepwell-rooms.js` a1 `hints`). `print("{A}", x, y)` shows the right key or gamepad button.

```
###############    # ground (solid)        . air
#.............#    @ start                 E exit (an exit check in code)
#.............#    * a coin (spawned by code from a marker, or a sprite)
#.............#
#.........*...#
#........*.*..#
#......##.....E
#.@..#.##.....E
#########...###
###############    the pit (columns 9-11) has a floor one block down: no death here
```

Build it in the Maps tab (paint the `#` blocks on layer 1 with Rectangle, the background on layer 0) or with
`asciiMap(cart, m, 1, ROWS, { '#': GROUND }, { cell: 2 })` in a builder.

Check: Solid view shows every `#`; the hero cannot leave through the left wall; the exit is reachable with a
plain jump from the floor (step heights 1 and 2 blocks are well under the jump height, see recipe 2).

---

## 2. A platformer level with measured jumps

**Goal:** every gap is fair and the hard ones are deliberate.

### Measure the hero

Copy the hero's constants from its code and simulate one jump. This is the same order as Skyline's update
(`skyline-code-b.js:57-71`: set `vy`, add gravity, then move):

```js
// node: paste your numbers. Prints peak height and horizontal reach (in 8 px tiles) per landing height.
function jump({ v0, g, fall = g, max, run }) {
  let vy = v0, y = 0, f = 0, peak = 0; const reach = {};
  for (;;) {
    vy = Math.min(vy + (vy < 0 ? g : fall), max); y += vy; f++; peak = Math.min(peak, y);
    if (vy > 0) for (let k = -4; k <= 5; k++) if (reach[k] === undefined && y >= -k * 8) reach[k] = +(f * run / 8).toFixed(1);
    if (y > 48) break;
  }
  return { peak: +(-peak / 8).toFixed(2), reachByTilesUp: reach };
}
console.log(jump({ v0: -4.5, g: 0.25, max: 5, run: 1.7 }));                 // Skyline courier
console.log(jump({ v0: -4.9, g: 0.22, fall: 0.34, max: 4.6, run: 1.5 }));   // Deepwell, button held
```

Results (tiles of 8 px; reach is horizontal travel of the hero's corner while airborne):

| Landing height | Skyline reach | Deepwell reach (held) |
|---|---|---|
| Peak height | 4.8 | 6.5 |
| 4 tiles up | 5.3 | 6.2 |
| 3 tiles up | 6.2 | 6.6 |
| same level | 7.4 | 7.7 |
| 2 tiles down | 8.3 | 8.3 |
| 4 tiles down | 8.9 | 9.0 |

Deepwell's second jump (`JUMP2 -4.3`) peaks at 5.0 tiles. Its comment says "about 3.4 blocks high: a 3-block ledge
is easy, 4 is impossible" (`deepwell-code-hero.js:34`); the simulation gives 3.3 blocks.

The **gap** the player sees is shorter than the reach: the hero box (10 px for both) must clear it, and the
player takes off a little early. A gap of `reach − 1.5` tiles is the physical maximum.

### Lay out by the numbers

| Use | Gap (flat) | Climb | Why |
|---|---|---|---|
| Rest / flow | ≤ 40% of reach (Skyline: ≤ 3 tiles) | ≤ 1 block | No thought needed; keeps the rhythm |
| Normal challenge | ~55-60% (Skyline's rule: gap ≤ 4, climb ≤ 3, `skyline-level.js:16-17`) | ≤ 3 tiles | Needs a run-up or full press |
| Hard, deliberate | ~80% | near peak − 1 | Only with a safe fail (a floor below, a checkpoint just before) |
| Never | > 90% | ≥ peak | Frame-perfect; reads as unfair |

Ceilings: keep the hero's height + its peak clear above any jump you require. Corridors: at least the hero box
plus one tile (Skyline's 20 px courier needs 3 tiles).

### Shape the level

Teach, test, twist across screens of 30 tiles: a gap over floor; the same gap over water; the same gap with a
pigeon walking on the far side. Rest after each peak (a long flat roof with a pickup). Put parcels/coins over
gaps at the arc's top as a reward for a full jump (`skyline-level.js:105-115`). Keep a "safe spot" (both feet on
solid ground) to respawn after a fall (Skyline keeps `safeX/safeY`, `skyline-code-b.js:80-86`).

### Build

A list of numbers is easier to tune than thousands of typed characters (`skyline-level.js:26-33`):

```js
// builder in src/examples/: [left, width, topRow] in tiles
const ROOFS = [[0, 14, 14], [17, 10, 13], [30, 8, 11]];
for (const [left, w, top] of ROOFS) for (let x = left; x < left + w; x++) {
  setCell(cart, m, 2, x, top, x === left ? T.ROOF_L : x === left + w - 1 ? T.ROOF_R : T.ROOF);
  for (let y = top + 1; y < 20; y++) setCell(cart, m, 2, x, y, T.WALL);
}
// gaps here: 17-14 = 3 tiles, 30-27 = 3 tiles, climbs of 1 and 2 tiles
```

Write a small check in the builder that throws if any gap or climb is over your limit.

---

## 3. A top-down dungeon with a key gate

**Goal:** the player sees the locked door early, explores, finds the key, comes back. Opening it should feel
earned and should open a shortcut.

Design:

- Hub room with three ways: the **locked door** (visible, distinct colour), a dead end that pays (a chest), and the
  way to the key. The key is the furthest point from the door by walking distance, but the door is near the hub.
- A loop: the key room has a one-way drop or second exit back to the hub, so the return trip is short.
- The door's tile has flag 0 (solid) while shut; opening = `mset` it to floor. The *fact* "door open" is saved.

Code (one 30 × 20 room map painted from text, rooms as data, so the same code handles every room):

```js
// rooms.js: 15 x 10 big tiles per room.  # wall  . floor  D locked door  K key  > exit to next room
const ROOMS = {
  hall: { rows: [
    "#######D#######",
    "#.............#",
    "#..#.......#..#",
    "#.............>",
    "#.............#",
    "#..#.......#..#",
    "#.............#",
    "#.............#",
    "#.............#",
    "###############"], next: "vault", from: "hall" },
};
const TILE = { "#": 33, ".": 1, "D": 37, ">": 1, "K": 1 };   // big-tile top-left numbers (yours)
const LAYER = { "#": 1, "D": 1 };                           // solid things go on layer 1
export const progress = { open: {}, keys: 0 };      // not "save": that is the console's save() function

function bigSet(bx, by, t, l) {
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) mset(bx * 2 + i, by * 2 + j, t ? t + i + j * 32 : 0, l);
}

export function paintRoom(id) {
  const rows = ROOMS[id].rows;
  for (let by = 0; by < 10; by++) for (let bx = 0; bx < 15; bx++) {
    const ch = rows[by][bx];
    bigSet(bx, by, TILE["."], 0);                                      // floor everywhere underneath
    const shut = ch === "D" && !progress.open[id + bx + "," + by];         // the save decides, not the map
    bigSet(bx, by, ch === "#" || shut ? TILE[ch] : 0, 1);
  }
}

export function tryDoor(id, bx, by) {               // call when the hero bumps a door block with a key
  const ch = ROOMS[id].rows[by]?.[bx];
  if (ch !== "D" || progress.open[id + bx + "," + by] || progress.keys < 1) return false;
  progress.keys--; progress.open[id + bx + "," + by] = true;
  bigSet(bx, by, 0, 1);                             // the wall goes; floor on layer 0 shows through
  shake(4); sfx("door");
  return true;
}
```

Tested headless with a door sound named "door" (`sfx()` throws on a name the project does not have) and flag 0 on
the wall and door big tiles (`flagBlock` in a builder, or tick all four tiles in the Art tab).

In `init()`: `usemap("room"); collidelayers(1); paintRoom("hall");`. Every visit repaints from the text + save,
so opened doors stay open after loading a game. Store `progress` with `save("slot1", progress)`, not the map.

Fairness checks: flood from the entrance with doors treated as walls: the key must be reachable. Then flood
with doors open: the exit must be reachable. Deepwell's `logic.js` does this for the whole game, over every
combination of flags (search `prove` in `deepwell-code-world.js`).

---

## 4. A procedural room set with a connectivity check

**Goal:** fresh floors every run, but every room still hand-designed.

1. **Templates.** Design 10-20 one-screen room shapes (text in `data/rooms.json`, or painted in a `templates`
   map). Keep the squares in front of each possible door free (Hollowlight's rule: `hollowlight-data.js:138-140`).
2. **Grow a connected layout** on a small grid, seeded. Every new room hangs off an existing one, so it is connected
   by construction. Occasionally link to a second neighbour to make loops.
3. **Measure** with BFS; put the boss furthest away and special rooms on dead ends. If a rule fails, retry with the
   next seed.
4. **Pick a template per room**, mirrored at random; give each room its own seed so its contents do not depend
   on the order rooms were visited.

```js
// floor.js
function rng(seed) { return () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); }
const SIDES = [[0, -1, "n", "s"], [1, 0, "e", "w"], [0, 1, "s", "n"], [-1, 0, "w", "e"]];

export function makeFloor(seed, count = 8, GW = 7, GH = 5) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const r = rng(seed + attempt * 7919), grid = {}, rooms = [];
    const at = (x, y) => grid[x + "," + y];
    const add = (x, y, kind) => (grid[x + "," + y] = rooms[rooms.push({ x, y, kind, doors: {} }) - 1]);
    add(flr(GW / 2), flr(GH / 2), "start");
    for (let guard = 0; rooms.length < count && guard < 500; guard++) {
      const from = rooms[flr(r() * rooms.length)], [dx, dy, k, back] = SIDES[flr(r() * 4)];
      const x = from.x + dx, y = from.y + dy;
      if (x < 0 || y < 0 || x >= GW || y >= GH || at(x, y)) continue;
      const room = add(x, y, "fight");
      from.doors[k] = room; room.doors[back] = from;
    }
    // BFS: doors from the start
    rooms[0].far = 0;
    const q = [rooms[0]];
    while (q.length) { const a = q.shift(); for (const k in a.doors) { const b = a.doors[k]; if (b.far === undefined) { b.far = a.far + 1; q.push(b); } } }
    if (rooms.some((rm) => rm.far === undefined)) continue;            // never happens when grown, but cheap to check
    const deadEnds = rooms.filter((rm) => rm.kind === "fight" && Object.keys(rm.doors).length === 1);
    if (deadEnds.length < 2) continue;                                 // need a boss room and a treasure room
    deadEnds.sort((a, b) => b.far - a.far);
    deadEnds[0].kind = "boss";
    deadEnds[deadEnds.length - 1].kind = "treasure";
    for (const rm of rooms) { rm.seed = seed * 1000 + rm.x * 31 + rm.y; rm.flipX = r() < 0.5; rm.flipY = r() < 0.5; }
    return rooms;
  }
  throw new Error("no floor for seed " + seed);
}
```

Then on entering a room, stamp its template (mirrored with `rows[flipY ? 7 - y : y]` and `row.split("").reverse()`)
onto the one-screen map with `mset`, add doors on the sides listed in `room.doors`, and spawn from the room's own
seed. Hollowlight is the full version (`hollowlight-code-world.js:10-136`, `:213-265`).

Good-generator rules: log the seed on screen in debug builds; keep a list of "bad seeds" found in play-testing
and fix the rule, not the seed; never let randomness decide whether the level is *possible* (prove it with a
flood, like here).

---

## 5. A parallax backdrop

**Goal:** depth for free, with no wrap cost when you can avoid it.

Plan the layers far to near: sky (no map: `cls` + `rectfill` bands, `skyline-code-c.js:72-79`), far hills
(parallax 0.2-0.3), near hills (0.5), the level (1), foreground (1, or 1.2 drawn after sprites for a "close"
layer).

**Size the backdrop so it never needs `wrap`.** A layer at parallax `p` on a level `L` pixels wide scrolls
`(L − 240) × p` pixels at most, so its map must be at least `ceil(((L − 240) × p + 240) / 8)` tiles wide (same for
height with `parallaxY`). For Skyline's 1600 px level at 0.5 that is 115 tiles. Deepwell sizes two 48 × 32
backdrop maps for its biggest room and draws them without wrap, saving about half a millisecond per layer
(`deepwell.js:63-77`). Use `wrap` only for endless scrolling or title screens.

```js
// draw(): after camera(camX, camY)
cls(SKY);
usemap("backdrop");                         // backdrop on its own map: the level map keeps 4 layers free
layer(0, { parallax: 0.25, parallaxY: 0.1 });   // far hills
layer(1, { parallax: 0.5, parallaxY: 0 });      // near rocks: never move vertically, so one screen tall
usemap("level");
layer(0); layer(1); sprites(); layer(2);
camera();
```

Extras: a **band** of the same layer with `clip()` and its own speed (Skyline's sea; Skyfire's bands from data,
`skyfire-code-ui.js:15-87`); **`lineScroll`** for water and heat haze (`(y) => sin(t() * 2.5 + y * 0.9) * 2`, keep it
allocation-free); a **drift** with `x: frame() * 0.08` for clouds. Clip bands also cut the cost: a 40-row band
costs a quarter of a full layer.

Design: keep backdrops low-contrast and in cooler/darker palettes than the level so the playfield reads first; no
solid-looking shapes at the hero's height on a backdrop (players try to stand on them). Remember
`collidelayers` so backdrop layers on the level map never block.

---

## 6. A town with seasonal palettes

**Goal:** one town, four seasons (and evening), no extra tiles.

1. **Plan palettes.** Put everything that changes with the season (grass, leaves, tree tops, water, roofs if you
   like) on one palette, say palette 1, with fixed slot meanings: 1-3 grass dark-mid-light, 4-6 leaves, 7-8 water...
   People, signs and UI stay on other palettes.
2. **Paint the town** in the Maps tab with Big tiles: ground layer 0, buildings and trunks layer 1, roofs and tree
   tops layer 3 (drawn after the sprites, so people walk behind them). Paths two big tiles wide; every door on a
   path; a landmark (well, big tree, notice board) in the square. Ring the edge with trees or fences.
3. **Seasons as data.** 15 colours per season (Homestead's `data/seasons.json`; Hollowlight's `mood` lists).
4. **Apply only when something changes** (Homestead `light.js`, `homestead-code-core.js:276-331`):

```js
import SEASONS from "./data/seasons.json";     // [{ "name": "spring", "land": ["#1d3b1a", ...15] }, ...]
const hex = (h, i) => parseInt(h.slice(i, i + 2), 16) >> 3;
let key = "";
export function applySeason(season, hour) {
  const k = season + "|" + flr(hour);
  if (k === key) return;                       // 15 setpal calls only when the answer changed
  key = k;
  const dusk = clamp((hour - 17) / 4, 0, 1);   // 17:00 to 21:00
  SEASONS[season].land.forEach((h, i) => {
    setpal(1, i + 1, hex(h, 1) * lerp(1, 0.55, dusk), hex(h, 3) * lerp(1, 0.6, dusk), hex(h, 5) * lerp(1, 0.85, dusk));
  });
}
```

5. **Local light.** For lamps and windows, Lantern Road's trick: at build time repaint the cells near a lamp with
   a *copy* palette (identical by day), and at night brighten only the copy (`lantern-maps.js:152-171`).
6. **Map changes per season** (snow on paths, a frozen pond made walkable): keep the change as data and repaint
   the affected cells with `mset` on arrival, like Homestead's farm; don't make a second map unless the layout
   truly changes (Duplicate in Map settings is the quick way if it does).

Checks: every season's colours keep the path readable against the grass (value contrast, not just hue); winter
water vs. ice reads differently if its walkability changes; indoor maps skip the tint (Homestead returns
`INDOORS` for them).
