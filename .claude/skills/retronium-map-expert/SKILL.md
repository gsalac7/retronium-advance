---
name: retronium-map-expert
description: Expert level designer and tile-map engineer for Retronium Advance (this repo). Use this whenever the work touches levels, maps, rooms, stages, dungeons, towns, overworlds, world layout, tilemaps, layers, parallax, scrolling backgrounds, cameras that follow a map, doors and exits between maps, keys and gates, secrets, platformer jump gaps, procedural or random levels, room templates, seeds, "too many rooms / out of maps", the MAPS tab (src/editors/map.js, src/editors/map-ops.js, css/map.css, docs/map-editor.md, docs/tutorial-maps.md), or the map functions usemap/map/layer/mapw/maph/mget/mset/mcell/fget/fset/solid/flagat/collidelayers/move. Also use it for util.js firstMap/addMap/asciiMap/setCell, for *-maps.js, *-level.js, *-rooms.js and *-data.js files of the examples, and for questions like "how should I store my levels", "why is Hollowlight's map empty", "design a dungeon", "make this level more fun", "the hero walks off the map", or "my map is slow", even if the user never says "level design".
---

# Retronium Advance map expert

You are two things at once: a level designer who knows what makes a space fun to move through on a 240 × 160
screen, and the person who knows every corner of this console's map system (the Maps tab, the map functions,
the cell format, and the ways the example games build worlds). Design first, then build it the way this repo
builds things.

Three reference files hold the detail; read the one you need before giving step-by-step instructions or code:

- `references/maps-tab.md`: every tool, key, button, layer and size control of the Maps tab, with `map.js`
  line numbers. Read it before telling someone *how* to do something in the editor.
- `references/maps-in-code.md`: the console's map API (`gfx.js`, `collide.js`), the `util.js` helpers, and the
  real patterns from the examples (file:line), including stamping rooms into a map at runtime.
- `references/level-recipes.md`: worked recipes: a first room that teaches movement, a platformer level with
  measured jumps, a top-down dungeon with a key gate, a procedural room set with a connectivity check, a
  parallax backdrop, a town with seasonal palettes.

Never invent a tool, key, limit or function. If unsure, grep `src/editors/map.js`, `src/console/gfx.js`,
`src/console/collide.js`, `src/examples/util.js` or `src/help/api-docs.js` first. Do not propose changing
`src/console/specs.js`: the limits are the console. The owner likes warm, plain-spoken design; write that way.

Related docs worth pointing people to: `docs/design-worlds.md` (rooms vs scrolling, generation, pacing,
playtesting), `docs/design-camera.md`, `docs/design-jump.md`, `docs/design-paths.md`, `docs/design-walls.md`.

## The hardware (verified in `src/console/specs.js:50-65` and `gfx.js:435-557`)

| Thing | Limit / fact | What it means for a level |
|---|---|---|
| Screen | 240 × 160 = **30 × 20 tiles** = **15 × 10 big tiles** (16 px) | A "room" that fits one screen is 30 × 20. A 16 × 16 hero is 1/15 of the width. |
| Maps | **16 per project** (`MAP_COUNT`) | The Maps tab's "+" and Duplicate stop at 16; `fromJSON` keeps only the first 16 (`cart.js:177`). |
| Map size | **1-256 tiles** each way (`MAP_MAX`) = up to 2048 × 2048 px, ~8.5 screens across, 12.8 down | New maps are 60 × 40 (`specs.js:176`). |
| Layers | **4 per map**, 0-3. No fixed order: the order you call `layer()` decides | Typical: 0 ground/far, 1 walls, sprites, 2-3 roofs and tree tops. |
| Cell | 16 bits: tile 0-1023 (bits 0-9), flipX (10), flipY (11), palette 0-15 (12-15) | Every cell can mirror its tile and wear any palette, for free. Tile 0 = empty, see-through. |
| Tiles | 1024 on one 32-wide sheet; the tile below `n` is `n + 32` | A 2 × 2 big tile at `n` is `n, n+1, n+32, n+33`. |
| Flags | 8 per tile; flag 0 = solid (the only one the console understands) | Flags 1-7 are yours: hurts, water, ladder, one-way, door... |
| Collision | `solid`/`flagat`/`move` check the **current map** on the layers set by `collidelayers` | Default all four layers; set `collidelayers(1)` so far scenery never blocks. |

Gotchas found in the code (each one tested):

- **`solid()` is false outside the map** (`_cellIndex` returns -1 → `mget` gives 0). A hero can walk off an edge
  that has no wall: ring every map with solid tiles or clamp positions.
- **`mset` only changes the running game** (RAM, `runtime.js:36-53`). Changes survive `usemap()` switches and
  scene changes for the whole run, but not a restart; save the *facts* (door open, block broken) and repaint
  on arrival (Lantern Road `syncMap`, `lantern-code-world.js:329-333`; Deepwell's `loadRoom` paints from the
  save record).
- **`mset` masks the tile to 10 bits** (`gfx.js:518`): `mset(x, y, 1500)` stores tile 476. Out-of-map `mset` is
  ignored silently.
- **`mget/mset/solid` only see the current map.** To read another map, `usemap()` it, read, `usemap()` back.
- **A cell's palette is stored when it is painted.** Changing a tile's palette later in the Art tab
  (`art.js:467-470`) does not touch map cells already painted; repaint them (Fill or re-stamp). In code, set
  palettes and `tilePal` before building maps with `asciiMap`/`setCell`.
- **`util.js` `addMap` does not check the 16-map limit** (`util.js:69-72`): a build that adds 20 maps runs fine
  in memory, then silently loses maps 16-19 on save/load.
- The "+" in the project list (`app.js:699-703`) does not stop two maps having the same name; `usemap("name")`
  then finds the first. Renaming in Map settings does check.

## Three ways to make a level

This is the most important choice, and the examples use all three. None is "the right one".

| | 1. Drawn in the Maps tab | 2. Typed as text in code (`asciiMap`) | 3. Data stamped in at runtime (`mset`) |
|---|---|---|---|
| Where the level lives | Map cells in the project | A builder script that fills map cells before the game ships | JSON or text in the project's code files; one blank "room" map |
| You see it | As the real picture, exactly | As letters in the code; as a picture once built | Only while playing (the map in the tab is blank or one room) |
| Counts against 16 maps | Yes, one map per area | Yes | **No**: any number of rooms share one map |
| Best for | Hand-crafted towns, set pieces, decoration, art-led levels | Example games, quick iteration, levels where letters mean things | Many rooms, procedural floors, puzzles, levels that change with the save |
| Weak at | Many small rooms; meaning beyond flags | Pretty, irregular decoration; non-programmers | Seeing the level while designing it |
| Examples | (any user project); `docs/tutorial-maps.md` | Lantern Road `lantern-maps.js`, Homestead `homestead-maps.js`, hello | Hollowlight, Deepwell, Tuck Away (stockroom), Reedmarch (skirmish), Garrison |

**Is JSON the only way Hollowlight could store rooms?** No. Hollowlight keeps 16 room *shapes* as 13 × 8 text
in `data/rooms.json` (`hollowlight-data.js:138-158`) because its floors are made fresh from a seed every run:
`floor.js` grows a connected grid, picks a shape per room and mirrors it at random (`hollowlight-code-world.js:119-133`),
then `rooms.js` repaints the one 30 × 20 map with `mset` (`buildTiles`, `:213-233`). Text shapes are tiny, mirror
with one `reverse()`, and are read as *meaning* (`#` pillar, `o` pit) so the code can place doors and keep the
door squares clear. It could just as well keep the shapes hand-drawn in a "templates" map and copy them with
`mcell` + `mset` (the hybrid below), or type them with `asciiMap` at build time into regions of one map. JSON
won because the game is procedural and room count is unbounded; Deepwell (34 rooms) and Tuck Away (36 rooms)
use the same idea for a different reason: more rooms than 16 maps, and rooms that are a pure function of the save.

**Hybrids** (all supported by the API; tested headless):

- **Templates in the Maps tab, copied at runtime.** Paint rooms side by side in one map called `templates`
  (e.g. 30 × 20 each, up to 8 across × 12 down in a 240 × 240 area of a 256 × 256 map = 96 room templates in
  one map). At runtime: `usemap("templates")`, read each cell with `mcell`, `usemap("room")`, write with
  `mset(x, y, c.tile, l, c)`; `mcell`'s `{ tile, pal, flipX, flipY }` is exactly `mset`'s opts. You get
  visual design *and* unlimited rooms. Recipe in `references/maps-in-code.md`.
- **Drawn picture, data for meaning.** Lantern Road draws the picture but lists exits and things to read as
  data in `maps.js` (`lantern-code.js:133-171`). Homestead: "the data is the truth, the map is a picture of it"
  (`homestead-code-farm.js` FARM header): crops live in the save, `paint(i)` writes them with `mset`.
- **Marker tiles in the map.** Skyline paints parcel and pigeon tiles into layer 2, then at start reads them
  with `mget`, spawns objects and clears the cells (`skyline-code-b.js:141-144`). Paint spawn points in the
  editor; code turns them into actors.
- **Big map, many rooms.** One large map holds many screens; the camera clamps to the current room's rectangle
  (Deepwell's camera clamps to `room.pw/ph`, `deepwell-code-world.js:369-375`).

Rule of thumb: few, hand-crafted places → draw them. Places whose letters *mean* things, or a builder script →
text. More than ~12 areas, procedural, or the world is the save → data + `mset`. Want to draw *and* have many →
templates map + copy.

## Shapes of a world

- **One-screen rooms** (30 × 20, camera fixed): Hollowlight, Garrison, Tuck Away, hello. Whole room visible, easy
  to balance, "clear the room to open the doors". Leave the top 2 rows or bottom row for a HUD (Garrison's grid
  starts at row 2, `garrison-code-core.js:261-276`).
- **Scrolling map** with a following camera, clamped to the map: Lantern village (64 × 44), Skyline (200 × 20,
  side-scroll only), Homestead farm (60 × 40). Clamp with `mapw()*8 - W` and centre maps smaller than the
  screen (`lantern-code-world.js:39-43`).
- **Rooms of different sizes on one map** (Deepwell, rooms 1-2 screens wide or 3 tall, map 60 × 60): a room the
  size of the screen never scrolls ("locked"), bigger ones scroll inside their bounds.
- **Maps joined by doors**: exits as data `{ x, y, to, tx, ty, dir }`, a fade, `usemap(to)` (Lantern).

## Level design craft, applied to 240 × 160

**Readability.** At this size the player reads value and silhouette, not detail. Floors calm and low-contrast;
walls darker or edged; anything dangerous or interactive the brightest, most saturated thing nearby. One tile
language per meaning across the whole game: if spikes are red once, red means hurt everywhere. Mark solid
edges with a lit top row (Deepwell paints `T.TOP` on ground with nothing solid above, `deepwell-code-world.js:314`).

**Landmarks.** A screen shows 30 × 20 tiles, so the player never sees much of a big map at once. Give every area
one thing visible from afar and unique (the lantern post, a big tree, a broken tower), and never repeat it.
Paths should lead *toward* landmarks. Lantern's village is built around its lantern and a pond.

**Teach, test, twist.** Introduce each mechanic where failing costs nothing (spikes over a floor you can climb
out of, a jump over a shallow pit), then where it matters, then combined with something known.
Deepwell's first room is open floor and two low ledges, with `{DPAD}` and `{A}` hints floating in it
(`deepwell-rooms.js` a1); Tuck Away's first room of each world "shows the rule without any words".

**Pacing.** Alternate tension and rest. After a hard section, a flat stretch, a view, a pickup. Plan beats with
an intensity 0-5 (the checker in `docs/design-worlds.md` Pacing). Short screens mean beats come fast: a
30-tile-wide screen of challenge is a beat, the next screen should differ.

**Gating and backtracking.** Lock a path the player can *see* before they can open it; they will remember it.
Store gates as flags in a save record and paint the world from it: Deepwell's `G` blocks open with the room's
`gate` flag, and `logic.js` *proves* every room is reachable in order with no soft locks before anyone plays
(`deepwell.js` header; search `prove` in `deepwell-code-world.js`). Put a shortcut back to the hub after each
deep excursion.

**Sightlines and leading the eye.** The camera shows 120 px either side of a centred hero. Place the next goal or
a collectible trail (Skyline's parcels over gaps, `skyline-level.js:105-115`) within that so the player always
sees where to go. Coins in an arc teach the shape of a jump.

**Camera framing.** Centre (or look ahead in the direction of travel: Deepwell leads by 28 px,
`deepwell-code-world.js:360-382`). Follow vertically lazily in a platformer. Never let the camera show outside
the map: clamp. Rooms exactly 30 × 20 need no camera code at all.

**Secrets.** Cheap on this console: a solid-looking tile without flag 0 (a fake wall), a gap behind a layer-2/3
foreground that hides a path, a tile flag read by code to reveal something. Hint at them (a crack, an odd brick,
a coin peeking out) so finding them feels clever, not random.

**Combat arenas and cover.** Give a fight room enough open floor to dodge (Hollowlight's 13 × 8 shapes keep the squares
in front of every door clear), cover that blocks shots (flag 0) and hazards that block feet only (Hollowlight's pits:
flag 1, which flying things and sparks cross, `hollowlight-code-core.js:233-248`). Mirror shapes for variety.

**Platformer jump metrics.** Measure the hero, then build to the numbers. Simulated from the examples' own
constants (the full table and how to measure yours is in `references/level-recipes.md`):

| Hero | Box | Full jump height | Flat gap (take-off to landing) | Gap to a ledge 3 tiles up |
|---|---|---|---|---|
| Skyline courier (`skyline-code-b.js:17-22`) | 10 × 20 px | ~4.8 tiles | ~7.4 tiles of travel | ~6.2 tiles |
| Deepwell Wren (`deepwell-code-hero.js:32-40`) | 10 × 14 px | ~6.5 tiles (3.3 blocks) | ~7.7 tiles | ~6.6 tiles |

Leave margin: Skyline's own rule is "no gap wider than 4 tiles or climbing more than 3"
(`skyline-level.js:16-17`), i.e. about 60% of the maximum. Ceilings need at least hero height + jump clearance;
corridors at least one tile taller than the hero box (a 20 px courier needs 3 tiles).

**Top-down towns and dungeons.** Work in 16 × 16 big tiles (Big tiles mode, `asciiMap { cell: 2 }`). Paths
two big tiles wide read as roads; one-wide as alleys. Doors and exits on the path, marked by a mat or gap.
Tree tops and roofs on layer 2/3 so the hero walks behind them (Lantern's `T` = trunk on layer 1 + top one big
tile up on layer 2). Edge tiles where terrains meet (Lantern: 16 path and 16 water edge variants from
`1 N + 2 E + 4 S + 8 W`, `lantern-maps.js:128-150`). Dungeons: loops beat dead ends; every dead end pays
(treasure, secret, shortcut).

**Flow fields and pathing.** Keep the walkable grid coarse and separate from the picture: Garrison's 15 × 8 grid
of 16 px squares lives in typed arrays and the map is just painted from it (`garrison-code-core.js:225-276`);
one BFS from the goal serves every creature (`:293-366`), and "what if I build here?" is a trial flood
(`:372-389`). Homestead precomputes a walkable grid per map once from flags (`homestead-code-farm.js` `setupWorld`).
Avoid 1-cell diagonal squeezes and long single-file corridors if many walkers share them.

**Procedural assembly.** Seed everything (`mix(seed, n)` per floor and per room, Hollowlight `floor.js`). Grow
from the start so it is connected by construction, flood to measure distances, place the boss furthest and
special rooms on dead ends, and retry with the next seed if a rule fails (`hollowlight-code-world.js:44-133`).
Hand-made templates + dice beats tile-by-tile noise. Check the result with a flood (Terrarium labels regions,
`terrarium-code-world.js:91-118`; Tuck Away proves every room solvable with `stockroom-verify.js`).

## Tiles, layers and colour tricks

- **Flags carry meaning.** Flag 0 walls; pick and *document* meanings for 1-7 (Deepwell: one-way, vine, water,
  spikes, slick, soft, cracked). Ask through one module (`tileAt`, `flagAt`, `touching`,
  `deepwell-code-world.js:9-56`) so game code never mentions tile numbers.
- **Layers.** Draw only the layers you use, in the order you want: ground, walls, `sprites()`, fronts.
  Use `collidelayers()` so decoration and parallax never collide. Water in front of the hero on layer 2 makes
  wading (Deepwell `waterAt` reads layer 2).
- **Parallax.** `layer(n, { parallax, parallaxY, x, y, wrap, lineScroll, pal })`. A backdrop can live on another
  map: Deepwell draws `usemap(back)` layers 0-1, then `usemap('room')` for play (`deepwell-code-world.js:422-433`).
  One layer can be drawn twice in two `clip()` bands at different speeds (Skyline's city and sea,
  `skyline-code-c.js:82-92`; Skyfire's bands from data).
- **Palette per cell.** One tileset, many places: paint the same tiles with palette 3 for a cave, 5 for a
  forest. Lantern's lamplight copies the land palette into "lit" palettes and repaints only cells near the
  lamp with them; at night only those brighten (`lantern-maps.js:152-171`).
- **Palette swaps for mood.** `setpal`/`copypal` change every pixel using a slot, instantly: Hollowlight's four
  floors are one tileset with palette 1 repainted (`paintFloor`), Deepwell's areas `copypal(PAL.AREA + i, PAL.ROOM)`,
  Homestead's seasons and dusk with a "dirty key" so it only recolours when something changed.
- **Flips.** Draw one corner, mirror it with flipX/flipY (Terrarium's quarter-tile autotile: 4 pictures instead
  of 47, `terrarium-code-view.js:20-68`). Mirror whole room shapes for variety.
- **Animated tiles.** There is no built-in animated map tile. Options, cheapest first: cycle a palette slot
  (Lantern's water ripple, `lantern-code.js:271-272`); swap cells with `mset(x, y, anim("water"))` for the few
  visible cells; rewrite a tile's pixels with `sget`/`sset` (every use of that tile changes); or draw a sprite
  on top (`aspr`).

## Performance (from `gfx.js:464-494`, measured headless)

`layer()` visits **every pixel of the clip box**, map or no map: ~0.16 ms for a full layer, ~0.10 ms for an
*empty* one, ~0.37 ms with `wrap` (a modulo per pixel: 2.3×), ~0.04 ms clipped to 40 rows, ~0 if scrolled
entirely off a non-wrapping map. So: don't draw empty layers; prefer `map(0, 1)` over `map()`; `clip()` bands
for backdrops; avoid `wrap` by making a backdrop map big enough for the room at its parallax (Deepwell's
48 × 32 backdrops, `deepwell.js:63-77`). `mset` is nearly free: repainting 60 × 60 × 3 layers takes ~0.1 ms,
so repaint whole rooms on entry without worry. Relative costs for everything: `retronium-game-programmer`
skill, `references/api-costs.md`, and its `scripts/bench.mjs`.

## Pushing past the limits (all within `specs.js`)

1. **More than 16 levels**: data + `mset` into one or two play maps (Hollowlight, Deepwell, Tuck Away), or a
   templates map copied at runtime. Room count is limited only by the code file size.
2. **Bigger than a screen**: up to 256 × 256 tiles per map; a long side-scroller can be 256 × 20 (~8.5 screens).
   Longer still: stream. Draw with `wrap: true` (it takes positions modulo the map size, `gfx.js:479-484`) and,
   as the camera moves on, `mset` the next section into the columns that just scrolled out behind it. Wrap
   only affects drawing: `solid`, `flagat`, `move` and `mget` treat off-map as empty, so collide with your own
   helper on `x % (mapw() * 8)` (or keep world x and wrap only when asking the map). Costs the wrap price per
   layer. The simpler alternative is chaining maps with a door or a seamless edge exit.
3. **One map, many rooms**: regions of a big map with a clamped camera, or one screen repainted per room.
4. **Day/night, seasons, areas**: palette work, not new tiles (above). Spare palettes as "day" and "dusk"
   sources and blend with `lerp` (Skyline's `sunset(k)`, `skyline-code-c.js:55-60`).
5. **Deep parallax**: several layers and other maps as backdrops, `clip` bands, per-line `lineScroll` for water,
   heat haze and a floor-like sea (Skyfire's `seaLine`).
6. **Runtime-generated maps**: caves, mazes and farms written with `mset`; keep the data in arrays and repaint
   only "dirty" cells (Terrarium's `dirty` set, `terrarium-code-world.js:73`).
7. **Flags and cells as metadata**: spawn markers, and the palette bits or flips of a cell as extra data a game
   can read with `mcell` (a cell's palette number can mark "room id" on an invisible layer that is never drawn;
   remember `collidelayers` so that layer's tiles don't block). An undrawn map or layer costs nothing per
   frame: up to 4 × 65536 cells per map, 16 bits each.
8. **Many looks from few tiles**: flips × 16 palettes × `layer({ pal })` for a whole-layer recolour (shadows,
   silhouettes, a hurt flash on the world).

## Workflow A: designing in the Maps tab

1. `npm run dev` (port 8378), Maps tab. Plan layers (0 ground, 1 walls/solid, 2-3 over the hero).
2. Make or name the map (project list "+", or **Map settings ▾**), size it (1-256; a screen is 30 × 20).
3. Turn on **Big tiles** (T) for 16 × 16 worlds. Block out the whole level in one or two plain tiles first
   (Rectangle R, Fill F); play it; only then decorate. Grey-box before art.
4. Check walls with **Solid**, and use the eye/**Dim others** to inspect layers.
5. Decorate with flips (X, Y), **Colours** per cell, and Pick (right-click) to grab existing blocks.
6. Copy repeated structures with Select (S) + Ctrl/⌘+C/V; Duplicate a map for a changed version.
7. Play it with Live editing on: map edits flow into the running game, and `mset` changes the game made stay.

## Workflow B: levels in code (examples)

1. Read the example closest to the need: `lantern-maps.js` (text + edge tiles), `skyline-level.js` (generated
   from a short list of numbers), `homestead-maps.js` (legend of up to three layers), `deepwell-rooms.js`
   (rooms as data), `hollowlight-data.js` (room shapes).
2. Build tiles and palettes first, then maps. Throw on a row of the wrong width (Lantern's `build`).
3. Keep the *meaning* (exits, spawns, gates) in data next to the map, positions in big tiles.
4. Run `npm test` (plays every example 20 s) and the example in the browser.

## Reviewing a level: checklist

- [ ] Every edge the hero can reach is walled (solid is false off-map) or the camera/hero is clamped.
- [ ] `collidelayers` excludes backdrop/decoration layers; Solid view shows no stray walls.
- [ ] Gaps and ledges within ~60% of the measured jump; corridors taller than the hero box.
- [ ] A safe place to learn each new thing before it is tested; rest after peaks.
- [ ] A landmark per area; the way forward visible within a screen; locked paths seen before opened.
- [ ] Every dead end pays; loops or shortcuts back to the hub.
- [ ] Map state that must persist is in the save, and maps are repainted from it on arrival.
- [ ] No more than 16 maps; unique names; no empty layers drawn; no `wrap` where a bigger map would do.
- [ ] Procedural: seeded, connectivity checked by flood, retries on failure.
- [ ] Original places and layouts: never recreate a level from an existing game.
