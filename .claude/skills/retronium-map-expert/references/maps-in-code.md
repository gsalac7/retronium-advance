# Maps in code

Three places map code lives, and what each can do:

| Where | Can do | Can't do |
|---|---|---|
| A game's own code (Code tab) | Choose a map, draw layers, read and write cells (`mset`), read and set flags, collide | Add, delete, rename or resize maps: there is no API for that. Map count and sizes are fixed when the game starts |
| A builder in `src/examples/` (`util.js`) | Create maps of any size, fill cells, set flags, before the project exists | Anything at runtime |
| Project code files (`.js` / `.json`) | Hold level data (rows of text) the game reads with `import` and stamps in | Be seen in the Maps tab |

## 1. The console API

Source of truth: `src/help/api-docs.js:71-88`; implementations in `src/console/gfx.js:435-557` and
`src/console/collide.js`. Wired into games through `GFX_FUNCS` (`runtime.js:31-33`).

```js
usemap("village");          // by name (findIndex over maps) or number. Bad name/number THROWS, listing the maps (gfx.js:438-447)
usemap();                   // returns the current map's number
mapw(); maph();             // size in TILES of the current map (gfx.js:449-450)

layer(n, opts);             // draw one layer (gfx.js:464-494)
map(first, last, opts);     // layers first..last, same opts each (gfx.js:497-499). map() = all four

mget(tx, ty, layer = 0);    // tile number 0-1023; 0 outside the map (gfx.js:509-512)
mset(tx, ty, n, layer = 0, { pal, flipX, flipY });   // (gfx.js:515-521) no pal: the tile's own palette
mcell(tx, ty, layer = 0);   // { tile, pal, flipX, flipY } - a new object per call (gfx.js:524-528)
fget(n, bit?);              // flag bit of tile n, or all 8 as a number (gfx.js:531-534)
fset(n, bit, on);           // or fset(n, all8) (gfx.js:536-541)
sget(x, y); sset(x, y, v);  // tile-sheet pixels, 256 x 256 (gfx.js:544-556)

solid(px, py);              // any collision layer has a flag-0 tile at this PIXEL (collide.js:22-26)
flagat(px, py, bit);        // same for any flag (collide.js:29-33)
collidelayers(1, 2);        // which layers solid/flagat/move look at; () = all four (collide.js:36-39)
move(obj, dx, dy);          // pixel-stepped slide, x then y; returns { x, y, ground } (collide.js:67-85)
overlap(a, b);              // box vs box (collide.js:56-60)
camera(x, y);               // scroll; layer() uses camX * parallax (gfx.js:147-150)
clip(x, y, w, h);           // layer() only visits pixels inside the clip (gfx.js:153-157)
setpal / getpal / copypal / resetpal / fade   // colour memory (gfx.js:160-190)
mouseworld();               // pointer in world pixels: mget(flr(m.x / 8), flr(m.y / 8))
```

### `layer()` options, exactly (`gfx.js:452-494`)

| Option | Meaning |
|---|---|
| `parallax` | Fraction of the camera's movement followed. 1 normal, 0.5 far, 0 fixed. Applied as `floor(camX * parallax + x)` |
| `parallaxY` | Vertical fraction; defaults to `parallax`. `parallaxY: 0` keeps a band fixed vertically (Deepwell's near rocks) |
| `x`, `y` | Extra pixel scroll (drifting clouds: `x: frame() * 0.08`) |
| `wrap` | Repeat the layer both ways (`mod` per pixel: ~2.3× the cost) |
| `pal` | Draw every cell with this palette, ignoring each cell's own |
| `lineScroll` | `(screenY) => extraX`, called once per screen row inside the clip |

Facts from the loop: it walks every pixel of the clip rectangle; rows/columns off a non-wrapping map are skipped;
tile 0 and pixel slot 0 are skipped (see-through); flips are per cell; screen shake is applied. Camera is
floored (`gfx.js:147-150`), so sub-pixel camera values snap.

### Cell format (`specs.js:50-65`)

```js
cell = (tile & 0x3ff) | (flipX ? 0x400 : 0) | (flipY ? 0x800 : 0) | ((pal & 15) << 12);   // cellOf()
```

Map layers are `Uint16Array(w * h)`, row by row. In the project file each layer is run-length encoded
(`cart.js:126`); a 256 × 256 map with varied tiles is ~350 KB of JSON.

### Behaviour worth knowing (tested headless)

- `mset`/`mget` outside the map: ignored / 0. `solid()` off-map: false. Wall your map edges.
- `mset(x, y, 1500)` stores 476 (tile masked to 10 bits).
- Changes made with `mset` persist across `usemap()` switches and scenes for the whole run (RAM is copied once
  at boot, `runtime.js:36-53`). A restart rebuilds RAM from the project.
- `anim("water")` with an Art-tab animation name returns the current frame's tile, so
  `mset(x, y, anim("water"), 0)` animates a cell (`runtime.js:491-496`).
- `layer` on an empty layer still costs ~60% of a full one. Name the layers you use.

## 2. `util.js` builder helpers (`src/examples/util.js`)

```js
firstMap(cart, 'village', 64, 44)   // :75  replaces map 0, returns 0
addMap(cart, 'shop', 30, 20)        // :69  pushes a map, returns its index. Does NOT stop at 16!
asciiMap(cart, m, layer, rows, legend, { cell: 2, x, y })   // :89
setCell(cart, m, layer, x, y, tile, { pal, flipX, flipY })  // :110
flags(cart, { 5: 0, 6: [0, 2] })    // :59  bits per tile
flagBlock(cart, n, w, h, bits)      // :64  for big tiles
anim(cart, 'water', 2, 2, [t1, t2], 24)   // :117
```

`asciiMap` legend values: a tile number, or `{ tile, pal, flipX, flipY }`; a missing character or `'.'` not in
the legend leaves the cell alone. `cell: 2` makes each character a 2 × 2 big tile whose top-left is `tile`, and a
flipped big tile swaps which sheet tile lands where (`util.js:100-103`). `x`, `y` offset in characters (Homestead
uses `y: -1` to put tree tops one big tile above their trunks, `homestead-maps.js:103-108`).
`setCell`/`asciiMap` read `cart.tilePal` at call time: build palettes and tiles first.

## 3. Patterns from the examples

### Text maps with a multi-layer legend (Lantern Road, Homestead)

`lantern-maps.js:21-48`: each character can put a ground (layer 0), a thing (layer 1), a top on the same cell
(layer 2) and an `above` one big tile up (layer 2): `T: { thing: T.TRUNK, above: T.TREETOP }`. `build`
(`:128-150`) throws on ragged rows and unknown characters, sprinkles grass variants with
`(x * 7 + y * 13) % 5`, and picks path/water edge tiles from a 4-bit neighbour code:

```js
const edges = (stops(x, y - 1) ? 1 : 0) + (stops(x + 1, y) ? 2 : 0) + (stops(x, y + 1) ? 4 : 0) + (stops(x - 1, y) ? 8 : 0);
ground = T.PATH_EDGES + edges * 2;     // 16 big-tile variants, generated in lantern-art.js
```

Homestead (`homestead-maps.js:21-31`, `:103-108`) splits one legend of `[ground, thing, overhead]` into three
`asciiMap` calls.

### Meaning beside the picture (Lantern Road `maps.js`, `lantern-code.js:133-196`)

```js
export const MAPS = {
  village: { title: "Lanternfall", music: "village", start: { x: 23, y: 5, dir: "down" },
    exits: [{ x: 7, y: 4, to: "shop", tx: 7, ty: 8, dir: "up", door: true }],
    spots: [{ x: 15, y: 9, id: "lantern" }, { x: 28, y: 9, text: "EAST: the forest road." }] },
};
export const exitAt = (map, cx, cy) => MAPS[map].exits.find((e) => e.x === cx && e.y === cy) || null;
export function setBig(cx, cy, tile, onLayer) {          // change one 16x16 big tile
  for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) mset(cx * 2 + dx, cy * 2 + dy, tile + dx + dy * 32, onLayer);
}
```

The world scene checks `exitAt` on the hero's big tile every frame and restarts itself with a fade
(`lantern-code-world.js:51-60`, `:112-115`); on arrival `syncMap()` re-applies story changes with `setBig`
(`:329-333`).

### Generated from a short list (Skyline, `skyline-level.js`)

Roofs are `[left, width, top]` triples and girders `[left, row, length]` (`:26-33`); a seeded `dice()` scatters
clouds and a far city (`:38-41`, `:49-70`). Layers: 0 clouds (drawn at parallax 0.2 with wrap), 1 far city and
sea, 2 the level (solid), 3 railings in front (`:4-12`). `collidelayers(2)` (`skyline-code-a.js:33`).

### Marker tiles turned into actors (Skyline, `skyline-code-b.js:135-150`)

```js
for (let ty = 0; ty < maph(); ty++) for (let tx = 0; tx < mapw(); tx++) {
  const tile = mget(tx, ty, 2);
  if (tile === PARCEL) { list.parcels.push({ x: tx * 8, y: ty * 8 }); mset(tx, ty, 0, 2); }
}
```

Paint spawn markers in the Maps tab, scan once at level start, clear them. Cleared cells stay cleared for the rest of the run (RAM), so a level played twice would find nothing: Skyline keeps what it found in `found` (`:135`) for the replay.

### Data rooms painted onto one map (Deepwell, `deepwell-code-world.js:264-337`)

One `room` map, 60 × 60 (the biggest room is 30 blocks), `firstMap` in `deepwell.js:136`. Rooms are 15 × 10
characters per screen in `data/rooms-*.json`. `loadRoom(id)` clears layers 0-2 with `mset`, then paints every
character as a 16 × 16 block via `setBlock` (`:52-56`), skipping blocks already broken / doors already open
according to the save record: "the painting is a pure function of (room text, save record)". Things and foes
are spawned from the same characters. The camera clamps to the room's pixel size.

```js
export function setBlock(bx, by, tile, layer) {          // tiles.js
  const l = layer === undefined ? 1 : layer, x = bx * 2, y = by * 2;
  mset(x, y, tile, l); mset(x + 1, y, tile ? tile + 1 : 0, l);
  mset(x, y + 1, tile ? tile + 32 : 0, l); mset(x + 1, y + 1, tile ? tile + 33 : 0, l);
}
```

### Procedural floors, one screen map (Hollowlight, `hollowlight-code-world.js`)

- `floor.js` (`:10-136`): grow rooms on a 7 × 5 grid from the start, link with doors, sometimes add a loop;
  BFS distances; hang boss/treasure/shop on squares touching exactly one room, boss off the furthest; retry
  with the next seed (`makeFloor`, up to 50 attempts). Each room gets `mix(seed, ...)` and a shape from
  `data/rooms.json`, randomly mirrored in x and y.
- `rooms.js` (`:138-265`): `buildTiles` paints floor (layer 0) and walls/pillars/pits (layer 1) on the 30 × 20
  `room` map; `setDoors` opens/shuts door cells. `collidelayers(1)`; flag 0 walls, flag 1 pits that only stop
  feet (`hollowlight-code-core.js:233-248`).
- `mood.js` (`:367-391`): `paintFloor(n)` sets palette 1's 15 slots from the floor's `mood` list.

### Grid separate from the picture (Garrison, `garrison-code-core.js:225-276`, `:283-389`)

The 15 × 8 logic grid (`grid.kind`, `grid.tower`) is the truth; `paint()` writes sand variants on layer 0 and
2 × 2 blocks on layer 1, offset 2 rows down for the HUD. BFS from the castle fills `dist` and `next` (a flow
field) in reused `Int16Array`s; `tryBlock(cell)` floods with one extra blocked cell to answer "would building
here seal the path?", cached per hover.

### The world changes at runtime (Homestead, Terrarium)

- Homestead `farm.js` (`homestead-code-farm.js`, FARM file): soil, crops and objects live in the save;
  `paint(i)` writes one big tile with `setBig`; `paintFarm()` repaints all after loading.
  `setupWorld()` precomputes a walkable grid per map from flags, once, before anything is changed.
- Terrarium (`terrarium-code-world.js:60-135`, `terrarium-code-view.js:20-76`): `world.terr` and `world.clo`
  arrays are the truth; `setTerrain` adds the cell and its 8 neighbours to a `dirty` Set; `paintDirty()`
  repaints only those with a quarter-tile autotile (one edge picture, flipped four ways) over 3 layers.
  `labelRegions` flood-fills connected land, recomputed only when `world.tver` changes.

### Backdrops from other maps, parallax and bands

```js
// Deepwell backdrop.js (deepwell-code-world.js:422-433): two backdrop maps sized so no wrap is needed in rooms
usemap(a.back); camera(cx, cy);
layer(0, { parallax: a.far, wrap: !!forever });
layer(1, { parallax: a.near, parallaxY: 0, wrap: !!forever });
usemap('room');

// Skyline backdrop.js (skyline-code-c.js:82-92): one layer, two clip bands
layer(0, { parallax: 0.2, wrap: true, x: frame() * 0.08 });
clip(0, 0, W, WATER_Y);           layer(1, { parallax: 0.5 });
clip(0, WATER_Y, W, H - WATER_Y); layer(1, { parallax: 0.5, wrap: true, lineScroll: ripple });
clip();
```

Skyfire (`skyfire-code-ui.js:15-87`) keeps bands `{ layer, y, h, speed, sea }` in data, reuses one opts object
every frame (no garbage), and gives sea bands a per-row speed so the water tips away like a floor. Orbit
(`orbit-code.js:150-165`) stacks three wrapped layers at 0.15 / 0.35 / 0.7.

### Palette tricks on maps

- Lantern lamplight (`lantern-maps.js:152-171`): cells within an oval of the lamp are repainted (at build time)
  with copies of the land/town palettes; at night only those copies are brightened (`lantern-code.js` light.js).
- Lantern water ripple: one slot blended each frame (`lantern-code.js:271-272`).
- Deepwell areas: `copypal(PAL.AREA + i, PAL.ROOM)`; Hollowlight floors: `setpal` × 15 from data; Homestead seasons
  and dusk recolour only when a "dirty key" (hour|map|season|weather) changes (`homestead-code-core.js:276-331`).

## 4. Recipes for the runtime-stamping pattern

### Copy hand-drawn templates from one map into the play map (tested)

```js
// templates: a map painted in the Maps tab, rooms side by side, each 30 x 20
// room: a 30 x 20 map the game plays on
function copyRoom(from, sx, sy, w, h, to, dx, dy) {
  usemap(from);
  const cells = [];
  for (let l = 0; l < 4; l++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push(mcell(sx + x, sy + y, l));
  usemap(to);
  let i = 0;
  for (let l = 0; l < 4; l++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = cells[i++];
    mset(dx + x, dy + y, c.tile, l, c);     // mcell's { pal, flipX, flipY } are mset's opts
  }
}
copyRoom("templates", 30 * 2, 0, 30, 20, "room", 0, 0);   // template #2 into the room
```

Allocates (one object per cell); fine on room entry, not every frame. To mirror a template, write to
`dx + (w - 1 - x)` with `{ ...c, flipX: !c.flipX }`.

### Stamp text rows (any game, no util.js)

```js
// data/rooms.json: [{ "name": "pillars", "rows": [".............", "..#.......#..", ...] }]
import ROOMS from "./data/rooms.json";
const LEGEND = { "#": 33, "o": 35 };          // big-tile top-left numbers
function stamp(rows, layer) {
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    const t = LEGEND[rows[y][x]] || 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) mset(x * 2 + i, y * 2 + j, t ? t + i + j * 32 : 0, layer);
  }
}
```

### Clear a map quickly

`for (let l = 0; l < 4; l++) for (let y = 0; y < maph(); y++) for (let x = 0; x < mapw(); x++) mset(x, y, 0, l);`
(Deepwell does this for 60 × 60 × 3 on every room: ~0.1 ms.)

### Read the tile under a character

```js
const tileAt = (px, py, l = 1) => mget(flr(px / 8), flr(py / 8), l);
const onLadder = flagat(hero.x + hero.w / 2, hero.y + hero.h - 1, 2);   // flag 2 = ladder, your choice
```

### Build a walkable grid once

```js
const grid = new Uint8Array(mapw() * maph());
for (let y = 0; y < maph(); y++) for (let x = 0; x < mapw(); x++) grid[y * mapw() + x] = fget(mget(x, y, 1), 0) ? 0 : 1;
```

Redo only when an `mset` changes solidity (keep a version counter like Garrison/Terrarium).
